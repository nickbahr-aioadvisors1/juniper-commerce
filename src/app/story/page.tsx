import Link from 'next/link';
import type { Metadata } from 'next';
import { ArrowRight, Play, Clock, Code2, FlaskConical, Bot } from 'lucide-react';
import { STORIES, PLANNED, ICPS, type IcpId } from '@/lib/story/stories';

export const metadata: Metadata = {
  title: 'After the agent hits buy | Juniper × onX',
  description:
    'AI agents can shop and check out today. What happens after the order leaves the storefront? Interactive stories showing how UCP and onX work together.',
};

const JOURNEY = [
  { label: 'Discover', side: 'ucp' },
  { label: 'Cart', side: 'ucp' },
  { label: 'Pay', side: 'ucp' },
  { label: 'Confirm', side: 'both' },
  { label: 'Pick and pack', side: 'onx' },
  { label: 'Ship', side: 'onx' },
  { label: 'Deliver', side: 'onx' },
  { label: 'Change or return', side: 'onx' },
] as const;

const FRONT_DOORS = [
  { group: 'AI assistants', items: ['ChatGPT', 'Gemini and AI Mode', 'Copilot', 'Perplexity', 'Alexa', 'Brand-owned agents'] },
  { group: 'Agent protocols', items: ['UCP', 'ACP', 'AP2', 'MCP', 'A2A'] },
  { group: 'Commerce platforms', items: ['Shopify', 'commercetools', 'Salesforce Commerce', 'BigCommerce', 'Adobe Commerce', 'Custom storefronts'] },
  { group: 'Marketplaces and retailers', items: ['Amazon', 'Walmart', 'Target', 'Department stores', 'Social shops'] },
  { group: 'B2B channels', items: ['Procurement agents', 'EDI', 'Punchout', 'Sales reps'] },
];

const BACK_OFFICE = ['Order management', 'Warehouses and 3PLs', 'Inventory', 'Carriers', 'ERP and finance', 'Returns'];

const ICP_LABEL: Record<IcpId, string> = Object.fromEntries(ICPS.map(i => [i.id, i.name])) as Record<IcpId, string>;

export default function StoryIndex() {
  const [lead, ...rest] = STORIES;

  return (
    <div>
      {/* Hero */}
      <section className="bg-gray-900 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 md:py-20">
          <p className="text-teal-400 text-sm font-semibold uppercase tracking-wider mb-3">Juniper × onX</p>
          <h1 className="text-4xl md:text-5xl font-bold leading-tight max-w-3xl">
            AI agents can buy things now. <span className="text-teal-400">What happens after they hit buy?</span>
          </h1>
          <p className="text-lg text-gray-300 mt-5 max-w-2xl leading-relaxed">
            Shoppers already check out through AI assistants. But once the order leaves the storefront, it lands in a back office the
            agent can&apos;t reach: order systems, warehouses, carriers. Every change, delay and &ldquo;where is it?&rdquo; turns back into a support ticket.
            These short stories show the gap, and how onX closes it, using this demo store&apos;s real data.
          </p>
          <div className="flex flex-wrap gap-3 mt-8">
            <Link href={`/story/${lead.id}`} className="btn-primary">
              <Play className="w-4 h-4" /> Play &ldquo;{lead.title}&rdquo; ({lead.minutes} min)
            </Link>
            <Link href="/omnichannel" className="inline-flex items-center gap-2 bg-white text-[#1a1a2e] hover:bg-teal-50 px-6 py-3 rounded-lg font-semibold">
              Try it live: order from anywhere <ArrowRight className="w-4 h-4" />
            </Link>
            <a href="#who" className="inline-flex items-center gap-2 border border-white/30 hover:border-white text-white px-6 py-3 rounded-lg font-medium">
              Who it&apos;s for
            </a>
          </div>
        </div>
      </section>

      {/* Where UCP stops */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <h2 className="text-2xl md:text-3xl font-bold text-gray-900">Two standards, one order</h2>
        <p className="text-gray-600 mt-2 max-w-3xl leading-relaxed">
          UCP, the Universal Commerce Protocol, standardizes how an agent shops: finding products, building a cart and paying.
          Google&apos;s UCP guide leaves the merchant in charge of everything after the order is confirmed. onX, the Order Network
          eXchange, standardizes that second half: how the systems that fill an order answer questions and take instructions.
        </p>

        <div className="mt-8 overflow-x-auto">
          <div className="min-w-[720px]">
            <div className="grid grid-cols-8 gap-1.5">
              {JOURNEY.map(j => (
                <div
                  key={j.label}
                  className={`rounded-md px-2 py-3 text-center text-sm font-semibold ${
                    j.side === 'ucp' ? 'bg-blue-50 text-blue-900' : j.side === 'onx' ? 'bg-teal-50 text-teal-900' : 'bg-gradient-to-r from-blue-50 to-teal-50 text-gray-900'
                  }`}
                >
                  {j.label}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-8 gap-1.5 mt-2 text-sm">
              <div className="col-span-4 border-t-4 border-blue-400 pt-2">
                <p className="font-semibold text-blue-900">UCP: how agents shop</p>
                <p className="text-gray-600">Public. The storefront&apos;s front door.</p>
              </div>
              <div className="col-start-4 col-span-5 border-t-4 border-teal-500 pt-2 mt-1">
                <p className="font-semibold text-teal-900">onX: how orders get done</p>
                <p className="text-gray-600">Private. Order systems, warehouses, carriers, returns.</p>
              </div>
            </div>
          </div>
        </div>
        <p className="text-sm text-gray-500 mt-6 max-w-3xl">
          Even UCP&apos;s own post-purchase updates (shipped, delivered, returned) have to come from the back office first. onX is the
          standard way to get them there, from any order system or warehouse.
        </p>
      </section>

      {/* Stories */}
      <section className="bg-gray-100/70 py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-2xl md:text-3xl font-bold text-gray-900">Play a story</h2>
          <p className="text-gray-600 mt-2 max-w-3xl">
            Each story runs twice: today, when the agent can only reach the storefront, and with onX, when the back office can answer.
            Every step calls this store&apos;s real UCP and onX endpoints. Open the engineer view to see the calls.
          </p>

          <Link href={`/story/${lead.id}`} className="group mt-8 block card p-6 md:p-8 hover:shadow-md transition-shadow">
            <div className="flex flex-col md:flex-row md:items-center gap-6">
              <div className="flex-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">Start here</p>
                <h3 className="text-2xl font-bold text-gray-900 mt-1">{lead.title}</h3>
                <p className="text-gray-500 italic mt-1">&ldquo;{lead.question}&rdquo;</p>
                <p className="text-gray-700 mt-3 leading-relaxed max-w-2xl">{lead.summary}</p>
                <div className="grid sm:grid-cols-2 gap-3 mt-5 text-sm">
                  <p className="rounded-lg bg-blue-50 text-blue-900 px-3 py-2"><span className="font-semibold">UCP does:</span> {lead.ucpPart}</p>
                  <p className="rounded-lg bg-teal-50 text-teal-900 px-3 py-2"><span className="font-semibold">onX adds:</span> {lead.onxPart}</p>
                </div>
              </div>
              <span className="btn-primary self-start md:self-center">
                <Play className="w-4 h-4" /> Play · {lead.minutes} min
              </span>
            </div>
          </Link>

          <div className="grid md:grid-cols-2 gap-6 mt-6">
            {rest.map(s => (
              <Link key={s.id} href={`/story/${s.id}`} className="card p-6 hover:shadow-md transition-shadow flex flex-col">
                <h3 className="text-xl font-bold text-gray-900">{s.title}</h3>
                <p className="text-gray-500 italic mt-1">&ldquo;{s.question}&rdquo;</p>
                <p className="text-gray-700 mt-3 leading-relaxed flex-1">{s.summary}</p>
                <p className="text-sm mt-4"><span className="font-semibold text-teal-800">onX adds:</span> <span className="text-gray-700">{s.onxPart}</span></p>
                <span className="mt-4 inline-flex items-center gap-1.5 text-teal-700 font-semibold text-sm">
                  <Clock className="w-4 h-4" /> {s.minutes} min · Play <ArrowRight className="w-4 h-4" />
                </span>
              </Link>
            ))}
          </div>

          <h3 className="text-lg font-bold text-gray-900 mt-12">Next stories to build</h3>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-4">
            {PLANNED.map(p => (
              <div key={p.title} className="rounded-xl border border-dashed border-gray-300 bg-white/60 p-5">
                <p className="font-semibold text-gray-900">{p.title}</p>
                <p className="text-sm text-gray-500 italic mt-1">&ldquo;{p.question}&rdquo;</p>
                <p className="text-sm text-gray-700 mt-2 leading-relaxed">{p.summary}</p>
                <p className="text-xs text-gray-400 mt-3">{p.icps.map(i => ICP_LABEL[i]).join(' · ')}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Any front door */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <h2 className="text-2xl md:text-3xl font-bold text-gray-900">Any front door. One back-office language.</h2>
        <p className="text-gray-600 mt-2 max-w-3xl leading-relaxed">
          Shoppers and buyers don&apos;t care where an order is placed, and neither do their agents. The same order may start in an
          assistant, a marketplace, a store&apos;s own site or a buyer&apos;s procurement system. onX isn&apos;t tied to one platform or one
          agent. It sits behind all of them, so a merchant connects its back office once.
        </p>
        <div className="mt-8 grid lg:grid-cols-[1fr_auto_1fr] gap-6 items-center">
          <div className="space-y-3">
            {FRONT_DOORS.map(g => (
              <div key={g.group} className="card px-4 py-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">{g.group}</p>
                <p className="text-sm text-gray-800 mt-1">{g.items.join(' · ')}</p>
              </div>
            ))}
          </div>
          <div className="flex lg:flex-col items-center justify-center gap-3 py-2">
            <ArrowRight className="w-6 h-6 text-gray-300 rotate-90 lg:rotate-0" aria-hidden />
            <div className="rounded-2xl bg-teal-500 text-white px-6 py-5 text-center shadow-lg">
              <p className="text-2xl font-bold">onX</p>
              <p className="text-xs text-teal-50 mt-1 max-w-[10rem]">Open standard from the Commerce Operations Foundation</p>
            </div>
            <ArrowRight className="w-6 h-6 text-gray-300 rotate-90 lg:rotate-0" aria-hidden />
          </div>
          <div className="grid grid-cols-2 gap-3">
            {BACK_OFFICE.map(b => (
              <div key={b} className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-4 text-sm font-semibold text-teal-900">{b}</div>
            ))}
          </div>
        </div>
      </section>

      {/* Who it's for */}
      <section id="who" className="bg-gray-900 text-white py-14 scroll-mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-2xl md:text-3xl font-bold">Who it&apos;s for</h2>
          <p className="text-gray-400 mt-2 max-w-3xl">Different seats, same problem: the order can&apos;t answer for itself once it leaves the storefront.</p>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-8">
            {ICPS.map(icp => {
              const stories = STORIES.filter(s => s.icps.includes(icp.id));
              return (
                <div key={icp.id} className="rounded-xl bg-white/5 border border-white/10 p-5 flex flex-col">
                  <p className="font-semibold text-lg">{icp.name}</p>
                  <p className="text-xs text-gray-400 mt-0.5">{icp.examples}</p>
                  <p className="text-sm text-gray-300 mt-3 leading-relaxed"><span className="text-rose-300 font-semibold">Today: </span>{icp.pain}</p>
                  <p className="text-sm text-gray-100 mt-2 leading-relaxed flex-1"><span className="text-teal-300 font-semibold">With onX: </span>{icp.gain}</p>
                  {stories.length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-4">
                      {stories.map(s => (
                        <Link key={s.id} href={`/story/${s.id}`} className="text-xs font-medium bg-white/10 hover:bg-white/20 rounded-full px-2.5 py-1">
                          {s.title} →
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* For engineers */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <h2 className="text-2xl font-bold text-gray-900">Want to see how it&apos;s built?</h2>
        <div className="grid md:grid-cols-3 gap-4 mt-6">
          <Link href="/playground" className="card p-5 hover:shadow-md transition-shadow">
            <Bot className="w-5 h-5 text-teal-600" />
            <p className="font-semibold text-gray-900 mt-2">AI Playground</p>
            <p className="text-sm text-gray-600 mt-1">Ask your own questions. An AI agent calls the onX tools live.</p>
          </Link>
          <Link href="/docs" className="card p-5 hover:shadow-md transition-shadow">
            <Code2 className="w-5 h-5 text-teal-600" />
            <p className="font-semibold text-gray-900 mt-2">Developer docs</p>
            <p className="text-sm text-gray-600 mt-1">The 12 onX operations, the UCP bridge and how to run Juniper yourself.</p>
          </Link>
          <Link href="/conformance" className="card p-5 hover:shadow-md transition-shadow">
            <FlaskConical className="w-5 h-5 text-teal-600" />
            <p className="font-semibold text-gray-900 mt-2">Conformance tests</p>
            <p className="text-sm text-gray-600 mt-1">Check any onX server against the standard.</p>
          </Link>
        </div>
        <p className="text-xs text-gray-400 mt-8 max-w-3xl">
          Juniper is a fictional store. Products, orders and warehouses are demo data. UCP details are based on Google&apos;s published UCP
          developer guide. onX is an open standard from the Commerce Operations Foundation.
        </p>
      </section>
    </div>
  );
}
