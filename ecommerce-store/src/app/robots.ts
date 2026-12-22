import type { MetadataRoute } from 'next';
import { appUrl } from '@/lib/settings';

export const dynamic = 'force-dynamic';

export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: '*', disallow: ['/admin', '/account', '/cart', '/checkout', '/orders/'] }, sitemap: `${appUrl()}/sitemap.xml` };
}
