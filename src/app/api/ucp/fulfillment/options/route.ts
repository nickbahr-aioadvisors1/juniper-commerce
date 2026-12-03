import { NextRequest, NextResponse } from 'next/server';
import { quoteFulfillment, QuoteError } from '@/lib/omni/quote';

// UCP fulfillment options: before checkout, the agent (or marketplace, or app)
// asks "how can this reach the shopper?" The merchant answers by checking every
// warehouse and store through onX: ship to home, pick up in store, same-day.
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const quote = await quoteFulfillment(body);
    return NextResponse.json(quote);
  } catch (err) {
    const status = err instanceof QuoteError ? 400 : 500;
    return NextResponse.json({ error: String(err instanceof Error ? err.message : err) }, { status });
  }
}
