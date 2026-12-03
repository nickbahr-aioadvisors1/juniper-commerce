'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot, Store, ShoppingBag, Truck, Package, MapPin, Home, Code2, ChevronDown, Loader2,
  Play, StepForward, RotateCcw, Send, CheckCircle2, XCircle, Warehouse, Bike, Hand, Sparkles,
} from 'lucide-react';
import { CHANNELS, SHOPPERS, ASKS, getChannel, type Channel } from '@/lib/omni/channels';
import { METHOD_LABEL, type FulfillmentMethod, type FulfillmentOption, type NodeCheck } from '@/lib/omni/promise';
import { journeyFor, updateSurface, ACTOR_LABEL, type Stage, type Actor } from '@/lib/omni/journey';
import { NodeMap } from './NodeMap';

export interface HeroProduct {
  sku: string;
  title: string;
  price: number;
  image?: string;
}

interface Quote {
  options: FulfillmentOption[];
  checked: NodeCheck[];
  subtotal: number;
  lines: Array<{ sku: string; name: string; quantity: number; unitPrice: number }>;
  onx: Array<{ operation: string; sku: string; locations: number; totalAvailable: number }>;
}

interface Order {
  orderId: string;
  orderNumber: string;
  total: number;
  deliveryFee?: number;
  fulfillment?: FulfillmentOption;
}

interface CallLog {
  id: number;
  label: string;
  system: 'UCP' | 'onX';
  operation: string;
  method: string;
  path: string;
  request?: unknown;
  status: number | 'error';
  response?: unknown;
  ms: number;
  by: string;
}

type FeedItem =
  | { kind: 'shopper'; text: string }
  | { kind: 'agent'; text: string }
  | { kind: 'options' }
  | { kind: 'update'; text: string; surface: string }
  | { kind: 'note'; text: string };

const money = (v?: number) => (v ?? 0).toLocaleString('en-US', { style: 'currency', currency: 'USD' });

const METHOD_ICON: Record<FulfillmentMethod, typeof Truck> = { ship: Truck, pickup: Store, same_day: Bike };
const ACTOR_ICON: Record<Actor, typeof Truck> = {
  oms: Sparkles, warehouse: Warehouse, store: Store, carrier: Truck, courier: Bike, shopper: Home,
};

function short(value: unknown, max = 2400): string {
  const s = JSON.stringify(value, null, 2) ?? '';
  return s.length > max ? s.slice(0, max) + '\n  …' : s;
}

function opening(channel: Channel, firstName: string, product: HeroProduct, storeHint: string): FeedItem {
  switch (channel.kind) {
    case 'ai': return { kind: 'shopper', text: ASKS[product.sku] ?? `I want the ${product.title}.` };
    case 'marketplace': return { kind: 'note', text: `${firstName} opens Juniper's ${product.title} listing on ${channel.surface}. The delivery date on the page comes from Juniper's back office.` };
    case 'delivery': return { kind: 'note', text: `${firstName} searches ${channel.surface} for "${product.title}" near home.` };
    case 'store': return { kind: 'note', text: `${firstName} is at ${storeHint}. The ${product.title} isn't on the shelf in their size, so an associate looks it up.` };
    default: return { kind: 'note', text: `${firstName} is on juniper.com looking at the ${product.title}.` };
  }
}

function optionsIntro(channel: Channel): string {
  switch (channel.kind) {
    case 'ai': return 'I asked Juniper. Here is how it can get to you:';
    case 'marketplace': return `${channel.surface} shows Juniper's delivery promise:`;
    case 'delivery': return `${channel.surface} asks Juniper what nearby stores have:`;
    case 'store': return 'The associate checks every Juniper location:';
    default: return 'Delivery options at checkout:';
  }
}

const GROUPS: Array<{ label: string; ids: string[] }> = [
  { label: 'AI assistants', ids: ['chatgpt', 'gemini', 'perplexity'] },
  { label: 'Marketplaces', ids: ['amazon', 'walmart', 'target'] },
  { label: 'Delivery apps', ids: ['doordash'] },
  { label: "Juniper's own", ids: ['website', 'store'] },
];

export function OmniDemo({ products }: { products: HeroProduct[] }) {
  const [channelId, setChannelId] = useState('chatgpt');
  const [shopperId, setShopperId] = useState('alex');
  const [sku, setSku] = useState(products[0]?.sku ?? 'WPB-08');
  const [mode, setMode] = useState<'guided' | 'chat'>('guided');

  const [quote, setQuote] = useState<Quote | null>(null);
  const [order, setOrder] = useState<Order | null>(null);
  const [stages, setStages] = useState<Stage[]>([]);
  const [doneCount, setDoneCount] = useState(0);
  const [feed, setFeed] = useState<FeedItem[]>([]);
  const [calls, setCalls] = useState<CallLog[]>([]);
  const [busy, setBusy] = useState(false);
  const [autoPlay, setAutoPlay] = useState(false);
  const [showEngineer, setShowEngineer] = useState(false);
  const [openCall, setOpenCall] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [chat, setChat] = useState<Array<{ role: 'user' | 'assistant'; content: string }>>([]);
  const [draft, setDraft] = useState('');

  const epoch = useRef(0);
  const callId = useRef(0);
  const feedEnd = useRef<HTMLDivElement>(null);

  const channel = getChannel(channelId);
  const shopper = SHOPPERS.find(s => s.id === shopperId)!;
  const product = products.find(p => p.sku === sku) ?? products[0];
  const canChat = channel.kind === 'ai' || channel.kind === 'brand';
  const nearestStore = useMemo(() => {
    const names: Record<string, string> = { alex: 'Juniper Brooklyn', sam: 'Juniper Chicago', priya: 'Juniper San Francisco', jordan: 'a Juniper store on a trip' };
    return names[shopper.id];
  }, [shopper.id]);

  const reset = useCallback(() => {
    epoch.current += 1;
    setQuote(null); setOrder(null); setStages([]); setDoneCount(0); setCalls([]); setError(null);
    setAutoPlay(false); setBusy(false); setChat([]); setDraft(''); setOpenCall(null);
    setFeed([opening(channel, shopper.firstName, product, nearestStore)]);
  }, [channel, shopper.firstName, product, nearestStore]);

  useEffect(() => { reset(); }, [channelId, shopperId, sku]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!canChat && mode === 'chat') setMode('guided'); }, [canChat, mode]);
  useEffect(() => { feedEnd.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [feed.length, chat.length]);

  const log = useCallback((entry: Omit<CallLog, 'id'>) => {
    callId.current += 1;
    const id = callId.current;
    setCalls(c => [...c, { ...entry, id }]);
  }, []);

  const call = useCallback(async (opts: {
    label: string; system: 'UCP' | 'onX'; operation: string; method: 'GET' | 'POST'; path: string; body?: unknown; by: string;
  }) => {
    const t0 = performance.now();
    let status: number | 'error' = 'error';
    let response: unknown;
    try {
      const res = await fetch(opts.path, {
        method: opts.method,
        headers: opts.body ? { 'Content-Type': 'application/json' } : undefined,
        body: opts.body ? JSON.stringify(opts.body) : undefined,
      });
      status = res.status;
      response = await res.json().catch(() => null);
    } catch (err) {
      response = { error: String(err) };
    }
    log({ ...opts, request: opts.body, status, response, ms: Math.round(performance.now() - t0) });
    return { ok: typeof status === 'number' && status < 400, status, response };
  }, [log]);

  // 1. Ask for fulfillment options through the UCP front door.
  const askOptions = useCallback(async () => {
    const my = epoch.current;
    setBusy(true); setError(null);
    const r = await call({
      label: 'How can this reach the shopper?', system: 'UCP', operation: 'fulfillment options',
      method: 'POST', path: '/api/ucp/fulfillment/options', by: channel.name,
      body: {
        channel: channel.id,
        items: [{ sku, quantity: 1 }],
        destination: { lat: shopper.lat, lng: shopper.lng, label: `${shopper.city}, ${shopper.stateOrProvince}` },
      },
    });
    if (my !== epoch.current) return;
    setBusy(false);
    if (!r.ok) { setError('Could not get options.'); return; }
    setQuote(r.response as Quote);
    setFeed(f => [...f, { kind: 'agent', text: optionsIntro(channel) }, { kind: 'options' }]);
  }, [call, channel, shopper, sku]);

  const startJourney = useCallback((o: Order) => {
    if (!o.fulfillment) return;
    setStages(journeyFor({
      orderId: o.orderId, orderNumber: o.orderNumber, option: o.fulfillment, channel,
      shopper: { firstName: shopper.firstName, address1: shopper.address1, city: shopper.city },
      itemName: product.title,
    }));
    setDoneCount(0);
  }, [channel, shopper, product.title]);

  // 2. Check out through UCP with the chosen option. Juniper creates the onX order.
  const choose = useCallback(async (method: FulfillmentMethod) => {
    const my = epoch.current;
    setBusy(true); setError(null);
    setFeed(f => [...f, { kind: channel.kind === 'ai' ? 'shopper' : 'note', text: channel.kind === 'ai' ? `${METHOD_LABEL[method]}, please.` : `${shopper.firstName} picks "${METHOD_LABEL[method]}" and pays.` }]);
    const r = await call({
      label: 'Check out', system: 'UCP', operation: 'checkout', method: 'POST', path: '/api/ucp/checkout', by: channel.name,
      body: {
        channel: channel.id,
        customer: { email: shopper.email, firstName: shopper.firstName, lastName: shopper.lastName },
        items: [{ sku, quantity: 1 }],
        shippingAddress: {
          address1: shopper.address1, city: shopper.city, stateOrProvince: shopper.stateOrProvince,
          zipCodeOrPostalCode: shopper.zipCodeOrPostalCode, country: 'US',
        },
        fulfillment: { method, destination: { lat: shopper.lat, lng: shopper.lng } },
      },
    });
    if (my !== epoch.current) return;
    setBusy(false);
    if (!r.ok) { setError((r.response as { reason?: string })?.reason ?? 'Checkout failed.'); return; }
    const o = r.response as Order;
    setOrder(o);
    setFeed(f => [...f, {
      kind: 'update', surface: updateSurface(channel),
      text: `Order ${o.orderNumber} placed. ${o.fulfillment?.promise ?? ''}. Total ${money(o.total)}.`,
    }]);
    startJourney(o);
  }, [call, channel, shopper, sku, startJourney]);

  // 3. Advance one step: an onX call, then the channel reads status back through UCP.
  const advance = useCallback(async () => {
    const stage = stages[doneCount];
    if (!stage || !order) return;
    const my = epoch.current;
    setBusy(true); setError(null);
    const w = await call({
      label: stage.call.label, system: 'onX', operation: stage.call.operation,
      method: stage.call.method, path: stage.call.path, body: stage.call.body, by: ACTOR_LABEL[stage.actor],
    });
    if (my !== epoch.current) return;
    if (!w.ok) { setBusy(false); setAutoPlay(false); setError(`${stage.call.operation} failed.`); return; }
    await call({
      label: `${channel.name} refreshes the order`, system: 'UCP', operation: 'order status',
      method: 'GET', path: `/api/ucp/fulfillment?orderId=${order.orderId}`, by: channel.name,
    });
    if (my !== epoch.current) return;
    setFeed(f => [...f, { kind: 'update', surface: updateSurface(channel), text: stage.update }]);
    setDoneCount(n => n + 1);
    setBusy(false);
  }, [stages, doneCount, order, call, channel]);

  useEffect(() => {
    if (!autoPlay || busy) return;
    if (doneCount >= stages.length) { setAutoPlay(false); return; }
    const t = setTimeout(() => { advance(); }, 900);
    return () => clearTimeout(t);
  }, [autoPlay, busy, doneCount, stages.length, advance]);

  // Chat mode: the playground's AI acts as the shopper's agent in this channel.
  const sendChat = useCallback(async (text: string) => {
    if (!text.trim()) return;
    const my = epoch.current;
    const next = [...chat, { role: 'user' as const, content: text.trim() }];
    setChat(next); setDraft(''); setBusy(true); setError(null);
    try {
      const res = await fetch('/api/playground/chat', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: next, channel: channel.id, shopper: shopper.id }),
      });
      const data = await res.json();
      if (my !== epoch.current) return;
      if (!res.ok) throw new Error(data?.error ?? `HTTP ${res.status}`);
      for (const tc of (data.toolCalls ?? []) as Array<{ tool: string; input: unknown; result: unknown }>) {
        const isUcp = tc.tool === 'get_fulfillment_options' || tc.tool === 'place_order';
        log({
          label: `AI agent: ${tc.tool}`, system: isUcp ? 'UCP' : 'onX', operation: tc.tool,
          method: 'POST', path: isUcp ? (tc.tool === 'place_order' ? '/api/ucp/checkout' : '/api/ucp/fulfillment/options') : `onX ${tc.tool}`,
          request: tc.input, status: 200, response: tc.result, ms: 0, by: `${channel.name} agent`,
        });
        const r = tc.result as Record<string, unknown> | undefined;
        if (tc.tool === 'get_fulfillment_options' && r && Array.isArray(r.options)) setQuote(r as unknown as Quote);
        if (tc.tool === 'place_order' && r && typeof r.orderId === 'string' && r.fulfillment) {
          const o = r as unknown as Order;
          setOrder(o);
          startJourney(o);
        }
      }
      setChat(c => [...c, { role: 'assistant', content: data.reply ?? '' }]);
    } catch (err) {
      setError(String(err instanceof Error ? err.message : err));
    } finally {
      if (my === epoch.current) setBusy(false);
    }
  }, [chat, channel.id, channel.name, shopper.id, log, startJourney]);

  const chosen = order?.fulfillment;
  const finished = stages.length > 0 && doneCount >= stages.length;
  const route = chosen?.locationId
    ? (chosen.transferFromId ? { fromId: chosen.transferFromId, viaId: chosen.locationId } : { fromId: chosen.locationId })
    : undefined;

  return (
    <div className="space-y-6">
      {/* Setup */}
      <div className="card p-5 space-y-5">
        <div>
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">1. Where is the shopper buying?</p>
          <div className="flex flex-wrap gap-x-6 gap-y-3">
            {GROUPS.map(g => (
              <div key={g.label} className="min-w-0">
                <p className="text-[11px] text-gray-400 mb-1">{g.label}</p>
                <div className="flex flex-wrap gap-1.5">
                  {g.ids.map(id => {
                    const c = CHANNELS.find(x => x.id === id)!;
                    const on = id === channelId;
                    return (
                      <button
                        key={id} onClick={() => setChannelId(id)}
                        className={`px-3 py-1.5 rounded-full text-sm border transition-colors ${on ? 'bg-[#1a1a2e] text-white border-[#1a1a2e]' : 'bg-white text-gray-700 border-gray-200 hover:border-gray-400'}`}
                      >
                        {c.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
          <p className="text-sm text-gray-600 mt-2">
            <span className="font-medium text-gray-900">{channel.name}:</span> {channel.blurb} Front door: <span className="font-medium">{channel.frontDoor}</span>.
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-5">
          <div>
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">2. Who is buying?</p>
            <div className="grid grid-cols-2 gap-2">
              {SHOPPERS.map(s => (
                <button
                  key={s.id} onClick={() => setShopperId(s.id)}
                  className={`text-left p-2.5 rounded-lg border transition-colors ${s.id === shopperId ? 'border-teal-500 bg-teal-50' : 'border-gray-200 hover:border-gray-400'}`}
                >
                  <p className="text-sm font-semibold text-gray-900">{s.firstName}, {s.city}</p>
                  <p className="text-xs text-gray-500">{s.note}</p>
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">3. What do they want?</p>
            <div className="grid grid-cols-2 gap-2">
              {products.map(p => (
                <button
                  key={p.sku} onClick={() => setSku(p.sku)}
                  className={`flex items-center gap-2 text-left p-2 rounded-lg border transition-colors ${p.sku === sku ? 'border-teal-500 bg-teal-50' : 'border-gray-200 hover:border-gray-400'}`}
                >
                  {p.image && <img src={p.image} alt="" className="w-10 h-10 rounded object-cover flex-shrink-0" />}
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-gray-900 leading-tight">{p.title}</span>
                    <span className="block text-xs text-gray-500">{money(p.price)}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-6 items-start">
        {/* The channel */}
        <div className="card overflow-hidden lg:sticky lg:top-20">
          <div className="flex items-center justify-between gap-3 px-4 py-3 bg-[#1a1a2e] text-white">
            <div className="flex items-center gap-2 min-w-0">
              {channel.kind === 'ai' ? <Bot className="w-4 h-4 flex-shrink-0" /> : channel.kind === 'store' ? <Store className="w-4 h-4 flex-shrink-0" /> : <ShoppingBag className="w-4 h-4 flex-shrink-0" />}
              <span className="font-semibold truncate">{channel.name}</span>
              <span className="text-xs text-white/60 hidden sm:inline">what the shopper sees</span>
            </div>
            {canChat && (
              <div className="flex rounded-full bg-white/10 p-0.5 text-xs">
                {(['guided', 'chat'] as const).map(m => (
                  <button
                    key={m} onClick={() => { setMode(m); reset(); }}
                    className={`px-2.5 py-1 rounded-full ${mode === m ? 'bg-white text-[#1a1a2e] font-semibold' : 'text-white/80'}`}
                  >
                    {m === 'guided' ? 'Guided' : 'Talk to the AI'}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="p-4 space-y-3 min-h-[360px] max-h-[620px] overflow-y-auto bg-gray-50">
            {mode === 'chat' && canChat ? (
              <>
                <div className="text-xs text-gray-500 bg-white border border-gray-200 rounded-lg p-3">
                  A real AI model plays {shopper.firstName}&apos;s assistant in {channel.name}. It asks Juniper through UCP and the back office answers through onX. Try: <button className="underline text-teal-700" onClick={() => sendChat(ASKS[sku] ?? `I want the ${product.title}`)}>&ldquo;{ASKS[sku]}&rdquo;</button>
                </div>
                {chat.map((m, i) => (
                  <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm whitespace-pre-wrap ${m.role === 'user' ? 'bg-teal-600 text-white rounded-br-sm' : 'bg-white border border-gray-200 text-gray-800 rounded-bl-sm'}`}>
                      {m.content}
                    </div>
                  </div>
                ))}
                {feed.filter(f => f.kind === 'update').map((f, i) => f.kind === 'update' && (
                  <UpdateBubble key={`u${i}`} surface={f.surface} text={f.text} />
                ))}
              </>
            ) : (
              feed.map((f, i) => {
                if (f.kind === 'shopper') return (
                  <div key={i} className="flex justify-end">
                    <div className="max-w-[85%] rounded-2xl rounded-br-sm px-3.5 py-2 text-sm bg-teal-600 text-white">{f.text}</div>
                  </div>
                );
                if (f.kind === 'agent') return (
                  <div key={i} className="flex justify-start">
                    <div className="max-w-[85%] rounded-2xl rounded-bl-sm px-3.5 py-2 text-sm bg-white border border-gray-200 text-gray-800">{f.text}</div>
                  </div>
                );
                if (f.kind === 'note') return <p key={i} className="text-sm text-gray-600 italic">{f.text}</p>;
                if (f.kind === 'update') return <UpdateBubble key={i} surface={f.surface} text={f.text} />;
                return quote && (
                  <div key={i} className="space-y-2">
                    {quote.options.map(o => {
                      const Icon = METHOD_ICON[o.method];
                      const picked = chosen?.method === o.method;
                      return (
                        <div key={o.method} className={`rounded-xl border p-3 bg-white ${picked ? 'border-teal-500 ring-2 ring-teal-100' : o.available ? 'border-gray-200' : 'border-gray-100 opacity-60'}`}>
                          <div className="flex items-start gap-3">
                            <Icon className={`w-5 h-5 mt-0.5 flex-shrink-0 ${o.available ? 'text-teal-600' : 'text-gray-400'}`} />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-baseline justify-between gap-2">
                                <p className="font-semibold text-sm text-gray-900">{METHOD_LABEL[o.method]}</p>
                                {o.available && <p className="text-xs text-gray-500 flex-shrink-0">{o.fee ? money(o.fee) : 'Free'}</p>}
                              </div>
                              {o.available ? (
                                <>
                                  <p className="text-sm text-gray-800">{o.promise}</p>
                                  <p className="text-xs text-gray-500">From {o.locationName}{o.method !== 'ship' && o.distanceMiles !== undefined ? `, ${o.distanceMiles} mi away` : ''}</p>
                                </>
                              ) : (
                                <p className="text-xs text-gray-500">{o.reason}</p>
                              )}
                            </div>
                          </div>
                          {o.available && !order && (
                            <button disabled={busy} onClick={() => choose(o.method)} className="mt-2 w-full btn-primary text-sm py-1.5 disabled:opacity-50">
                              Choose and buy
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })
            )}
            {busy && <p className="flex items-center gap-2 text-xs text-gray-500"><Loader2 className="w-3.5 h-3.5 animate-spin" /> Working…</p>}
            {error && <p className="text-xs text-rose-700 bg-rose-50 border border-rose-100 rounded p-2">{error}</p>}
            <div ref={feedEnd} />
          </div>

          {mode === 'chat' && canChat ? (
            <form
              onSubmit={e => { e.preventDefault(); sendChat(draft); }}
              className="flex gap-2 p-3 border-t border-gray-100 bg-white"
            >
              <input
                value={draft} onChange={e => setDraft(e.target.value)} disabled={busy}
                placeholder={`Message ${channel.name}…`}
                className="flex-1 min-w-0 rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:border-teal-500"
              />
              <button disabled={busy || !draft.trim()} className="btn-primary px-3 disabled:opacity-50" aria-label="Send"><Send className="w-4 h-4" /></button>
            </form>
          ) : (
            !quote && (
              <div className="p-3 border-t border-gray-100 bg-white">
                <button disabled={busy} onClick={askOptions} className="w-full btn-primary text-sm py-2 disabled:opacity-50">
                  Ask Juniper how it can get there
                </button>
              </div>
            )
          )}
        </div>

        {/* Behind the counter */}
        <div className="space-y-6 min-w-0">
          <div className="card p-4">
            <div className="flex items-center justify-between gap-2 mb-1">
              <p className="font-semibold text-gray-900">Behind the counter</p>
              <p className="text-xs text-gray-500 flex items-center gap-3">
                <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 bg-teal-500 rounded-sm" />In stock</span>
                <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 bg-gray-300 rounded-sm" />None</span>
                <span className="flex items-center gap-1"><MapPin className="w-3 h-3 text-rose-500" />{shopper.firstName}</span>
              </p>
            </div>
            <p className="text-xs text-gray-500 mb-2">Squares are warehouses, circles are stores. onX lets every channel see all six.</p>
            <NodeMap shopper={shopper} checked={quote?.checked} route={route} />
            {quote && (
              <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-2">
                {quote.checked.map(c => (
                  <div key={c.locationId} className={`rounded-lg border px-2.5 py-1.5 text-xs ${c.hasAll ? 'border-teal-200 bg-teal-50' : 'border-gray-200 bg-white'} ${route?.fromId === c.locationId || route?.viaId === c.locationId ? 'ring-2 ring-[#1a1a2e]/30' : ''}`}>
                    <p className="font-semibold text-gray-900 truncate">{c.name}</p>
                    <p className="text-gray-500">{Object.values(c.available)[0] ?? 0} in stock · {c.distanceMiles < 10 ? c.distanceMiles.toFixed(1) : Math.round(c.distanceMiles).toLocaleString()} mi</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card p-4">
            <div className="flex items-center justify-between gap-2 mb-3">
              <p className="font-semibold text-gray-900">From order to {chosen?.method === 'pickup' ? 'pickup counter' : 'doorstep'}</p>
              <div className="flex gap-2">
                {stages.length > 0 && !finished && (
                  <>
                    <button disabled={busy || autoPlay} onClick={advance} className="btn-outline text-xs px-2.5 py-1.5 flex items-center gap-1 disabled:opacity-50">
                      <StepForward className="w-3.5 h-3.5" /> Next step
                    </button>
                    <button disabled={busy || autoPlay} onClick={() => setAutoPlay(true)} className="btn-primary text-xs px-2.5 py-1.5 flex items-center gap-1 disabled:opacity-50">
                      <Play className="w-3.5 h-3.5" /> Play all
                    </button>
                  </>
                )}
                <button onClick={reset} className="btn-secondary text-xs px-2.5 py-1.5 flex items-center gap-1">
                  <RotateCcw className="w-3.5 h-3.5" /> Start over
                </button>
              </div>
            </div>

            {!order ? (
              <p className="text-sm text-gray-500">
                {mode === 'chat' ? 'Ask the AI to buy something. Once it places the order, each step to the door shows up here.' : 'Pick a delivery option on the left. Each step after checkout shows up here as it happens.'}
              </p>
            ) : (
              <ol className="space-y-0">
                <JourneyRow
                  done icon={ShoppingBag} actor={channel.name} label="Checked out"
                  text={`${channel.name} sent the order through its front door (${channel.frontDoor}). Juniper created onX order ${order.orderNumber}, tagged with the channel and the promise.`}
                />
                {stages.map((s, i) => (
                  <JourneyRow
                    key={s.id} done={i < doneCount} current={i === doneCount}
                    icon={ACTOR_ICON[s.actor]} actor={ACTOR_LABEL[s.actor]} label={s.label}
                    text={s.physical} last={i === stages.length - 1}
                  />
                ))}
              </ol>
            )}
            {finished && (
              <div className="mt-4 rounded-xl bg-teal-50 border border-teal-200 p-4 flex gap-3">
                {chosen?.method === 'pickup' ? <Hand className="w-6 h-6 text-teal-700 flex-shrink-0" /> : <Package className="w-6 h-6 text-teal-700 flex-shrink-0" />}
                <div className="text-sm text-teal-900">
                  <p className="font-semibold">
                    {chosen?.method === 'pickup' ? `In ${shopper.firstName}'s hands at ${chosen.locationName}.` : `On ${shopper.firstName}'s doorstep in ${shopper.city}.`}
                  </p>
                  <p>
                    Bought in {channel.name}, filled by {chosen?.transferFromName ? `the ${chosen.transferFromName} and ${chosen.locationName}` : chosen?.locationType === 'store' ? chosen.locationName : `the ${chosen?.locationName}`}, and every update went back to {channel.name}. The channel never had to know which system did what: onX gave it one way to ask.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Engineer view */}
          <div className="card overflow-hidden">
            <button onClick={() => setShowEngineer(s => !s)} className="w-full flex items-center justify-between px-4 py-3 text-left">
              <span className="flex items-center gap-2 font-semibold text-gray-900"><Code2 className="w-4 h-4" /> Engineer view <span className="text-xs font-normal text-gray-500">{calls.length} live call{calls.length === 1 ? '' : 's'}</span></span>
              <ChevronDown className={`w-4 h-4 text-gray-500 transition-transform ${showEngineer ? 'rotate-180' : ''}`} />
            </button>
            {showEngineer && (
              <div className="border-t border-gray-100 divide-y divide-gray-100">
                {calls.length === 0 && <p className="px-4 py-3 text-sm text-gray-500">No calls yet.</p>}
                {calls.map(c => (
                  <div key={c.id} className="px-4 py-2.5">
                    <button onClick={() => setOpenCall(o => o === c.id ? null : c.id)} className="w-full flex items-center gap-2 text-left">
                      {typeof c.status === 'number' && c.status < 400
                        ? <CheckCircle2 className="w-4 h-4 text-teal-600 flex-shrink-0" />
                        : <XCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />}
                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${c.system === 'UCP' ? 'bg-indigo-100 text-indigo-800' : 'bg-teal-100 text-teal-800'}`}>{c.system}</span>
                      <span className="text-sm text-gray-900 min-w-0 flex-1 break-words">{c.label}</span>
                      <span className="text-xs text-gray-400 flex-shrink-0 hidden sm:inline">{c.by}</span>
                    </button>
                    {openCall === c.id && (
                      <div className="mt-2 space-y-2">
                        <p className="font-mono text-xs text-gray-600 break-all">{c.method} {c.path} · {String(c.status)}{c.ms ? ` · ${c.ms} ms` : ''}</p>
                        {c.request !== undefined && <pre className="text-[11px] bg-gray-900 text-gray-100 rounded p-2 overflow-x-auto max-h-64">{short(c.request)}</pre>}
                        <pre className="text-[11px] bg-gray-900 text-teal-100 rounded p-2 overflow-x-auto max-h-80">{short(c.response)}</pre>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
          <p className="text-xs text-gray-500">
            Every step is a live call to this demo store: UCP for the front door, onX for the back office. Planning notes are in <Link href="/story" className="underline">the stories</Link>; the open AI console is the <Link href="/playground" className="underline">playground</Link>.
          </p>
        </div>
      </div>
    </div>
  );
}

function UpdateBubble({ surface, text }: { surface: string; text: string }) {
  return (
    <div className="rounded-xl border border-indigo-100 bg-indigo-50 px-3 py-2">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-indigo-700">{surface}</p>
      <p className="text-sm text-indigo-950">{text}</p>
    </div>
  );
}

function JourneyRow({
  icon: Icon, actor, label, text, done, current, last,
}: {
  icon: typeof Truck; actor: string; label: string; text: string; done?: boolean; current?: boolean; last?: boolean;
}) {
  return (
    <li className="flex gap-3">
      <div className="flex flex-col items-center">
        <span className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${done ? 'bg-teal-500 text-white' : current ? 'bg-white border-2 border-teal-500 text-teal-600' : 'bg-gray-100 text-gray-400'}`}>
          <Icon className="w-4 h-4" />
        </span>
        {!last && <span className={`w-0.5 flex-1 min-h-[16px] ${done ? 'bg-teal-300' : 'bg-gray-200'}`} />}
      </div>
      <div className={`pb-4 min-w-0 ${done || current ? '' : 'opacity-50'}`}>
        <p className="text-sm font-semibold text-gray-900">{label} <span className="text-xs font-normal text-gray-500">· {actor}</span></p>
        <p className="text-sm text-gray-600">{done || current ? text : ''}</p>
      </div>
    </li>
  );
}
