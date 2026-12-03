# Order from anywhere: the omnichannel demo

`/omnichannel` is the live demo. The `/story` pages are the plan behind it: they explain the gap. This page shows the gap closed, with real calls.

## The point in one line

A shopper can buy in ChatGPT, Gemini, Perplexity, Amazon, Walmart, Target, DoorDash, juniper.com or a Juniper store. Every channel has its own front door, but the order lands in one back office through onX. It is then filled from the right warehouse or store and ends up on a doorstep or at a pickup counter, with every update sent back to the channel it came from.

- **UCP and the other front doors** handle buying: discovery, cart, checkout, payment.
- **onX** handles everything those front doors can't reach: stock at every location, the delivery promise, routing, fulfillment, and status after the sale.

## What you can do on the page

1. **Pick a channel.**
   - AI assistants: ChatGPT, Gemini, Perplexity
   - Marketplaces: Amazon, Walmart, Target
   - Delivery app: DoorDash
   - Juniper's own: juniper.com and in-store

   Each channel only offers the methods it really supports. Marketplaces ship, DoorDash does same-day or pickup, and a store can save the sale by shipping to the shopper's home.
2. **Pick a shopper and a product.** There are four shoppers in four cities and four products, so the answers differ.
3. **Ask Juniper.** The channel calls UCP fulfillment options. Juniper checks stock at all six locations through onX and returns three options, each with a location, fee and promise:
   - ship to home
   - pick up in store, sent from a warehouse if the store is out
   - same-day courier
4. **Buy.** UCP checkout re-checks the promise on the server, then creates the onX order. The order is tagged with the channel, the method, the location and the promise.
5. **Play it to the door.** Each step is one onX write: `update-order` or `fulfill-order`. After each step the channel reads the status back through UCP, and the update appears in the channel's own place: a chat message, a marketplace order page, the DoorDash app, an email or a text.
6. **Talk to the AI** (AI assistants and juniper.com only). The playground model acts as the shopper's assistant in that channel. It finds the product, quotes the options, asks before buying, and places the order. The journey panel then takes over.

The engineer view lists every UCP and onX request and response.

## Network and demo data

| Location | Type | Can do |
|---|---|---|
| WH001 Portland, WH002 Denver, WH003 Asheville | Warehouses | Ship |
| ST-BKN Juniper Brooklyn, ST-CHI Juniper Chicago, ST-SF Juniper San Francisco | Stores | Ship, pickup, same-day courier |

The hero SKUs have store stock set by hand so each scenario tells a different story:

| SKU | Store stock |
|---|---|
| Waterproof Boot size 8 (WPB-08) | Brooklyn 2, Chicago 0, SF 1 |
| Ridgeline Jacket M (RJ-M) | Brooklyn 0 (pickup arrives by store transfer), Chicago 4, SF 2 |
| Headlamp 350 black (HL350-BK) | In every store |
| Summit Pack Slate Gray (SP45-SG) | No store stock; only the Portland warehouse has it |

All other SKUs carry 0 to 3 units per store.

Shoppers:

- **Alex**, Brooklyn: near a store
- **Sam**, Chicago: near a store
- **Priya**, Oakland: across the bay from SF
- **Jordan**, Austin: no store nearby, so the order ships from Denver

## Promise rules

These live in `src/lib/omni/promise.ts` and stand in for what an OMS does.

- **Ship:** from the closest warehouse with everything in stock, or a store if no warehouse has it. UPS Ground. Transit time is set by distance. Free over $150, otherwise $9.99.
- **Pickup:** at the nearest store within 40 miles. If that store has it, it's ready today. If not, it's sent from the closest warehouse that has it.
- **Same-day:** from a store within 15 miles that has it on the shelf. DoorDash Drive, $7.99, delivered today by 7 PM.
- **Demo clock:** every promise is made as if it is 11 AM, shopper's local time. Dates are returned as plain local dates.

## Code

| Piece | Where |
|---|---|
| Locations | `src/lib/data/locations.ts` |
| Store stock | `src/lib/data/inventory.ts` |
| Channels, shoppers, opening asks | `src/lib/omni/channels.ts` |
| Promise engine | `src/lib/omni/promise.ts`, `src/lib/omni/quote.ts` |
| Steps after checkout | `src/lib/omni/journey.ts` |
| UCP fulfillment options | `POST /api/ucp/fulfillment/options` |
| UCP checkout | `POST /api/ucp/checkout`. Now takes `channel` and `fulfillment.method`; pickup orders need no shipping address. |
| UCP order status | `GET /api/ucp/fulfillment`. Now returns channel, method, promise and the location each fulfillment came from. |
| onX create order / fulfill order | These accept `orderSource`, `shippingClass`, `shippingPrice` and `customFields`, plus `locationId`, `status` and `expectedDeliveryDate`. Memory, SQLite and Postgres all support them. |
| Playground tools | Adds `get_fulfillment_options` and `place_order`. The chat API takes `channel` and `shopper` to set the assistant's role. |
| UI | `src/app/omnichannel/page.tsx`, `src/components/omni/OmniDemo.tsx`, `src/components/omni/NodeMap.tsx` |

## Next

- A warehouse outage that reroutes open orders to another location
- Returns to any store, whatever channel the order came from
- Split shipments: part from a store today, the rest from a warehouse
- A B2B reorder through a procurement agent
- Channel-specific status webhooks instead of polling
