import { NextRequest, NextResponse } from 'next/server';
import { createSalesOrder } from '@/lib/onx-client';
import { getLocation } from '@/lib/data/locations';
import { getChannel } from '@/lib/omni/channels';
import { quoteFulfillment, QuoteError } from '@/lib/omni/quote';
import type { FulfillmentMethod, FulfillmentOption } from '@/lib/omni/promise';

const METHODS: FulfillmentMethod[] = ['ship', 'pickup', 'same_day'];

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const method: FulfillmentMethod | undefined = METHODS.includes(body.fulfillment?.method) ? body.fulfillment.method : undefined;

    // Validate required fields (a pickup order needs no shipping address)
    if (!body.items?.length || !body.customer?.email || (!body.shippingAddress && method !== 'pickup')) {
      return NextResponse.json(
        { error: 'Missing required fields: items, customer.email, shippingAddress (or fulfillment.method "pickup")' },
        { status: 400 }
      );
    }

    const channel = getChannel(body.channel);
    const items = body.items.map((item: { sku: string; quantity: number }) => ({ sku: item.sku, quantity: item.quantity }));

    // Re-check the promise on the server: never trust a quote the client hands back.
    let option: FulfillmentOption | undefined;
    if (method) {
      const dest = body.fulfillment?.destination ?? { zip: body.shippingAddress?.zipCodeOrPostalCode };
      const quote = await quoteFulfillment({ items, destination: dest, channel: channel.id });
      option = quote.options.find(o => o.method === method);
      if (!option?.available) {
        return NextResponse.json(
          { error: 'Fulfillment option not available', method, reason: option?.reason ?? 'Unavailable' },
          { status: 409 }
        );
      }
    }

    const store = option?.method === 'pickup' && option.locationId ? getLocation(option.locationId) : undefined;
    const shippingAddress = store
      ? {
          address1: store.address1, city: store.city, stateOrProvince: store.stateOrProvince,
          zipCodeOrPostalCode: store.zipCodeOrPostalCode, country: 'US',
        }
      : body.shippingAddress;

    // Translate UCP request → onX create-sales-order
    const order = await createSalesOrder({
      customer: {
        email: body.customer.email,
        firstName: body.customer.firstName ?? '',
        lastName: body.customer.lastName ?? '',
        phone: body.customer.phone,
      },
      lineItems: items,
      shippingAddress,
      currency: body.currency ?? 'USD',
      orderNote: body.orderNote,
      orderSource: channel.id,
      ...(option && {
        shippingClass: option.shippingClass,
        shippingPrice: option.fee,
        customFields: [
          { name: 'channel', value: channel.name },
          { name: 'front_door', value: channel.frontDoor },
          { name: 'fulfillment_method', value: option.method },
          { name: 'fulfillment_location', value: option.locationId ?? '' },
          ...(option.transferFromId ? [{ name: 'transfer_from', value: option.transferFromId }] : []),
          { name: 'promise', value: option.promise ?? '' },
        ],
      }),
    });

    // Translate onX order → UCP checkout response
    const estimatedDelivery = (option?.promiseDate ?? new Date(Date.now() + 7 * 86400000).toISOString()).split('T')[0];

    return NextResponse.json({
      orderId: order.id,
      orderNumber: order.name ?? order.id,
      status: order.status,
      channel: { id: channel.id, name: channel.name, frontDoor: channel.frontDoor },
      total: order.totalPrice,
      subtotal: order.subTotalPrice,
      tax: order.orderTax,
      deliveryFee: order.shippingPrice,
      currency: order.currency ?? 'USD',
      estimatedDelivery,
      ...(option && { fulfillment: option }),
      lineItems: order.lineItems.map(li => ({
        sku: li.sku,
        name: li.name,
        quantity: li.quantity,
        unitPrice: li.unitPrice,
        totalPrice: li.totalPrice,
      })),
      shippingAddress: order.shippingAddress,
    }, { status: 201 });
  } catch (err) {
    if (err instanceof QuoteError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    return NextResponse.json({ error: 'Checkout failed', details: String(err) }, { status: 500 });
  }
}
