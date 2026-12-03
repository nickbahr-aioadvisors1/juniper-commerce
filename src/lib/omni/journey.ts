// What happens after checkout, step by step, until the item is on a doorstep
// or in the shopper's hands at a store counter. Each step is a real onX call
// (update-order or fulfill-order) against this Juniper instance, followed by
// the channel reading the order status back through UCP.

import type { Channel } from './channels';
import type { FulfillmentOption } from './promise';

export interface JourneyCtx {
  orderId: string;
  orderNumber: string;
  option: FulfillmentOption;
  channel: Channel;
  shopper: { firstName: string; address1: string; city: string };
  itemName: string;
}

export type Actor = 'oms' | 'warehouse' | 'store' | 'carrier' | 'courier' | 'shopper';

export interface StageCall {
  label: string;
  operation: string;
  method: 'POST';
  path: string;
  body: Record<string, unknown>;
}

export interface Stage {
  id: string;
  label: string;
  actor: Actor;
  /** What happens in the physical world. */
  physical: string;
  /** What the shopper sees back in the channel they bought from. */
  update: string;
  call: StageCall;
  final?: boolean;
}

export const ACTOR_LABEL: Record<Actor, string> = {
  oms: 'Order management',
  warehouse: 'Warehouse',
  store: 'Store',
  carrier: 'Carrier',
  courier: 'Courier',
  shopper: 'Shopper',
};

function code(orderNumber: string, len = 4): string {
  let h = 0;
  for (const c of orderNumber) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return String(h).padStart(len, '0').slice(-len);
}

/** Where the shopper sees updates, by channel. */
export function updateSurface(channel: Channel): string {
  switch (channel.kind) {
    case 'ai': return `In ${channel.surface}`;
    case 'marketplace': return `${channel.surface} order page`;
    case 'delivery': return `${channel.surface} app`;
    case 'store': return 'Text from Juniper';
    default: return 'Email from juniper.com';
  }
}

function updateOrder(c: JourneyCtx, label: string, status: string, fields: Array<{ name: string; value: string }> = []): StageCall {
  return {
    label, operation: 'update-order', method: 'POST', path: '/api/onx/orders/update',
    body: { orderId: c.orderId, status, ...(fields.length && { customFields: fields }) },
  };
}

function fulfill(c: JourneyCtx, label: string, body: Record<string, unknown>): StageCall {
  return {
    label, operation: 'fulfill-order', method: 'POST', path: '/api/onx/fulfillments',
    body: { orderId: c.orderId, ...body },
  };
}

export function journeyFor(c: JourneyCtx): Stage[] {
  const o = c.option;
  const node = o.locationName ?? 'the warehouse';
  // "the Denver warehouse" but "Juniper Brooklyn"
  const the = (name?: string) => (name ?? '').startsWith('Juniper ') ? name ?? '' : `the ${name ?? ''}`;
  const theNode = the(node);
  const theFrom = the(o.transferFromName);
  const first = c.shopper.firstName;
  const routed: Stage = {
    id: 'routed', label: 'Order routed', actor: 'oms',
    physical: o.transferFromName
      ? `Order management checked all six locations. ${node} is closest to ${first} but sold out, so ${theFrom} will send it there.`
      : `Order management checked all six locations and gave the order to ${theNode}, the closest one with ${c.itemName} on the shelf.`,
    update: `Order ${c.orderNumber} confirmed. ${o.promise}.`,
    call: updateOrder(c, 'Assign the order to a location', 'processing', [
      { name: 'routed_to', value: o.locationId ?? '' },
    ]),
  };

  if (o.method === 'ship') {
    const tracking = `1Z${code(c.orderNumber, 6)}AA${code(c.orderNumber + 'x', 8)}`;
    return [
      routed,
      {
        id: 'packed', label: 'Picked, packed, shipped', actor: 'warehouse',
        physical: `A picker at ${theNode} pulls the ${c.itemName}, packs the box and hands it to UPS.`,
        update: `Shipped from ${node.replace(' warehouse', '')} with UPS, tracking ${tracking}. ${o.promise}.`,
        call: fulfill(c, 'Record the shipment', {
          carrier: 'UPS', shippingClass: 'Ground', trackingNumbers: [tracking],
          locationId: o.locationId, status: 'shipped', expectedDeliveryDate: o.promiseDate,
        }),
      },
      {
        id: 'out', label: 'Out for delivery', actor: 'carrier',
        physical: `The box is on a UPS truck in ${c.shopper.city}.`,
        update: 'Out for delivery today.',
        call: updateOrder(c, 'Carrier scan: out for delivery', 'out_for_delivery'),
      },
      {
        id: 'delivered', label: 'On the doorstep', actor: 'shopper', final: true,
        physical: `Left at the front door of ${c.shopper.address1}.`,
        update: 'Delivered to your door.',
        call: updateOrder(c, 'Carrier scan: delivered', 'delivered', [{ name: 'delivered_to', value: 'front door' }]),
      },
    ];
  }

  if (o.method === 'pickup') {
    const pickupCode = code(c.orderNumber);
    const stages: Stage[] = [routed];
    if (o.transferFromName) {
      stages.push({
        id: 'transfer', label: 'Sent to the store', actor: 'warehouse',
        physical: `${theFrom.replace(/^the /, 'The ')} packs it onto the next truck to ${node}.`,
        update: `On its way to ${node}. We'll tell you when it's ready.`,
        call: fulfill(c, 'Record the store transfer', {
          carrier: 'Store transfer', shippingClass: 'Transfer', trackingNumbers: [`TR-${pickupCode}`],
          locationId: o.transferFromId, status: 'in_transit', expectedDeliveryDate: o.promiseDate,
        }),
      });
    }
    stages.push(
      {
        id: 'ready', label: 'On the pickup shelf', actor: 'store',
        physical: o.transferFromName
          ? `It arrives at ${node}. An associate checks it in and puts it on the pickup shelf.`
          : `An associate at ${node} takes the ${c.itemName} off the sales floor and puts it on the pickup shelf.`,
        update: `Ready for pickup at ${node}. Show code ${pickupCode} at the counter.`,
        call: fulfill(c, 'Mark ready for pickup', {
          carrier: 'Store pickup', shippingClass: 'Pickup', trackingNumbers: [`PICKUP-${pickupCode}`],
          locationId: o.locationId, status: 'ready_for_pickup', expectedDeliveryDate: o.promiseDate,
        }),
      },
      {
        id: 'collected', label: 'In their hands', actor: 'shopper', final: true,
        physical: `${first} shows code ${pickupCode} at the counter and walks out with it.`,
        update: 'Picked up. Enjoy!',
        call: updateOrder(c, 'Counter scan: picked up', 'picked_up', [{ name: 'picked_up_at', value: o.locationId ?? '' }]),
      },
    );
    return stages;
  }

  // Same-day courier
  const dash = `DD-${code(c.orderNumber, 6)}`;
  return [
    routed,
    {
      id: 'bagged', label: 'Bagged at the store', actor: 'store',
      physical: `An associate at ${node} pulls the ${c.itemName} from the shelf and bags it for the courier.`,
      update: `Being packed at ${node}.`,
      call: updateOrder(c, 'Store picks the order', 'ready_for_courier'),
    },
    {
      id: 'courier', label: 'Courier picked it up', actor: 'courier',
      physical: `A DoorDash Dasher collects the bag at ${node}.`,
      update: `Your Dasher is on the way. ${o.promise}.`,
      call: fulfill(c, 'Hand off to the courier', {
        carrier: 'DoorDash Drive', shippingClass: 'Same day', trackingNumbers: [dash],
        locationId: o.locationId, status: 'out_for_delivery', expectedDeliveryDate: o.promiseDate,
      }),
    },
    {
      id: 'delivered', label: 'On the doorstep', actor: 'shopper', final: true,
      physical: `Handed to ${first} at ${c.shopper.address1}, the same day.`,
      update: 'Delivered. Have a great trip!',
      call: updateOrder(c, 'Courier: delivered', 'delivered', [{ name: 'delivered_to', value: 'in person' }]),
    },
  ];
}
