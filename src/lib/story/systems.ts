// The systems that appear on the "behind the counter" map in every story.
// Public systems are what any shopper's agent can reach. Private systems sit
// behind the merchant's firewall; onX is the one language they share.

import { locationName } from '@/lib/data/locations';

export type SystemId =
  | 'agent'
  | 'ucp'
  | 'payment'
  | 'onx'
  | 'oms'
  | 'wms'
  | 'carrier'
  | 'support';

export interface SystemInfo {
  id: SystemId;
  name: string;
  detail: string;
  zone: 'public' | 'private';
}

export const SYSTEMS: Record<SystemId, SystemInfo> = {
  agent: { id: 'agent', name: "Shopper's AI agent", detail: 'ChatGPT, Gemini, Copilot or any assistant', zone: 'public' },
  ucp: { id: 'ucp', name: 'Store front door', detail: 'UCP: catalog, cart, checkout', zone: 'public' },
  payment: { id: 'payment', name: 'Payment', detail: 'AP2, wallet or card processor', zone: 'public' },
  onx: { id: 'onx', name: 'onX', detail: 'One language for the back office', zone: 'private' },
  oms: { id: 'oms', name: 'Order management', detail: 'OMS: the order of record', zone: 'private' },
  wms: { id: 'wms', name: 'Warehouses and stores', detail: '3 warehouses, 3 stores', zone: 'private' },
  carrier: { id: 'carrier', name: 'Carriers', detail: 'UPS, FedEx, USPS', zone: 'private' },
  support: { id: 'support', name: 'Customer service', detail: 'Tickets, emails, phone calls', zone: 'private' },
};

export const PUBLIC_ROW: SystemId[] = ['agent', 'ucp', 'payment'];
export const PRIVATE_ROW: SystemId[] = ['onx', 'oms', 'wms', 'carrier', 'support'];

export const WAREHOUSES: Record<string, { name: string; place: string }> = {
  WH001: { name: 'Portland warehouse', place: 'Oregon' },
  WH002: { name: 'Denver warehouse', place: 'Colorado' },
  WH003: { name: 'Asheville warehouse', place: 'North Carolina' },
};

export function warehouseName(locationId: string): string {
  return locationName(locationId);
}
