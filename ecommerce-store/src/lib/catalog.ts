import type { Prisma } from '@prisma/client';
import { collectionProductsWhere } from './cart';
import { db, type Db } from './db';
import { parseMoney } from './format';

export const PAGE_SIZE = 24;

export const cardInclude = {
  images: { orderBy: { position: 'asc' }, take: 2 },
  variants: { orderBy: { position: 'asc' } },
} satisfies Prisma.ProductInclude;
export type CardProduct = Prisma.ProductGetPayload<{ include: typeof cardInclude }> & { rating?: { average: number; count: number } };

export const inStockWhere: Prisma.VariantWhereInput = { OR: [{ trackInventory: false }, { allowBackorder: true }, { inventory: { gt: 0 } }] };

export const SORTS = {
  newest: 'Newest',
  'price-asc': 'Price, low to high',
  'price-desc': 'Price, high to low',
  title: 'Name, A to Z',
} as const;

const orderBy: Record<keyof typeof SORTS, Prisma.ProductOrderByWithRelationInput[]> = {
  newest: [{ createdAt: 'desc' }, { id: 'asc' }],
  'price-asc': [{ priceMin: 'asc' }, { id: 'asc' }],
  'price-desc': [{ priceMin: 'desc' }, { id: 'asc' }],
  title: [{ title: 'asc' }, { id: 'asc' }],
};

export type CatalogQuery = Partial<Record<'q' | 'type' | 'min' | 'max' | 'sale' | 'stock' | 'sort' | 'page', string>>;

export async function withRatings<T extends { id: string }>(products: T[]) {
  const ratings = await db.review.groupBy({
    by: ['productId'],
    where: { productId: { in: products.map((p) => p.id) }, status: 'APPROVED' },
    _avg: { rating: true },
    _count: true,
  });
  const byId = new Map(ratings.map((r) => [r.productId, { average: r._avg.rating ?? 0, count: r._count }]));
  return products.map((p) => ({ ...p, rating: byId.get(p.id) }));
}

export async function searchProducts(query: CatalogQuery, collection?: { id: string; autoTag: string | null }) {
  const base: Prisma.ProductWhereInput = { status: 'ACTIVE', AND: collection ? [collectionProductsWhere(collection)] : [] };
  const contains = (value: string) => ({ contains: value, mode: 'insensitive' as const });
  const terms = (query.q ?? '').trim().split(/\s+/).filter(Boolean).slice(0, 8);
  const min = parseMoney(query.min ?? '');
  const max = parseMoney(query.max ?? '');

  const where: Prisma.ProductWhereInput = {
    AND: [
      base,
      ...terms.map((term) => ({
        OR: [
          { title: contains(term) },
          { vendor: contains(term) },
          { productType: contains(term) },
          { description: contains(term) },
          { tags: { has: term.toLowerCase() } },
          { variants: { some: { sku: contains(term) } } },
        ],
      })),
      ...(query.type ? [{ productType: query.type }] : []),
      ...(query.sale ? [{ onSale: true }] : []),
      ...(query.stock ? [{ variants: { some: inStockWhere } }] : []),
      ...(min != null ? [{ priceMin: { gte: min } }] : []),
      ...(max != null ? [{ priceMin: { lte: max } }] : []),
    ],
  };
  const sort = query.sort && Object.hasOwn(orderBy, query.sort) ? (query.sort as keyof typeof SORTS) : 'newest';
  const page = Math.min(10_000, Math.max(1, Math.trunc(Number(query.page)) || 1));

  const [products, total, types] = await Promise.all([
    db.product.findMany({ where, include: cardInclude, orderBy: orderBy[sort], skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE }),
    db.product.count({ where }),
    db.product.groupBy({ by: ['productType'], where: { AND: [base, { productType: { not: '' } }] }, orderBy: { productType: 'asc' } }),
  ]);
  return { products: await withRatings(products), total, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)), sort, types: types.map((t) => t.productType) };
}

/** Call after any variant price change. */
export async function syncProductSummary(client: Db, productId: string) {
  const variants = await client.variant.findMany({ where: { productId }, select: { price: true, compareAtPrice: true } });
  await client.product.update({
    where: { id: productId },
    data: {
      priceMin: variants.length ? Math.min(...variants.map((v) => v.price)) : 0,
      onSale: variants.some((v) => v.compareAtPrice != null && v.compareAtPrice > v.price),
    },
  });
}
