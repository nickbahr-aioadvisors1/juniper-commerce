import type { Metadata } from 'next';
import { getVariantBySku, getProductById } from '@/lib/data/products';
import { HERO_SKUS } from '@/lib/omni/channels';
import { OmniDemo, type HeroProduct } from '@/components/omni/OmniDemo';

export const metadata: Metadata = {
  title: 'Order from anywhere | Juniper × onX',
  description:
    'Buy in ChatGPT, Gemini, Perplexity, Amazon, Walmart, Target, DoorDash, the brand site or a store. Watch one back office fill it from the right warehouse or store, to the doorstep or the pickup counter.',
};

const PRODUCT_NAMES: Record<string, string> = {
  'WPB-08': 'Waterproof Boot, size 8',
  'RJ-M': 'Ridgeline Jacket, M',
  'HL350-BK': 'Headlamp 350, black',
  'SP45-SG': 'Summit Pack 45L, Slate Gray',
};

export default function OmnichannelPage() {
  const products: HeroProduct[] = HERO_SKUS.flatMap(sku => {
    const v = getVariantBySku(sku);
    if (!v) return [];
    const p = getProductById(v.productId);
    return [{ sku, title: PRODUCT_NAMES[sku] ?? v.title ?? sku, price: v.price ?? 0, image: v.imageURLs?.[0] ?? p?.imageURLs?.[0] }];
  });

  return (
    <div>
      <section className="bg-[#1a1a2e] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
          <p className="text-teal-300 text-sm font-semibold tracking-wide uppercase mb-3">Live demo · omnichannel fulfillment</p>
          <h1 className="text-3xl sm:text-5xl font-bold leading-tight max-w-4xl">
            Order from anywhere. Filled from the right shelf. On the doorstep or at the counter.
          </h1>
          <p className="mt-4 text-lg text-white/80 max-w-3xl">
            AI assistants, marketplaces, delivery apps, the brand&apos;s site and its stores all take orders differently.
            UCP and the other front doors handle the buying. onX gives every one of them the same way to reach the
            back office: stock at every warehouse and store, an honest promise, and every update after the sale.
          </p>
          <div className="mt-6 grid sm:grid-cols-3 gap-3 max-w-4xl text-sm">
            {[
              ['Any front door', 'ChatGPT, Gemini, Perplexity, Amazon, Walmart, Target, DoorDash, juniper.com or a store.'],
              ['One back office', '3 warehouses and 3 stores, one onX view of stock and orders.'],
              ['Every last mile', 'Ship to home, pick up in store, or a same-day courier.'],
            ].map(([t, d]) => (
              <div key={t} className="rounded-xl bg-white/5 border border-white/10 p-3">
                <p className="font-semibold text-teal-300">{t}</p>
                <p className="text-white/75">{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <OmniDemo products={products} />
      </section>
    </div>
  );
}
