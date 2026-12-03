// Stories for /story. Each story is a short, familiar commerce moment told
// twice: how it goes today, when an AI agent can reach the storefront but not
// the back office, and how it goes when the back office speaks onX.
//
// Steps can carry live calls. The player runs them against this Juniper
// instance's real UCP and onX endpoints and shows the requests and responses
// in the engineer view, so the story and the API never drift apart.

import type { SystemId } from './systems';
import { warehouseName } from './systems';

export type Ctx = Record<string, any>;
type Json = any;

export type StepMode = 'shared' | 'today' | 'onx';

export interface Bubble {
  who: 'shopper' | 'agent' | 'note';
  text: string | ((ctx: Ctx) => string);
}

export interface LiveCall {
  system: SystemId;
  label: string;
  method: 'GET' | 'POST';
  path: (ctx: Ctx) => string;
  body?: (ctx: Ctx) => Json;
  /** Save values for later steps (order id, stock counts...). */
  capture?: (res: Json, ctx: Ctx) => void;
  /** One plain sentence about what came back. */
  summary?: (res: Json, ctx: Ctx) => string;
}

export interface StoryStep {
  id: string;
  title: string;
  mode: StepMode;
  chat: Bubble[];
  /** What a business leader should take away from this step. */
  caption: string | ((ctx: Ctx) => string);
  /** Systems lit up on the map. */
  active: SystemId[];
  /** Systems shown as a dead end on the map. */
  blocked?: SystemId[];
  calls?: LiveCall[];
  outcomes?: Array<{ text: string; tone: 'bad' | 'good' | 'neutral' }>;
}

export interface Story {
  id: string;
  title: string;
  question: string;
  summary: string;
  minutes: number;
  icps: IcpId[];
  ucpPart: string;
  onxPart: string;
  steps: StoryStep[];
}

export type IcpId = 'brands' | 'platforms' | 'oms' | 'logistics' | 'integrators' | 'b2b' | 'agents';

// ── helpers ──────────────────────────────────────────────────────────────────

export function money(n: unknown): string {
  const v = typeof n === 'number' ? n : Number(n);
  if (!Number.isFinite(v)) return '$—';
  return v.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
}

function availabilityByLocation(res: Json): Array<{ locationId: string; available: number }> {
  const items: Array<{ locationId: string; available: number }> = res?.items ?? [];
  return items.map(i => ({ locationId: i.locationId, available: i.available ?? 0 }));
}

function stockLine(rows: Array<{ locationId: string; available: number }>): string {
  return rows.map(r => `${warehouseName(r.locationId)} ${r.available}`).join(' · ');
}

const SHOPPER = {
  customer: { email: 'alex.rivera@example.com', firstName: 'Alex', lastName: 'Rivera' },
  shippingAddress: {
    address1: '214 Bergen St', city: 'Brooklyn', stateOrProvince: 'NY',
    zipCodeOrPostalCode: '11217', country: 'US',
  },
};

// ── Story 1: the size swap ───────────────────────────────────────────────────

const sizeSwap: Story = {
  id: 'size-swap',
  title: 'Oops, she wears an 8',
  question: 'Can my agent change an order after I bought it?',
  summary:
    'A shopper buys boots through an AI agent in one conversation. That night they learn it is the wrong size. ' +
    'Today the agent hits a wall the moment the order leaves the storefront. With onX it can make the swap before the box is packed.',
  minutes: 3,
  icps: ['brands', 'platforms', 'oms', 'logistics', 'agents'],
  ucpPart: 'Find the boots, build the cart, take payment, confirm the order.',
  onxPart: 'Check whether it has been packed, find a size 8, change the order, keep the delivery date.',
  steps: [
    {
      id: 'ask',
      title: 'Ask',
      mode: 'shared',
      chat: [
        { who: 'shopper', text: 'Find waterproof hiking boots for my wife, size 9, under $350. We leave on a trip next weekend.' },
        { who: 'agent', text: ctx => `Juniper has the ${ctx.bootName ?? 'Waterproof Boot'}: full-grain leather, Gore-Tex lining, ${money(ctx.bootPrice ?? 299.95)}. Size 9 is in stock.` },
      ],
      caption:
        'The agent never opens a website. It reads the store’s UCP profile, searches the catalog and gets a price and an in-stock flag. ' +
        'This is what UCP is built for, and it works today.',
      active: ['agent', 'ucp'],
      calls: [
        {
          system: 'ucp', label: 'Agent reads the store’s UCP profile', method: 'GET',
          path: () => '/.well-known/ucp',
          summary: res => `Store publishes ${(res?.capabilities ?? []).length} capabilities: ${(res?.capabilities ?? []).map((c: Json) => c.type).join(', ')}.`,
        },
        {
          system: 'ucp', label: 'Agent searches the catalog', method: 'GET',
          path: () => '/api/ucp/catalog?query=waterproof%20boot&limit=3',
          capture: (res, ctx) => {
            const boot = (res?.items ?? []).find((i: Json) => i.name === 'Waterproof Boot') ?? res?.items?.[0];
            if (boot) { ctx.bootName = boot.name; ctx.bootPrice = boot.price; }
          },
          summary: res => `${res?.total ?? 0} match. Each size comes back as available: true or false, with no location or ship date.`,
        },
      ],
    },
    {
      id: 'buy',
      title: 'Buy',
      mode: 'shared',
      chat: [
        { who: 'shopper', text: 'Buy them. Ship to home.' },
        { who: 'agent', text: ctx => `Done. Order ${ctx.orderNumber ?? ''} is confirmed: ${money(ctx.orderTotal)} with tax, free shipping, arriving by ${ctx.eta ?? 'next week'}.` },
      ],
      caption:
        'Checkout and payment run through UCP and the payment provider. Once payment clears, the order is confirmed and UCP’s main job is done. ' +
        'Google’s UCP guide is explicit: the merchant stays the merchant of record and owns what happens next.',
      active: ['agent', 'ucp', 'payment'],
      calls: [
        {
          system: 'ucp', label: 'Agent submits the checkout', method: 'POST',
          path: () => '/api/ucp/checkout',
          body: () => ({ items: [{ sku: 'WPB-09', quantity: 1 }], ...SHOPPER }),
          capture: (res, ctx) => {
            ctx.orderId = res?.orderId;
            ctx.orderNumber = res?.orderNumber;
            ctx.orderTotal = res?.total;
            ctx.eta = res?.estimatedDelivery
              ? new Date(res.estimatedDelivery + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })
              : undefined;
          },
          summary: res => `Order ${res?.orderNumber} created for ${money(res?.total)}, status "${res?.status}".`,
        },
      ],
    },
    {
      id: 'handoff',
      title: 'Hand-off',
      mode: 'shared',
      chat: [
        { who: 'note', text: 'Behind the scenes, a few seconds later' },
      ],
      caption:
        'The order leaves the storefront and lands in the back office: an order management system, three warehouses and the carriers. ' +
        'Every merchant’s mix is different. The dashed line on the map is where most agent conversations stop today.',
      active: ['ucp', 'oms', 'wms'],
      calls: [
        {
          system: 'oms', label: 'Order lands in order management', method: 'GET',
          path: ctx => `/api/onx/orders/${ctx.orderId}`,
          summary: res => `${res?.name}: ${res?.lineItems?.[0]?.name}, status "${res?.status}", payment "${res?.paymentStatus}".`,
        },
      ],
    },
    {
      id: 'twist',
      title: 'The twist',
      mode: 'shared',
      chat: [
        { who: 'note', text: 'That evening' },
        { who: 'shopper', text: 'Wait, she wears an 8, not a 9. Can you change it?' },
      ],
      caption:
        'Every merchant gets this every day: wrong size, new address, add one more. ' +
        'The answer depends on things only the back office knows: has it been packed, is an 8 on the shelf, can the order still change?',
      active: ['agent'],
    },
    {
      id: 'today',
      title: 'Today',
      mode: 'today',
      chat: [
        { who: 'agent', text: ctx => `I can see order ${ctx.orderNumber ?? ''} was placed, but I can’t change it from here. You’ll need to contact Juniper support. Want me to draft an email?` },
        { who: 'shopper', text: 'Ugh. Fine.' },
      ],
      caption:
        'The storefront is no longer the source of truth. The order is sitting in the order system and may already be on a pick list. ' +
        'The agent hits a wall, and a person has to take over.',
      active: ['agent', 'ucp', 'support'],
      blocked: ['oms', 'wms'],
      outcomes: [
        { text: 'Support ticket opened', tone: 'bad' },
        { text: 'Size 9 ships before anyone reads it', tone: 'bad' },
        { text: 'Return label, restock, second shipment', tone: 'bad' },
        { text: 'Boots arrive after the trip', tone: 'bad' },
      ],
    },
    {
      id: 'with-onx',
      title: 'With onX',
      mode: 'onx',
      chat: [
        { who: 'agent', text: ctx => `Good news: it hasn’t been packed yet. I switched it to a size 8 from the ${ctx.size8From ?? 'Asheville warehouse'}. Same price, still arriving by ${ctx.eta ?? 'next week'}.` },
        { who: 'shopper', text: 'Perfect. Thank you.' },
      ],
      caption:
        'The store’s front door passes the request to its back office in one shared language. ' +
        'onX asks three systems three questions (packed yet? is an 8 available? can the order change?) and returns one answer. ' +
        'The shopper never sees warehouse data, and the merchant’s rules decide what an agent may change.',
      active: ['agent', 'ucp', 'onx', 'oms', 'wms'],
      calls: [
        {
          system: 'wms', label: 'Has it been packed or shipped?', method: 'GET',
          path: ctx => `/api/onx/fulfillments?orderId=${ctx.orderId}`,
          summary: res => (res?.total ?? 0) === 0 ? 'No fulfillment yet: the boots have not been packed.' : `${res.total} fulfillment(s) already exist.`,
        },
        {
          system: 'wms', label: 'Is a size 8 on the shelf, and where?', method: 'GET',
          path: () => '/api/onx/inventory?sku=WPB-08',
          capture: (res, ctx) => {
            const rows = availabilityByLocation(res);
            // Asheville is the closest warehouse to a Brooklyn shopper
            const near = rows.find(r => r.locationId === 'WH003' && r.available > 0);
            const best = near ?? [...rows].sort((a, b) => b.available - a.available)[0];
            if (best) ctx.size8From = warehouseName(best.locationId);
          },
          summary: res => `Size 8 available: ${stockLine(availabilityByLocation(res))}.`,
        },
        {
          system: 'oms', label: 'Swap the line on the order', method: 'POST',
          path: () => '/api/onx/orders/update',
          body: ctx => ({
            orderId: ctx.orderId,
            lineItems: [{ sku: 'WPB-08', quantity: 1 }],
            orderNote: 'Size swap 9 to 8 requested by the shopper’s agent before picking.',
          }),
          summary: res => `Order now holds "${res?.lineItems?.[0]?.name}", total ${money(res?.totalPrice)}.`,
        },
      ],
      outcomes: [
        { text: 'One shipment, right size', tone: 'good' },
        { text: 'No support ticket', tone: 'good' },
        { text: 'No return, no reship', tone: 'good' },
        { text: 'Arrives before the trip', tone: 'good' },
      ],
    },
  ],
};

// ── Story 2: "in stock" is not a delivery promise ───────────────────────────

const inStock: Story = {
  id: 'in-stock',
  title: 'It said in stock',
  question: 'Will it actually get here by Friday?',
  summary:
    'The storefront says a pack is in stock, so the agent promises Friday. The only units are on the other side of the country. ' +
    'With onX the agent checks where the stock is before it promises, and offers a choice that arrives on time.',
  minutes: 2,
  icps: ['brands', 'oms', 'logistics', 'agents', 'platforms'],
  ucpPart: 'Show the product and whether it is in stock.',
  onxPart: 'Show which warehouse has it, what can ship in time, and a real delivery date, before the shopper pays.',
  steps: [
    {
      id: 'ask',
      title: 'Ask',
      mode: 'shared',
      chat: [
        { who: 'shopper', text: 'I need the Summit Pack 45L in Slate Gray, delivered to Brooklyn by Friday.' },
        { who: 'agent', text: 'Juniper lists the Slate Gray Summit Pack as in stock.' },
      ],
      caption:
        'The storefront feed says "in stock: yes". That is all it knows. It adds up every warehouse together and has no idea which one is close to the shopper.',
      active: ['agent', 'ucp'],
      calls: [
        {
          system: 'ucp', label: 'Agent searches the catalog', method: 'GET',
          path: () => '/api/ucp/catalog?query=summit%20pack&limit=3',
          summary: res => {
            const item = (res?.items ?? []).find((i: Json) => i.name === 'Summit Pack 45L');
            const sg = item?.variants?.find((v: Json) => v.sku === 'SP45-SG');
            return `Slate Gray comes back as available: ${sg?.available}. No location, no ship date.`;
          },
        },
      ],
    },
    {
      id: 'today',
      title: 'Today',
      mode: 'today',
      chat: [
        { who: 'agent', text: 'It’s in stock. If you order now it should arrive by Friday. Shall I buy it?' },
        { who: 'shopper', text: 'Yes.' },
        { who: 'note', text: 'Friday comes. No pack.' },
      ],
      caption:
        'The only Slate Gray packs are in the Portland warehouse in Oregon. Ground shipping to Brooklyn takes until next Tuesday. ' +
        'The agent made a promise the back office could never keep.',
      active: ['agent', 'ucp', 'payment', 'support'],
      blocked: ['wms'],
      outcomes: [
        { text: 'Broken delivery promise', tone: 'bad' },
        { text: '"Where is my order?" ticket', tone: 'bad' },
        { text: 'Expedite cost or a cancellation', tone: 'bad' },
        { text: 'The agent learns not to trust this store', tone: 'bad' },
      ],
    },
    {
      id: 'with-onx',
      title: 'With onX',
      mode: 'onx',
      chat: [
        { who: 'agent', text: ctx => `Slate Gray only ships from Juniper’s Portland warehouse (${ctx.sgPortland ?? 'a few'} left), so it would arrive next Tuesday. Alpine Green is in stock in Asheville and arrives Thursday. Want the green one, or wait for gray?` },
        { who: 'shopper', text: 'Green is fine. Thursday works.' },
      ],
      caption:
        'Before promising anything, the agent asks the back office through onX: where is the stock, and what can ship in time? ' +
        'The shopper gets an honest choice before paying. UCP’s own guide already asks merchants to run real-time inventory checks; onX is how they reach every warehouse to do it.',
      active: ['agent', 'ucp', 'onx', 'wms', 'carrier'],
      calls: [
        {
          system: 'wms', label: 'Where is Slate Gray?', method: 'GET',
          path: () => '/api/onx/inventory?sku=SP45-SG',
          capture: (res, ctx) => {
            const portland = availabilityByLocation(res).find(r => r.locationId === 'WH001');
            ctx.sgPortland = portland?.available;
          },
          summary: res => `Slate Gray available: ${stockLine(availabilityByLocation(res))}.`,
        },
        {
          system: 'wms', label: 'Is there another color near Brooklyn?', method: 'GET',
          path: () => '/api/onx/inventory?sku=SP45-AG',
          summary: res => `Alpine Green available: ${stockLine(availabilityByLocation(res))}.`,
        },
      ],
      outcomes: [
        { text: 'A promise the warehouse can keep', tone: 'good' },
        { text: 'Sale saved with an alternative', tone: 'good' },
        { text: 'No "where is my order?" ticket', tone: 'good' },
      ],
    },
  ],
};

// ── Story 3: where is my order? ─────────────────────────────────────────────

const wismo: Story = {
  id: 'where-is-it',
  title: 'Where is my order?',
  question: 'Can my agent tell me where my order really is?',
  summary:
    'A week after buying, a customer asks their agent for an update. The storefront only knows what it was last told. ' +
    'With onX the agent gets one answer pieced together from the order system, the warehouse and the carrier.',
  minutes: 2,
  icps: ['brands', 'logistics', 'oms', 'agents'],
  ucpPart: 'Record that the order was placed.',
  onxPart: 'Combine order status, the warehouse that shipped it and the carrier’s tracking into one answer.',
  steps: [
    {
      id: 'ask',
      title: 'Ask',
      mode: 'shared',
      chat: [
        { who: 'shopper', text: 'Where is my Juniper order JNP-2026-001? It’s been a while.' },
      ],
      caption:
        '"Where is my order?" is the most common customer-service question in commerce, and now customers ask their agents first.',
      active: ['agent'],
    },
    {
      id: 'today',
      title: 'Today',
      mode: 'today',
      chat: [
        { who: 'agent', text: 'Juniper’s site shows the order was placed. I don’t have tracking details. You could check your email or contact support.' },
      ],
      caption:
        'The storefront knows the order exists. The truth is spread across three systems it cannot see: the order system, the warehouse that packed it and the carrier.',
      active: ['agent', 'ucp', 'support'],
      blocked: ['oms', 'wms', 'carrier'],
      outcomes: [
        { text: 'Customer digs through email', tone: 'bad' },
        { text: 'Support ticket to answer a status question', tone: 'bad' },
      ],
    },
    {
      id: 'with-onx',
      title: 'With onX',
      mode: 'onx',
      chat: [
        {
          who: 'agent',
          text: ctx =>
            `It shipped from Juniper’s ${ctx.shipFrom ?? 'Portland warehouse'} via ${ctx.carrier ?? 'UPS'}` +
            (ctx.tracking ? `, tracking ${ctx.tracking}` : '') +
            `. Order status: ${ctx.orderStatus ?? 'shipped'}.` +
            (ctx.expected ? ` Expected delivery was ${ctx.expected}.` : ''),
        },
      ],
      caption:
        'One question, one answer, built from three systems. Each fact comes from the system that owns it, and the agent never needs to know which vendors the merchant uses.',
      active: ['agent', 'ucp', 'onx', 'oms', 'wms', 'carrier'],
      calls: [
        {
          system: 'oms', label: 'Order system: status of record', method: 'GET',
          path: () => '/api/onx/orders/order_JNP_001',
          capture: (res, ctx) => { ctx.orderStatus = res?.status; },
          summary: res => `${res?.name}: status "${res?.status}", ${res?.lineItems?.length ?? 0} line(s).`,
        },
        {
          system: 'carrier', label: 'Warehouse and carrier: what shipped, from where', method: 'GET',
          path: () => '/api/onx/fulfillments?orderId=order_JNP_001',
          capture: (res, ctx) => {
            const f = res?.items?.[0];
            if (!f) return;
            ctx.shipFrom = f.locationId ? warehouseName(f.locationId) : undefined;
            ctx.carrier = f.shippingCarrier;
            ctx.tracking = f.trackingNumbers?.[0];
            ctx.expected = f.expectedDeliveryDate
              ? new Date(f.expectedDeliveryDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
              : undefined;
          },
          summary: res => {
            const f = res?.items?.[0];
            return f ? `Shipped from ${warehouseName(f.locationId)} via ${f.shippingCarrier}, tracking ${f.trackingNumbers?.[0]}.` : 'No fulfillments found.';
          },
        },
      ],
      outcomes: [
        { text: 'Answered in seconds', tone: 'good' },
        { text: 'No ticket', tone: 'good' },
        { text: 'Same answer in every channel', tone: 'good' },
      ],
    },
  ],
};

export const STORIES: Story[] = [sizeSwap, inStock, wismo];

export function getStory(id: string): Story | undefined {
  return STORIES.find(s => s.id === id);
}

// Use cases that are written up but not yet playable.
export interface PlannedCase {
  title: string;
  question: string;
  summary: string;
  icps: IcpId[];
}

export const PLANNED: PlannedCase[] = [
  {
    title: 'The warehouse goes down',
    question: 'A fire or a staffing gap stops one warehouse before today’s cutoff. Can open orders move?',
    summary: 'onX lets the order system see which orders are stuck, which warehouse can take them and what the new promise is, then tells every agent that asks.',
    icps: ['brands', 'logistics', 'oms'],
  },
  {
    title: 'Return or exchange by chat',
    question: 'Is this still returnable, and can I swap it instead of refunding?',
    summary: 'The return policy, order date, item condition rules and restock fee live in different systems. onX gives the agent one policy-aware answer and starts the return.',
    icps: ['brands', 'logistics', 'agents'],
  },
  {
    title: 'Two boxes, one order',
    question: 'Half my order arrived. Where is the rest?',
    summary: 'Split shipments from two warehouses with two carriers. onX ties both packages back to one order so the agent can explain it.',
    icps: ['brands', 'logistics', 'oms'],
  },
  {
    title: 'The B2B reorder',
    question: 'Reorder last month’s pallets and tell me when they land.',
    summary: 'A buyer’s procurement agent places a repeat order and checks what can ship from which distribution center, the way EDI and punchout do today, without a portal.',
    icps: ['b2b', 'oms', 'logistics', 'integrators'],
  },
  {
    title: 'Made to order',
    question: 'My custom order takes two weeks. Where is it in production?',
    summary: 'The storefront says "processing" for 14 days. The order system knows the real stage. onX passes it on.',
    icps: ['brands', 'oms'],
  },
];

// Who onX is for, in their own terms.
export interface Icp {
  id: IcpId;
  name: string;
  examples: string;
  pain: string;
  gain: string;
}

export const ICPS: Icp[] = [
  {
    id: 'brands',
    name: 'Brands and retailers',
    examples: 'Ecommerce, operations and customer-service leaders',
    pain: 'Customers now buy through agents. After checkout, the agent can’t reach your order or warehouse data, so every question turns into a ticket.',
    gain: 'Agents can answer and act after the sale, inside rules you set, without a custom integration for every new channel.',
  },
  {
    id: 'platforms',
    name: 'Commerce platforms and marketplaces',
    examples: 'Storefront platforms, marketplaces, retail media',
    pain: 'Agents ask your storefront questions only the back office can answer: status, changes, returns.',
    gain: 'One standard way to pass those questions to whatever back office each merchant runs.',
  },
  {
    id: 'oms',
    name: 'Order, warehouse and inventory software',
    examples: 'OMS, WMS, ERP and inventory vendors',
    pain: 'Every new customer and channel means another one-off integration.',
    gain: 'Implement onX once and be reachable by every channel and agent that speaks it.',
  },
  {
    id: 'logistics',
    name: '3PLs and carriers',
    examples: 'Fulfillment networks, 3PLs, parcel carriers',
    pain: 'Merchants onboard slowly, and "where is it?" questions arrive by email and phone.',
    gain: 'Connect merchants in days, and let their agents get status straight from you.',
  },
  {
    id: 'b2b',
    name: 'B2B sellers and distributors',
    examples: 'Manufacturers, wholesalers, distributors',
    pain: 'Buyers want to reorder through procurement agents, not log in to a portal.',
    gain: 'The same order and inventory language works for reorders, pallets and EDI-style flows.',
  },
  {
    id: 'integrators',
    name: 'Systems integrators',
    examples: 'Agencies and consultancies',
    pain: 'Every back-office project rebuilds the same plumbing.',
    gain: 'A repeatable, standard practice instead of bespoke connectors.',
  },
  {
    id: 'agents',
    name: 'AI agent and protocol builders',
    examples: 'Assistants, shopping agents, UCP and checkout protocols',
    pain: 'Checkout works, but post-purchase answers are trapped in systems you can’t see.',
    gain: 'A standard path from the merchant’s front door to the systems that know the answer.',
  },
];
