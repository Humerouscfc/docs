import type { MetadataRoute } from 'next';
import { db } from '@/lib/db';
import { appUrl } from '@/lib/settings';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, collections, content] = await Promise.all([
    db.product.findMany({ where: { status: 'ACTIVE' }, select: { handle: true, updatedAt: true } }),
    db.collection.findMany({ where: { published: true }, select: { handle: true } }),
    db.content.findMany({ where: { published: true, publishedAt: { lte: new Date() } }, select: { kind: true, handle: true } }),
  ]);
  return [
    ...['', '/products', '/collections', '/blog', '/contact'].map((path) => ({ url: appUrl() + path })),
    ...products.map((p) => ({ url: `${appUrl()}/products/${p.handle}`, lastModified: p.updatedAt })),
    ...collections.map((c) => ({ url: `${appUrl()}/collections/${c.handle}` })),
    ...content.map((c) => ({ url: `${appUrl()}/${c.kind === 'POST' ? 'blog' : 'pages'}/${c.handle}` })),
  ];
}
