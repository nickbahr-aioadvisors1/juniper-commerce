// The delivery promise: given a cart and where the shopper is, ask every
// warehouse and store (through onX inventory) and return the honest options:
// ship to home, pick up in store, or same-day courier.
//
// This is the logic an order management system runs. onX is what lets any
// channel (an AI assistant, a marketplace, a delivery app, the brand's own
// site or a store) ask for it in one standard way.

import { LOCATIONS, getLocation, type FulfillmentLocation } from '@/lib/data/locations';
import type { InventoryItem } from '@/types/onx';

export type FulfillmentMethod = 'ship' | 'pickup' | 'same_day';

export interface GeoPoint { lat: number; lng: number }

export interface FulfillmentOption {
  method: FulfillmentMethod;
  available: boolean;
  /** Why it is not available, in plain words. */
  reason?: string;
  locationId?: string;
  locationName?: string;
  locationType?: 'warehouse' | 'store';
  distanceMiles?: number;
  /** Store pickup filled by a transfer from this warehouse. */
  transferFromId?: string;
  transferFromName?: string;
  carrier?: string;
  shippingClass?: string;
  fee: number;
  /** e.g. "Arrives Thursday, Dec 10". Times are the shopper's local time. */
  promise?: string;
  /** Promised date, YYYY-MM-DD in the shopper's local time. */
  promiseDate?: string;
}

export interface NodeCheck {
  locationId: string;
  name: string;
  type: 'warehouse' | 'store';
  city: string;
  distanceMiles: number;
  /** Units available for each SKU in the cart. */
  available: Record<string, number>;
  hasAll: boolean;
}

export interface PromiseResult {
  destination: GeoPoint & { label?: string };
  checked: NodeCheck[];
  options: FulfillmentOption[];
  /** The demo clock: every promise is made as if it is 11 AM, shopper's local time, today. */
  asOf: string;
}

// ---- Geography --------------------------------------------------------------

const ZIPS: Record<string, GeoPoint> = {
  '11201': { lat: 40.693, lng: -73.990 }, '11217': { lat: 40.682, lng: -73.979 },
  '11211': { lat: 40.712, lng: -73.953 }, '10001': { lat: 40.750, lng: -73.997 },
  '10011': { lat: 40.741, lng: -74.000 }, '07030': { lat: 40.745, lng: -74.032 },
  '60607': { lat: 41.875, lng: -87.651 }, '60622': { lat: 41.902, lng: -87.677 },
  '60614': { lat: 41.922, lng: -87.650 }, '60201': { lat: 42.051, lng: -87.684 },
  '94110': { lat: 37.749, lng: -122.415 }, '94103': { lat: 37.773, lng: -122.411 },
  '94607': { lat: 37.804, lng: -122.295 }, '78701': { lat: 30.270, lng: -97.742 },
  '80202': { lat: 39.753, lng: -104.999 }, '97201': { lat: 45.507, lng: -122.690 },
  '28801': { lat: 35.596, lng: -82.556 }, '98101': { lat: 47.611, lng: -122.334 },
  '33101': { lat: 25.779, lng: -80.198 }, '02108': { lat: 42.357, lng: -71.064 },
  '90012': { lat: 34.062, lng: -118.240 }, '30303': { lat: 33.753, lng: -84.390 },
};

// Rough centre of each US ZIP region (first digit), for addresses we don't list.
const ZIP_REGIONS: GeoPoint[] = [
  { lat: 42.4, lng: -71.8 }, { lat: 40.8, lng: -74.5 }, { lat: 38.9, lng: -77.5 },
  { lat: 33.5, lng: -84.4 }, { lat: 40.0, lng: -84.0 }, { lat: 43.0, lng: -93.0 },
  { lat: 39.1, lng: -94.6 }, { lat: 31.0, lng: -97.0 }, { lat: 39.7, lng: -105.0 },
  { lat: 37.0, lng: -120.0 },
];

export function geocodeZip(zip?: string): GeoPoint | undefined {
  if (!zip) return undefined;
  const z = zip.trim().slice(0, 5);
  if (ZIPS[z]) return ZIPS[z];
  const d = parseInt(z[0] ?? '', 10);
  return Number.isFinite(d) ? ZIP_REGIONS[d] : undefined;
}

export function milesBetween(a: GeoPoint, b: GeoPoint): number {
  const R = 3958.8;
  const toRad = (x: number) => (x * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)) * 10) / 10;
}

// ---- Dates ----------------------------------------------------------------

function addBusinessDays(from: Date, days: number): Date {
  const d = new Date(from);
  let left = days;
  while (left > 0) {
    d.setDate(d.getDate() + 1);
    const day = d.getDay();
    if (day !== 0 && day !== 6) left -= 1;
  }
  return d;
}

function dayLabel(d: Date, today: Date): string {
  const same = (a: Date, b: Date) => a.toDateString() === b.toDateString();
  const tomorrow = new Date(today); tomorrow.setDate(today.getDate() + 1);
  if (same(d, today)) return 'today';
  if (same(d, tomorrow)) return 'tomorrow';
  return d.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
}

/** Calendar date in the shopper's local terms (no time zone), e.g. 2026-12-08. */
function ymd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function transitDays(miles: number): number {
  if (miles <= 150) return 1;
  if (miles <= 600) return 2;
  if (miles <= 1400) return 3;
  return 4;
}

// ---- The promise --------------------------------------------------------------

export const PICKUP_RADIUS_MILES = 40;
export const SAME_DAY_RADIUS_MILES = 15;
export const SAME_DAY_FEE = 7.99;

export function buildPromise(params: {
  items: Array<{ sku: string; quantity: number }>;
  destination: GeoPoint & { label?: string };
  inventory: InventoryItem[];
  subtotal: number;
  now?: Date;
}): PromiseResult {
  const { items, destination, inventory, subtotal } = params;
  const today = params.now ? new Date(params.now) : new Date();
  today.setHours(11, 0, 0, 0);

  const checked: NodeCheck[] = LOCATIONS.map(loc => {
    const available: Record<string, number> = {};
    for (const it of items) {
      available[it.sku] = inventory
        .filter(i => i.sku === it.sku && i.locationId === loc.id)
        .reduce((s, i) => s + (i.available ?? 0), 0);
    }
    return {
      locationId: loc.id, name: loc.name, type: loc.type, city: loc.city,
      distanceMiles: milesBetween(destination, loc),
      available,
      hasAll: items.every(it => available[it.sku] >= it.quantity),
    };
  }).sort((a, b) => a.distanceMiles - b.distanceMiles);

  const shipFee = subtotal >= 150 ? 0 : 9.99;
  const options: FulfillmentOption[] = [];
  const loc = (id: string) => getLocation(id) as FulfillmentLocation;

  // Ship to home: the closest warehouse with everything; a store only if no warehouse can.
  const shipNode = checked.find(c => c.type === 'warehouse' && c.hasAll)
    ?? checked.find(c => c.type === 'store' && c.hasAll && loc(c.locationId).canShip);
  if (shipNode) {
    const arrive = addBusinessDays(today, transitDays(shipNode.distanceMiles) + 1);
    options.push({
      method: 'ship', available: true,
      locationId: shipNode.locationId, locationName: shipNode.name, locationType: shipNode.type,
      distanceMiles: shipNode.distanceMiles,
      carrier: 'UPS', shippingClass: 'Ground', fee: shipFee,
      promise: `Arrives ${dayLabel(arrive, today)}`, promiseDate: ymd(arrive),
    });
  } else {
    options.push({ method: 'ship', available: false, fee: shipFee, reason: 'Out of stock everywhere.' });
  }

  // Pick up in store: the nearest store within reach.
  const nearStore = checked.find(c => c.type === 'store' && c.distanceMiles <= PICKUP_RADIUS_MILES);
  if (!nearStore) {
    options.push({ method: 'pickup', available: false, fee: 0, reason: 'No Juniper store near this address.' });
  } else if (nearStore.hasAll) {
    const ready = new Date(today); ready.setHours(13, 0, 0, 0);
    options.push({
      method: 'pickup', available: true,
      locationId: nearStore.locationId, locationName: nearStore.name, locationType: 'store',
      distanceMiles: nearStore.distanceMiles,
      carrier: 'Store pickup', shippingClass: 'Pickup', fee: 0,
      promise: 'Ready for pickup today by 1 PM', promiseDate: ymd(ready),
    });
  } else {
    // Not on the store's shelf: send it from the closest warehouse that has it.
    const source = checked
      .filter(c => c.type === 'warehouse' && c.hasAll)
      .map(c => ({ c, miles: milesBetween(loc(nearStore.locationId), loc(c.locationId)) }))
      .sort((a, b) => a.miles - b.miles)[0];
    if (source) {
      const ready = addBusinessDays(today, transitDays(source.miles) + 1);
      options.push({
        method: 'pickup', available: true,
        locationId: nearStore.locationId, locationName: nearStore.name, locationType: 'store',
        distanceMiles: nearStore.distanceMiles,
        transferFromId: source.c.locationId, transferFromName: source.c.name,
        carrier: 'Store transfer', shippingClass: 'Pickup', fee: 0,
        promise: `Ready for pickup ${dayLabel(ready, today)} (sent from the ${source.c.name})`,
        promiseDate: ymd(ready),
      });
    } else {
      options.push({ method: 'pickup', available: false, fee: 0, reason: `${nearStore.name} is out of stock and no warehouse can send it.` });
    }
  }

  // Same-day courier: a nearby store must have it on the shelf now.
  const sameDayStore = checked.find(c => c.type === 'store' && c.distanceMiles <= SAME_DAY_RADIUS_MILES);
  if (!sameDayStore) {
    options.push({ method: 'same_day', available: false, fee: SAME_DAY_FEE, reason: 'No Juniper store close enough for a courier.' });
  } else if (!sameDayStore.hasAll) {
    options.push({ method: 'same_day', available: false, fee: SAME_DAY_FEE, reason: `Not on the shelf at ${sameDayStore.name} today.` });
  } else {
    const by = new Date(today); by.setHours(19, 0, 0, 0);
    options.push({
      method: 'same_day', available: true,
      locationId: sameDayStore.locationId, locationName: sameDayStore.name, locationType: 'store',
      distanceMiles: sameDayStore.distanceMiles,
      carrier: 'DoorDash Drive', shippingClass: 'Same day', fee: SAME_DAY_FEE,
      promise: 'Delivered today by 7 PM', promiseDate: ymd(by),
    });
  }

  return { destination, checked, options, asOf: `${ymd(today)} 11:00 AM, shopper's local time` };
}

export const METHOD_LABEL: Record<FulfillmentMethod, string> = {
  ship: 'Ship to home',
  pickup: 'Pick up in store',
  same_day: 'Same-day delivery',
};
