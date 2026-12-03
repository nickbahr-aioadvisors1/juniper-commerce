# The Story: what happens after an AI agent hits buy

`/story` turns Juniper from an engineer's reference app into a demo that a business leader can follow in three minutes, while still showing engineers the real calls.

## Why

Juniper already showed every onX operation, but you had to think like an engineer to follow it. People who demo it need one simple story they can tell:

- **UCP** standardizes how an agent shops: discovery, cart, checkout, payment. Google's UCP guide leaves the merchant as merchant of record, responsible for everything after the order is confirmed.
- **onX** standardizes that second half: how order management, warehouses, 3PLs and carriers answer questions and take instructions from any channel or agent.
- The gap shows up the moment a shopper's agent asks something only the back office knows: "change the size", "will it arrive Friday?", "where is it?"

onX is not tied to one platform or one agent. The same back office serves AI assistants, marketplaces, storefront platforms and B2B channels.

## Who it's for

1. **Business leaders** who sign off on adopting onX. They follow the story, the chat and the plain-language caption, and never need the engineer view.
2. **Engineers and technical evaluators.** They open the engineer view and see the live UCP and onX requests and responses for every step.
3. **Anyone demoing onX.** They use deep links in meetings, videos and posts.

The "Who it's for" section on `/story` covers seven ICPs: brands and retailers, commerce platforms and marketplaces, OMS/WMS/inventory vendors, 3PLs and carriers, B2B sellers, systems integrators, and agent or protocol builders.

## How a story works

Each story is a familiar moment told twice:

| Step type | Tag | What it shows |
|---|---|---|
| `shared` | Works today | Discovery and checkout through UCP |
| `today` | Today, without onX | The agent can only reach the storefront, so it hits a wall and a person takes over |
| `onx` | With onX | The merchant's front door reaches the back office through onX and answers or acts |

Every step has:

- a shopper chat
- a "behind the counter" system map (public systems above the merchant firewall, private systems below)
- a one-paragraph caption
- outcome chips

Steps can include **live calls**. The player runs them in order against this Juniper instance (`/.well-known/ucp`, `/api/ucp/*`, `/api/onx/*`), passes values forward (order id, stock by warehouse) and shows each request and response in the engineer view.

### Stories

| Route | Story | onX operations used |
|---|---|---|
| `/story/size-swap` | Oops, she wears an 8: an order edit after checkout, before picking | get-fulfillments, get-inventory, update-order |
| `/story/in-stock` | It said in stock: an honest delivery promise from stock by warehouse | get-inventory |
| `/story/where-is-it` | Where is my order? One answer built from the order system, warehouse and carrier | get-order, get-fulfillments |

Written up but not yet playable (shown as "Next stories to build"):

- warehouse outage rerouting
- policy-aware returns and exchanges
- split shipments
- a B2B reorder through a procurement agent
- made-to-order status

### Deep links

`/story/<id>?step=N` opens step N (counting from 1). Add `&engineer=1` to open the engineer view. Use these as the "try it yourself" link under a demo video.

### Adding a story

Add a `Story` to `src/lib/story/stories.ts`. Steps are plain data: chat bubbles, caption, active and blocked systems, outcomes, and optional `calls` with `path`, `body`, `capture` and `summary`. Text can be a function of the shared context, so it can quote live results.

## Supporting changes

- **onX update-order accepts `lineItems`** to replace an order's lines, with totals recalculated (`src/lib/data/pricing.ts`). This works in memory, SQLite and Postgres modes, and the size swap needs it.
- **Demo-mode data is now shared across API routes** (`globalThis` store in `providers/memory.ts`). Before this, an order created through `/api/ucp/checkout` was invisible to `/api/onx/orders/*`, because Next.js bundles each route separately.
- **Seed inventory:** Summit Pack 45L Slate Gray has sellable stock only in Portland (WH001), far from the Brooklyn shopper,, for the "in stock" story.
- **Homepage and nav** now point to `/story` first. The storefront, playground, docs and conformance pages are unchanged.

## Sources

Public sources only:

- Google's UCP developer guide (developers.google.com/merchant/ucp): order lifecycle and merchant-of-record responsibilities
- ordernetworkexchange.io and commerceopsfoundation.org: positioning and audiences
- The Foundation's working-group discussion on demoing the UCP and onX hand-off

Juniper, its products, orders and warehouses are fictional.
