import type { MetadataRoute } from 'next';

export const dynamic = 'force-dynamic';

// Set NOINDEX=true on a hosted demo to keep it out of search engines.
export default function robots(): MetadataRoute.Robots {
  if (process.env.NOINDEX === 'true') {
    return { rules: { userAgent: '*', disallow: '/' } };
  }
  return { rules: { userAgent: '*', allow: '/' } };
}
