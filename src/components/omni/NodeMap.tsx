// A schematic US map of Juniper's warehouses, stores and the shopper, with the
// route the order takes. Squares are warehouses, circles are stores.

import { LOCATIONS } from '@/lib/data/locations';
import type { NodeCheck } from '@/lib/omni/promise';

const W = 600;
const H = 330;
const x = (lng: number) => ((lng + 125) / 58) * W;
const y = (lat: number) => ((50 - lat) / 26) * H;

// Rough outline of the lower 48, as (lng, lat).
const OUTLINE: Array<[number, number]> = [
  [-124.7, 48.4], [-122.8, 49], [-95.2, 49], [-89.5, 48], [-84.5, 46.5], [-82.5, 45.3], [-82.4, 43],
  [-79, 43.3], [-76.5, 44.2], [-74.9, 45], [-71.5, 45], [-69.2, 47.4], [-67.8, 47.1], [-67, 44.8],
  [-70.2, 43.6], [-70.6, 42], [-71.9, 41.3], [-74, 40.6], [-74.9, 38.9], [-75.9, 37.2], [-75.5, 35.2],
  [-76.7, 34.7], [-78.9, 33.6], [-80.9, 32], [-81.4, 30.4], [-80, 26.8], [-80.4, 25.2], [-81.2, 25.2],
  [-82.7, 27.8], [-84.3, 30], [-86.5, 30.4], [-89.4, 30.2], [-91.5, 29.5], [-93.8, 29.7], [-95, 29.2],
  [-97.2, 27.7], [-97.4, 25.9], [-100, 28.2], [-101.5, 29.8], [-103.2, 29], [-104.5, 29.7], [-106.5, 31.8],
  [-108.2, 31.3], [-111.1, 31.3], [-114.8, 32.5], [-117.1, 32.5], [-118.5, 34], [-120.6, 34.5],
  [-121.9, 36.6], [-122.5, 37.8], [-124.2, 40.4], [-124.1, 42], [-124, 46.3],
];

// Label placement per location, so nearby labels don't collide.
const LABEL: Record<string, { dx: number; dy: number; anchor: 'start' | 'end' | 'middle' }> = {
  'ST-CHI': { dx: 0, dy: -12, anchor: 'middle' },
  'ST-BKN': { dx: -6, dy: 22, anchor: 'end' },
  'ST-SF': { dx: 12, dy: 14, anchor: 'start' },
};

export interface MapRoute {
  fromId: string;
  /** A store the order passes through (store transfer). */
  viaId?: string;
}

export function NodeMap({
  shopper, checked, route, activeId,
}: {
  shopper: { lat: number; lng: number; city: string };
  checked?: NodeCheck[];
  route?: MapRoute;
  activeId?: string;
}) {
  const byId = Object.fromEntries((checked ?? []).map(c => [c.locationId, c]));
  const pt = (id: string) => {
    const l = LOCATIONS.find(n => n.id === id)!;
    return { x: x(l.lng), y: y(l.lat) };
  };
  const sx = x(shopper.lng);
  const sy = y(shopper.lat);

  const legs: Array<{ a: { x: number; y: number }; b: { x: number; y: number } }> = [];
  if (route) {
    if (route.viaId) {
      legs.push({ a: pt(route.fromId), b: pt(route.viaId) });
      legs.push({ a: pt(route.viaId), b: { x: sx, y: sy } });
    } else {
      legs.push({ a: pt(route.fromId), b: { x: sx, y: sy } });
    }
  }

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label="Map of Juniper warehouses, stores and the shopper">
      <path
        d={OUTLINE.map(([lng, lat], i) => `${i ? 'L' : 'M'}${x(lng).toFixed(1)},${y(lat).toFixed(1)}`).join(' ') + 'Z'}
        className="fill-gray-100 stroke-gray-300"
        strokeWidth={1}
      />
      {legs.map((l, i) => (
        <line
          key={i} x1={l.a.x} y1={l.a.y} x2={l.b.x} y2={l.b.y}
          className="stroke-teal-500" strokeWidth={2.5} strokeDasharray="6 5" strokeLinecap="round"
        >
          <animate attributeName="stroke-dashoffset" from="22" to="0" dur="0.8s" repeatCount="indefinite" />
        </line>
      ))}
      {LOCATIONS.map(l => {
        const c = byId[l.id];
        const has = c?.hasAll;
        const active = activeId === l.id || route?.fromId === l.id || route?.viaId === l.id;
        const fill = !checked ? 'fill-white' : has ? 'fill-teal-500' : 'fill-gray-300';
        const stroke = active ? 'stroke-[#1a1a2e]' : 'stroke-gray-500';
        const px = x(l.lng);
        const py = y(l.lat);
        const lab = LABEL[l.id] ?? { dx: 12, dy: 4, anchor: 'start' as const };
        return (
          <g key={l.id}>
            {l.type === 'warehouse'
              ? <rect x={px - 7} y={py - 7} width={14} height={14} rx={2} className={`${fill} ${stroke}`} strokeWidth={active ? 3 : 1.5} />
              : <circle cx={px} cy={py} r={7} className={`${fill} ${stroke}`} strokeWidth={active ? 3 : 1.5} />}
            <text
              x={px + lab.dx} y={py + lab.dy}
              textAnchor={lab.anchor}
              className="fill-gray-700 text-[11px] font-medium"
            >
              {l.type === 'store' ? l.name.replace('Juniper ', '') + ' store' : l.city}
            </text>
          </g>
        );
      })}
      <g>
        <path
          d={`M${sx},${sy} l-7,-14 a8,8 0 1,1 14,0 z`}
          className="fill-rose-500 stroke-white" strokeWidth={1.5}
        />
        <circle cx={sx} cy={sy - 17} r={3} className="fill-white" />
      </g>
    </svg>
  );
}
