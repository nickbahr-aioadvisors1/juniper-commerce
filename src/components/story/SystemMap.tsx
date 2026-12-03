'use client';

import { ArrowRight, Lock, Bot, Store, CreditCard, Network, ClipboardList, Warehouse, Truck, Headphones } from 'lucide-react';
import { SYSTEMS, PUBLIC_ROW, PRIVATE_ROW, type SystemId } from '@/lib/story/systems';
import type { StepMode } from '@/lib/story/stories';

const ICONS: Record<SystemId, React.ReactNode> = {
  agent: <Bot className="w-4 h-4" />,
  ucp: <Store className="w-4 h-4" />,
  payment: <CreditCard className="w-4 h-4" />,
  onx: <Network className="w-4 h-4" />,
  oms: <ClipboardList className="w-4 h-4" />,
  wms: <Warehouse className="w-4 h-4" />,
  carrier: <Truck className="w-4 h-4" />,
  support: <Headphones className="w-4 h-4" />,
};

function Node({ id, state, mode }: { id: SystemId; state: 'idle' | 'active' | 'blocked'; mode: StepMode }) {
  const sys = SYSTEMS[id];
  const isOnx = id === 'onx';
  let cls = 'border-gray-200 bg-white text-gray-400';
  if (state === 'active') {
    if (id === 'support' && mode === 'today') cls = 'border-rose-300 bg-rose-50 text-rose-800 ring-2 ring-rose-200';
    else if (isOnx) cls = 'border-teal-500 bg-teal-500 text-white ring-2 ring-teal-200';
    else cls = 'border-teal-400 bg-teal-50 text-teal-900 ring-2 ring-teal-100';
  } else if (state === 'blocked') {
    cls = 'border-dashed border-rose-300 bg-white text-rose-400';
  } else if (isOnx && mode === 'today') {
    cls = 'border-dashed border-gray-300 bg-gray-50 text-gray-300';
  }
  return (
    <div
      className={`rounded-lg border px-3 py-2 min-w-0 transition-all duration-300 ${cls}`}
      data-state={state}
    >
      <div className="flex items-start gap-1.5 font-semibold text-sm leading-tight">
        <span className="shrink-0">{ICONS[id]}</span>
        <span className="min-w-0 break-words">{sys.name}</span>
        {state === 'blocked' && <Lock className="w-3.5 h-3.5 shrink-0" aria-label="unreachable" />}
      </div>
      <p className={`text-xs mt-0.5 leading-snug ${state === 'idle' ? 'text-gray-300' : 'opacity-80'}`}>
        {isOnx && mode === 'today' && state !== 'active' ? 'Not connected today' : sys.detail}
      </p>
    </div>
  );
}

export function SystemMap({ active, blocked = [], mode }: { active: SystemId[]; blocked?: SystemId[]; mode: StepMode }) {
  const stateOf = (id: SystemId): 'idle' | 'active' | 'blocked' =>
    blocked.includes(id) ? 'blocked' : active.includes(id) ? 'active' : 'idle';

  const crossing = active.some(id => SYSTEMS[id].zone === 'private') && active.some(id => SYSTEMS[id].zone === 'public');
  const lineTone = blocked.length > 0
    ? 'border-rose-300 text-rose-500'
    : crossing && active.includes('onx')
      ? 'border-teal-400 text-teal-600'
      : 'border-gray-300 text-gray-400';
  const lineLabel = blocked.length > 0
    ? 'Agent can’t get past the storefront'
    : crossing && active.includes('onx')
      ? 'Crossed safely through onX'
      : 'Merchant firewall';

  return (
    <div className="rounded-xl border border-gray-200 bg-gray-50 p-3 sm:p-4" aria-label="Systems involved in this step">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400 mb-2">Public: any agent can reach</p>
      <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr_auto_1fr] items-center gap-2">
        {PUBLIC_ROW.map((id, i) => (
          <div key={id} className="contents">
            <Node id={id} state={stateOf(id)} mode={mode} />
            {i < PUBLIC_ROW.length - 1 && <ArrowRight className="hidden sm:block w-4 h-4 text-gray-300" aria-hidden />}
          </div>
        ))}
      </div>

      <div className={`my-3 border-t-2 border-dashed ${lineTone} relative`}>
        <span className={`absolute left-1/2 -translate-x-1/2 -top-2.5 bg-gray-50 px-2 text-[11px] font-semibold uppercase tracking-wider ${lineTone.split(' ')[1]}`}>
          {lineLabel}
        </span>
      </div>

      <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400 mb-2">Private: the merchant&apos;s back office</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1.1fr_1fr_1fr_1fr] gap-2">
        <div className="sm:col-span-2 lg:col-span-1 lg:row-span-2 flex">
          <div className="flex-1"><Node id="onx" state={stateOf('onx')} mode={mode} /></div>
        </div>
        {PRIVATE_ROW.filter(id => id !== 'onx').map(id => (
          <Node key={id} id={id} state={stateOf(id)} mode={mode} />
        ))}
      </div>
    </div>
  );
}
