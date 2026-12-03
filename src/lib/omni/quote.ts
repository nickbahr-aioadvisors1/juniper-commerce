// Server-side helper: ask onX for stock at every location, then build the promise.
import { getInventoryItems, getProductVariants } from '@/lib/onx-client';
import { buildPromise, geocodeZip, type GeoPoint, type PromiseResult } from './promise';
import { getChannel } from './channels';

export interface QuoteInput {
  items: Array<{ sku: string; quantity: number }>;
  destination?: { zip?: string; lat?: number; lng?: number; label?: string };
  channel?: string;
}

export interface Quote extends PromiseResult {
  channel: { id: string; name: string; frontDoor: string };
  subtotal: number;
  lines: Array<{ sku: string; name: string; quantity: number; unitPrice: number }>;
  /** The onX calls made to answer, for the engineer view. */
  onx: Array<{ operation: string; sku: string; locations: number; totalAvailable: number }>;
}

export async function quoteFulfillment(input: QuoteInput): Promise<Quote> {
  const items = (input.items ?? []).filter(i => i?.sku).map(i => ({ sku: String(i.sku), quantity: Math.max(1, Number(i.quantity) || 1) }));
  if (!items.length) throw new QuoteError('items is required: [{ sku, quantity }]');

  const d = input.destination ?? {};
  const point: GeoPoint | undefined = typeof d.lat === 'number' && typeof d.lng === 'number'
    ? { lat: d.lat, lng: d.lng }
    : geocodeZip(d.zip);
  if (!point) throw new QuoteError('destination needs a US zip, or lat and lng');

  const inventory = [];
  const onx: Quote['onx'] = [];
  const lines: Quote['lines'] = [];
  for (const it of items) {
    const { items: rows } = await getInventoryItems({ sku: it.sku });
    inventory.push(...rows);
    onx.push({ operation: 'get-inventory', sku: it.sku, locations: rows.length, totalAvailable: rows.reduce((s, r) => s + (r.available ?? 0), 0) });
    const { items: variants } = await getProductVariants({ sku: it.sku });
    const v = variants[0];
    if (!v) throw new QuoteError(`Unknown SKU ${it.sku}`);
    lines.push({ sku: it.sku, name: v.title ?? it.sku, quantity: it.quantity, unitPrice: v.price ?? 0 });
  }
  const subtotal = Math.round(lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0) * 100) / 100;

  const channel = getChannel(input.channel);
  const result = buildPromise({ items, destination: { ...point, label: d.label }, inventory, subtotal });
  const options = result.options.map(o => channel.methods.includes(o.method)
    ? o
    : { ...o, available: false, reason: `${channel.name} orders don't offer this.` });

  return {
    ...result,
    options,
    channel: { id: channel.id, name: channel.name, frontDoor: channel.frontDoor },
    subtotal,
    lines,
    onx,
  };
}

export class QuoteError extends Error {}
