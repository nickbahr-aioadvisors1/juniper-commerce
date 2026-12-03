'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft, ArrowRight, RotateCcw, Code2, ChevronDown, Loader2, CheckCircle2, XCircle,
  Bot, User, MessageSquare,
} from 'lucide-react';
import { getStory, STORIES, type Ctx, type StoryStep, type Bubble } from '@/lib/story/stories';
import { SYSTEMS } from '@/lib/story/systems';
import { SystemMap } from './SystemMap';

interface CallResult {
  label: string;
  system: string;
  method: string;
  path: string;
  request?: unknown;
  status: number | 'error';
  response?: unknown;
  summary?: string;
  ms: number;
}

const MODE_TAG: Record<StoryStep['mode'], { text: string; cls: string }> = {
  shared: { text: 'Works today', cls: 'bg-gray-100 text-gray-700' },
  today: { text: 'Today, without onX', cls: 'bg-rose-100 text-rose-800' },
  onx: { text: 'With onX', cls: 'bg-teal-500 text-white' },
};

function resolve(text: Bubble['text'] | StoryStep['caption'], ctx: Ctx): string {
  return typeof text === 'function' ? text(ctx) : text;
}

function short(value: unknown, max = 2400): string {
  const s = JSON.stringify(value, null, 2) ?? '';
  return s.length > max ? s.slice(0, max) + '\n  …' : s;
}

export function StoryPlayer({ storyId }: { storyId: string }) {
  const story = getStory(storyId)!;
  const [idx, setIdx] = useState(0);
  const [results, setResults] = useState<Record<string, CallResult[]>>({});
  const [running, setRunning] = useState(false);
  const [showCalls, setShowCalls] = useState(false);
  const [, force] = useState(0);
  const [epoch, setEpoch] = useState(0);
  const ctx = useRef<Ctx>({});
  const done = useRef<Set<string>>(new Set());
  const queue = useRef<Promise<void>>(Promise.resolve());
  const runId = useRef(0);

  const runStep = useCallback(async (step: StoryStep, myRun: number) => {
    if (!step.calls?.length || done.current.has(step.id)) return;
    done.current.add(step.id);
    const out: CallResult[] = [];
    for (const call of step.calls) {
      const path = call.path(ctx.current);
      const body = call.body?.(ctx.current);
      const t0 = performance.now();
      let status: CallResult['status'] = 'error';
      let response: unknown;
      try {
        const res = await fetch(path, {
          method: call.method,
          headers: body ? { 'Content-Type': 'application/json' } : undefined,
          body: body ? JSON.stringify(body) : undefined,
        });
        status = res.status;
        response = await res.json().catch(() => null);
        if (myRun !== runId.current) return;
        if (res.ok) call.capture?.(response, ctx.current);
      } catch (err) {
        response = { error: String(err) };
      }
      let summary: string | undefined;
      try { summary = status !== 'error' && Number(status) < 400 ? call.summary?.(response, ctx.current) : undefined; } catch { /* ignore */ }
      out.push({
        label: call.label, system: SYSTEMS[call.system].name, method: call.method, path,
        request: body, status, response, summary, ms: Math.round(performance.now() - t0),
      });
      if (myRun !== runId.current) return;
      setResults(r => ({ ...r, [step.id]: [...out] }));
    }
  }, []);

  // Run every step's live calls up to the current one, in order, once.
  useEffect(() => {
    const myRun = runId.current;
    setRunning(true);
    queue.current = queue.current.then(async () => {
      for (let i = 0; i <= idx; i++) {
        const s = story.steps[i];
        if (s.mode === 'today') continue;
        await runStep(s, myRun);
        if (myRun !== runId.current) return;
      }
    }).finally(() => {
      if (myRun === runId.current) { setRunning(false); force(n => n + 1); }
    });
  }, [idx, epoch, story, runStep]);

  // Deep links: /story/<id>?step=4&engineer=1 opens a given step (1-based).
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const n = parseInt(q.get('step') ?? '', 10);
    if (Number.isFinite(n) && n >= 1) setIdx(Math.min(story.steps.length, n) - 1);
    if (q.get('engineer') === '1') setShowCalls(true);
  }, [story.steps.length]);

  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.set('step', String(idx + 1));
    window.history.replaceState(null, '', url.toString());
  }, [idx]);

  const go = useCallback((n: number) => setIdx(i => Math.max(0, Math.min(story.steps.length - 1, i + n))), [story.steps.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go]);

  const restart = () => {
    runId.current += 1;
    ctx.current = {};
    done.current = new Set();
    queue.current = Promise.resolve();
    setResults({});
    setIdx(0);
    setEpoch(e => e + 1);
  };

  const step = story.steps[idx];
  const tag = MODE_TAG[step.mode];
  const history = story.steps.slice(0, idx + 1).filter(s => s.mode === 'shared' || s === step);
  const stepCalls = results[step.id] ?? [];
  const waiting = running && (step.calls?.length ?? 0) > stepCalls.length;
  const isLast = idx === story.steps.length - 1;
  const next = STORIES[(STORIES.findIndex(s => s.id === story.id) + 1) % STORIES.length];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-6">
        <div>
          <Link href="/story" className="text-sm text-teal-700 hover:text-teal-800 inline-flex items-center gap-1 mb-2">
            <ArrowLeft className="w-4 h-4" /> All stories
          </Link>
          <h1 className="text-3xl md:text-4xl font-bold text-gray-900">{story.title}</h1>
          <p className="text-gray-600 mt-1">{story.question}</p>
        </div>
        <button onClick={restart} className="self-start md:self-auto inline-flex items-center gap-2 text-sm font-medium text-gray-600 hover:text-gray-900 border border-gray-200 bg-white rounded-lg px-3 py-2">
          <RotateCcw className="w-4 h-4" /> Start over
        </button>
      </div>

      {/* Progress */}
      <ol className="flex flex-wrap gap-2 mb-6" aria-label="Story steps">
        {story.steps.map((s, i) => {
          const cur = i === idx;
          const tone = s.mode === 'today' ? 'rose' : s.mode === 'onx' ? 'teal' : 'gray';
          const base = cur
            ? tone === 'rose' ? 'bg-rose-600 text-white border-rose-600' : tone === 'teal' ? 'bg-teal-600 text-white border-teal-600' : 'bg-gray-900 text-white border-gray-900'
            : i < idx ? 'bg-white text-gray-700 border-gray-300' : 'bg-white text-gray-400 border-gray-200';
          return (
            <li key={s.id}>
              <button
                onClick={() => setIdx(i)}
                aria-current={cur ? 'step' : undefined}
                className={`text-sm font-medium px-3 py-1.5 rounded-full border transition-colors ${base}`}
              >
                <span className="opacity-60 mr-1">{i + 1}</span>{s.title}
              </button>
            </li>
          );
        })}
      </ol>

      <div className="grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-6">
        {/* Shopper side */}
        <section className="card flex flex-col" aria-label="What the shopper sees">
          <div className="px-4 py-3 border-b border-gray-100 flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-gray-400" />
            <h2 className="text-sm font-semibold text-gray-700">What the shopper sees</h2>
            <span className="ml-auto text-xs text-gray-400">their AI assistant</span>
          </div>
          <div className="p-4 space-y-3 flex-1 min-h-[280px]">
            {history.flatMap(s => s.chat.map((b, j) => ({ b, key: `${s.id}-${j}`, faded: s !== step }))).map(({ b, key, faded }) => {
              const text = resolve(b.text, ctx.current);
              if (b.who === 'note') {
                return <p key={key} className={`text-center text-xs uppercase tracking-wider text-gray-400 ${faded ? 'opacity-60' : ''}`}>{text}</p>;
              }
              const mine = b.who === 'shopper';
              return (
                <div key={key} className={`flex gap-2 ${mine ? 'justify-end' : ''} ${faded ? 'opacity-50' : ''}`}>
                  {!mine && <span className="w-7 h-7 rounded-full bg-gray-900 text-white flex items-center justify-center shrink-0"><Bot className="w-4 h-4" /></span>}
                  <p className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-[15px] leading-snug ${mine ? 'bg-teal-600 text-white rounded-br-sm' : 'bg-gray-100 text-gray-900 rounded-bl-sm'}`}>
                    {waiting && !faded && !mine ? <span className="inline-flex items-center gap-1 text-gray-500"><Loader2 className="w-3.5 h-3.5 animate-spin" /> checking…</span> : text}
                  </p>
                  {mine && <span className="w-7 h-7 rounded-full bg-teal-100 text-teal-700 flex items-center justify-center shrink-0"><User className="w-4 h-4" /></span>}
                </div>
              );
            })}
          </div>
        </section>

        {/* Behind the counter */}
        <section aria-label="Behind the counter" className="space-y-4">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-gray-700">Behind the counter</h2>
            <span className={`badge ${tag.cls}`}>{tag.text}</span>
          </div>
          <SystemMap active={step.active} blocked={step.blocked} mode={step.mode} />
          <p className="text-lg leading-relaxed text-gray-800">{resolve(step.caption, ctx.current)}</p>
          {step.outcomes && (
            <ul className="flex flex-wrap gap-2">
              {step.outcomes.map(o => (
                <li key={o.text} className={`inline-flex items-center gap-1.5 text-sm font-medium px-3 py-1.5 rounded-full ${o.tone === 'good' ? 'bg-teal-50 text-teal-800' : o.tone === 'bad' ? 'bg-rose-50 text-rose-800' : 'bg-gray-100 text-gray-700'}`}>
                  {o.tone === 'good' ? <CheckCircle2 className="w-4 h-4" /> : o.tone === 'bad' ? <XCircle className="w-4 h-4" /> : null}
                  {o.text}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Controls */}
      <div className="flex items-center justify-between mt-8">
        <button onClick={() => go(-1)} disabled={idx === 0} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-gray-300 bg-white text-gray-700 font-medium disabled:opacity-40">
          <ArrowLeft className="w-4 h-4" /> Back
        </button>
        <p className="hidden sm:block text-xs text-gray-400">Tip: use the arrow keys</p>
        {!isLast ? (
          <button onClick={() => go(1)} className="btn-primary">
            Next: {story.steps[idx + 1].title} <ArrowRight className="w-4 h-4" />
          </button>
        ) : (
          <Link href={`/story/${next.id}`} className="btn-primary">
            Next story: {next.title} <ArrowRight className="w-4 h-4" />
          </Link>
        )}
      </div>

      {/* Engineer view */}
      <section className="mt-8 card">
        <button
          onClick={() => setShowCalls(v => !v)}
          aria-expanded={showCalls}
          className="w-full flex items-center gap-2 px-4 py-3 text-left"
        >
          <Code2 className="w-4 h-4 text-gray-500" />
          <span className="font-semibold text-gray-800 text-sm">Engineer view</span>
          <span className="text-sm text-gray-500 hidden sm:inline">the live UCP and onX calls behind this step</span>
          {waiting && <Loader2 className="w-4 h-4 animate-spin text-teal-600" />}
          <ChevronDown className={`w-4 h-4 ml-auto text-gray-400 transition-transform ${showCalls ? 'rotate-180' : ''}`} />
        </button>
        {showCalls && (
          <div className="border-t border-gray-100 p-4 space-y-3">
            {!step.calls?.length && (
              <p className="text-sm text-gray-500">
                {step.mode === 'today'
                  ? 'No calls here. This is the point: today the agent has nothing it can call past the storefront.'
                  : 'No calls in this step.'}
              </p>
            )}
            {step.calls?.map((c, i) => {
              const r = stepCalls[i];
              return (
                <details key={i} className="rounded-lg border border-gray-200 bg-gray-50" open={i === 0}>
                  <summary className="cursor-pointer px-3 py-2 flex flex-wrap items-center gap-2 text-sm">
                    <span className={`badge ${c.system === 'ucp' ? 'bg-blue-100 text-blue-800' : 'bg-teal-100 text-teal-800'}`}>
                      {c.system === 'ucp' ? 'UCP' : 'onX'} · {SYSTEMS[c.system].name}
                    </span>
                    <span className="font-medium text-gray-800">{c.label}</span>
                    <code className="text-xs text-gray-500">{c.method} {r?.path ?? c.path(ctx.current)}</code>
                    {r ? (
                      <span className={`ml-auto text-xs font-mono ${r.status !== 'error' && Number(r.status) < 400 ? 'text-teal-700' : 'text-rose-700'}`}>{r.status} · {r.ms}ms</span>
                    ) : (
                      <Loader2 className="ml-auto w-3.5 h-3.5 animate-spin text-gray-400" />
                    )}
                  </summary>
                  {r && (
                    <div className="px-3 pb-3 space-y-2">
                      {r.summary && <p className="text-sm text-gray-700">{r.summary}</p>}
                      {r.request !== undefined && (
                        <pre className="text-xs bg-gray-900 text-gray-100 rounded-md p-3 overflow-x-auto"><span className="text-gray-400">{'// request'}</span>{'\n'}{short(r.request)}</pre>
                      )}
                      <pre className="text-xs bg-gray-900 text-gray-100 rounded-md p-3 overflow-x-auto max-h-72"><span className="text-gray-400">{'// response'}</span>{'\n'}{short(r.response)}</pre>
                    </div>
                  )}
                </details>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
