import type { LineItem } from '@/types/onx';
import { getVariantBySku } from './products';

export interface PricedLines {
  lineItems: LineItem[];
  subTotalPrice: number;
  orderTax: number;
  shippingPrice: number;
  totalPrice: number;
}

/**
 * Rebuild an order's lines and totals after an onX update-order call that
 * changes line items (for example a size swap before the order is picked).
 * Uses the same pricing rules as order creation: 8.75% tax, free shipping
 * at $150 and above, $9.99 otherwise.
 */
export function repriceLines(
  orderId: string,
  lines: Array<{ id?: string; sku: string; quantity: number }>,
  existing: LineItem[] = [],
): PricedLines {
  const lineItems: LineItem[] = lines.map((line, idx) => {
    const variant = getVariantBySku(line.sku);
    const previous = existing.find(e => (line.id && e.id === line.id) || e.sku === line.sku);
    const unitPrice = variant?.price ?? previous?.unitPrice ?? 0;
    return {
      id: line.id ?? previous?.id ?? `li_${orderId}_${idx + 1}`,
      sku: line.sku,
      name: variant?.title ?? previous?.name ?? line.sku,
      quantity: line.quantity,
      unitPrice,
      totalPrice: Math.round(unitPrice * line.quantity * 100) / 100,
    };
  });

  const subTotalPrice = Math.round(lineItems.reduce((s, li) => s + (li.totalPrice ?? 0), 0) * 100) / 100;
  const orderTax = Math.round(subTotalPrice * 0.0875 * 100) / 100;
  const shippingPrice = subTotalPrice >= 150 ? 0 : 9.99;
  const totalPrice = Math.round((subTotalPrice + orderTax + shippingPrice) * 100) / 100;

  return { lineItems, subTotalPrice, orderTax, shippingPrice, totalPrice };
}
