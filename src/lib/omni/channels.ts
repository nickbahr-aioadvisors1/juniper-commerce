// Where orders come from. Each channel has its own front door (an agent
// checkout protocol, a marketplace order feed, a delivery app, a storefront or
// a point of sale), but every order lands in the same back office through onX.

import type { FulfillmentMethod } from './promise';

export type ChannelKind = 'ai' | 'marketplace' | 'delivery' | 'brand' | 'store';

export interface Channel {
  id: string;
  name: string;
  kind: ChannelKind;
  /** How the order reaches Juniper. */
  frontDoor: string;
  /** Who the shopper talks to there. */
  surface: string;
  methods: FulfillmentMethod[];
  /** One line for the picker. */
  blurb: string;
}

export const CHANNEL_KINDS: Record<ChannelKind, string> = {
  ai: 'AI assistants',
  marketplace: 'Marketplaces',
  delivery: 'Delivery apps',
  brand: "Juniper's own",
  store: "Juniper's own",
};

export const CHANNELS: Channel[] = [
  {
    id: 'chatgpt', name: 'ChatGPT', kind: 'ai', frontDoor: 'Agent checkout', surface: 'ChatGPT',
    methods: ['ship', 'pickup', 'same_day'], blurb: 'Shopper buys inside a chat.',
  },
  {
    id: 'gemini', name: 'Gemini', kind: 'ai', frontDoor: 'UCP checkout', surface: 'Gemini',
    methods: ['ship', 'pickup', 'same_day'], blurb: "Google's agent checks out through UCP.",
  },
  {
    id: 'perplexity', name: 'Perplexity', kind: 'ai', frontDoor: 'Agent checkout', surface: 'Perplexity',
    methods: ['ship', 'pickup', 'same_day'], blurb: 'Answer engine with a buy button.',
  },
  {
    id: 'amazon', name: 'Amazon', kind: 'marketplace', frontDoor: 'Marketplace order feed', surface: 'Amazon',
    methods: ['ship'], blurb: 'Juniper sells and ships its own orders.',
  },
  {
    id: 'walmart', name: 'Walmart', kind: 'marketplace', frontDoor: 'Marketplace order feed', surface: 'Walmart',
    methods: ['ship'], blurb: 'Marketplace seller order.',
  },
  {
    id: 'target', name: 'Target', kind: 'marketplace', frontDoor: 'Marketplace order feed', surface: 'Target',
    methods: ['ship'], blurb: 'Marketplace seller order.',
  },
  {
    id: 'doordash', name: 'DoorDash', kind: 'delivery', frontDoor: 'Delivery app order', surface: 'DoorDash',
    methods: ['same_day', 'pickup'], blurb: 'Delivered from a nearby store today.',
  },
  {
    id: 'website', name: 'juniper.com', kind: 'brand', frontDoor: 'Storefront checkout', surface: 'juniper.com',
    methods: ['ship', 'pickup', 'same_day'], blurb: "The brand's own site and app.",
  },
  {
    id: 'store', name: 'In a Juniper store', kind: 'store', frontDoor: 'Point of sale', surface: 'the store associate',
    methods: ['ship', 'pickup'], blurb: 'Sold out on the shelf? Save the sale.',
  },
];

export function getChannel(id?: string): Channel {
  return CHANNELS.find(c => c.id === id) ?? CHANNELS.find(c => c.id === 'website')!;
}

export interface Shopper {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  address1: string;
  city: string;
  stateOrProvince: string;
  zipCodeOrPostalCode: string;
  country: 'US';
  lat: number;
  lng: number;
  /** Shown on the picker. */
  note: string;
}

export const SHOPPERS: Shopper[] = [
  {
    id: 'alex', firstName: 'Alex', lastName: 'Rivera', email: 'alex.rivera@example.com',
    address1: '214 Bergen St', city: 'Brooklyn', stateOrProvince: 'NY', zipCodeOrPostalCode: '11217', country: 'US',
    lat: 40.683, lng: -73.980, note: 'Half a mile from Juniper Brooklyn',
  },
  {
    id: 'sam', firstName: 'Sam', lastName: 'Okafor', email: 'sam.okafor@example.com',
    address1: '1550 N Damen Ave', city: 'Chicago', stateOrProvince: 'IL', zipCodeOrPostalCode: '60622', country: 'US',
    lat: 41.909, lng: -87.677, note: 'Two miles from Juniper Chicago',
  },
  {
    id: 'priya', firstName: 'Priya', lastName: 'Shah', email: 'priya.shah@example.com',
    address1: '1200 Broadway', city: 'Oakland', stateOrProvince: 'CA', zipCodeOrPostalCode: '94607', country: 'US',
    lat: 37.803, lng: -122.272, note: 'Across the bay from Juniper San Francisco',
  },
  {
    id: 'jordan', firstName: 'Jordan', lastName: 'Lee', email: 'jordan.lee@example.com',
    address1: '600 Congress Ave', city: 'Austin', stateOrProvince: 'TX', zipCodeOrPostalCode: '78701', country: 'US',
    lat: 30.268, lng: -97.743, note: 'No Juniper store nearby',
  },
];

export const HERO_SKUS = ['WPB-08', 'RJ-M', 'HL350-BK', 'SP45-SG'];

/** What the shopper says to start, per product. */
export const ASKS: Record<string, string> = {
  'WPB-08': 'I need waterproof hiking boots in size 8 for this weekend.',
  'RJ-M': 'Find me a rain jacket in medium. I leave on a trip next week.',
  'HL350-BK': 'I need a headlamp tonight, we are camping tomorrow.',
  'SP45-SG': 'I want the Summit Pack 45L in Slate Gray.',
};
