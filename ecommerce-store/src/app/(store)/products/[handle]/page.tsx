import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { submitReview, toggleWishlist } from '@/actions/shop';
import { ActionForm, Submit } from '@/components/form';
import { ProductBuy } from '@/components/product-buy';
import { ProductGrid, Stars } from '@/components/ui';
import { getUser } from '@/lib/auth';
import { stockLimit } from '@/lib/cart';
import { cardInclude, withRatings } from '@/lib/catalog';
import { db } from '@/lib/db';
import { date } from '@/lib/format';
import { plainText, renderRich } from '@/lib/rich-text';
import { appUrl, getSettings } from '@/lib/settings';

type Props = { params: Promise<{ handle: string }> };

const load = cache(async (handle: string) => {
  const product = await db.product.findUnique({
    where: { handle },
    include: { images: { orderBy: { position: 'asc' } }, variants: { orderBy: { position: 'asc' } }, reviews: { where: { status: 'APPROVED' }, orderBy: { createdAt: 'desc' }, include: { user: { select: { name: true } } } } },
  });
  return product?.status === 'ACTIVE' && product.variants.length ? product : notFound();
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await load((await params).handle);
  const description = p.seoDescription || plainText(p.description);
  return {
    title: p.seoTitle || p.title,
    description,
    alternates: { canonical: `/products/${p.handle}` },
    openGraph: { title: p.seoTitle || p.title, description, images: p.images.slice(0, 1).map((i) => i.url) },
  };
}

export default async function ProductPage({ params }: Props) {
  const product = await load((await params).handle);
  const [{ currency, lowStockThreshold }, user] = await Promise.all([getSettings(), getUser()]);
  const [saved, related] = await Promise.all([
    user ? db.wishlistItem.count({ where: { userId: user.id, productId: product.id } }) : 0,
    db.product
      .findMany({
        where: { status: 'ACTIVE', id: { not: product.id }, OR: [{ tags: { hasSome: product.tags } }, ...(product.productType ? [{ productType: product.productType }] : [])] },
        include: cardInclude,
        orderBy: { createdAt: 'desc' },
        take: 4,
      })
      .then(withRatings),
  ]);
  const average = product.reviews.length ? product.reviews.reduce((sum, r) => sum + r.rating, 0) / product.reviews.length : 0;
  const url = `${appUrl()}/products/${product.handle}`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.title,
    description: plainText(product.description, 500),
    image: product.images.map((i) => new URL(i.url, appUrl()).href),
    ...(product.vendor ? { brand: { '@type': 'Brand', name: product.vendor } } : {}),
    offers: product.variants.map((v) => ({
      '@type': 'Offer', url, sku: v.sku ?? undefined, price: (v.price / 100).toFixed(2), priceCurrency: currency,
      availability: `https://schema.org/${stockLimit(v) > 0 ? 'InStock' : 'OutOfStock'}`,
    })),
    ...(average ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: average.toFixed(1), reviewCount: product.reviews.length } } : {}),
  };

  return (
    <div className="wrap pt-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <ProductBuy
        title={product.title}
        optionNames={product.optionNames}
        images={product.images.map(({ url, alt }) => ({ url, alt }))}
        currency={currency}
        variants={product.variants.map((v) => ({
          id: v.id, title: v.title, options: v.options, price: v.price, was: v.compareAtPrice, sku: v.sku, imageUrl: v.imageUrl,
          limit: Math.min(99, stockLimit(v)), low: v.trackInventory && !v.allowBackorder && v.inventory <= lowStockThreshold,
        }))}
        extra={
          <>
            <ActionForm action={toggleWishlist} className="mt-3">
              <input type="hidden" name="productId" value={product.id} />
              <Submit className="btn-quiet h-12 w-full">{saved ? 'Remove from wishlist' : 'Save to wishlist'}</Submit>
            </ActionForm>
            <div className="prose mt-8 border-t pt-8" dangerouslySetInnerHTML={{ __html: renderRich(product.description) }} />
          </>
        }
      >
        {product.vendor && <p className="mb-1 text-muted">{product.vendor}</p>}
        <h1>{product.title}</h1>
        {product.reviews.length > 0 && <a href="#reviews" className="mt-2 inline-block"><Stars value={average} count={product.reviews.length} /></a>}
      </ProductBuy>

      <section id="reviews" className="mt-20 grid gap-10 border-t pt-10 lg:grid-cols-[1fr_24rem]">
        <div>
          <h2>Reviews</h2>
          {product.reviews.length === 0 && <p className="mt-3 text-muted">No reviews yet.</p>}
          <ul className="mt-2 divide-y">
            {product.reviews.map((r) => (
              <li key={r.id} className="py-5">
                <Stars value={r.rating} />
                {r.title && <p className="mt-1 font-semibold">{r.title}</p>}
                <p className="mt-1 max-w-prose whitespace-pre-line">{r.body}</p>
                <p className="mt-2 text-sm text-muted">{r.user.name.split(' ')[0]}, {date(r.createdAt)}{r.verified && ', verified buyer'}</p>
              </li>
            ))}
          </ul>
        </div>
        <div>
          {user ? (
            <ActionForm action={submitReview} className="panel">
              <h3 className="font-semibold">Write a review</h3>
              <input type="hidden" name="productId" value={product.id} />
              <div className="mt-4 grid gap-4">
                <label className="field">Rating
                  <select name="rating" className="input" defaultValue="" required>
                    <option value="" disabled>Choose</option>
                    {['5, love it', '4, like it', '3, it is fine', '2, not great', '1, poor'].map((label) => <option key={label} value={label[0]}>{label}</option>)}
                  </select>
                </label>
                <label className="field"><span>Title <span className="text-muted">(optional)</span></span><input name="title" className="input" maxLength={120} /></label>
                <label className="field">Review<textarea name="body" rows={4} className="input" required /></label>
                <Submit>Send review</Submit>
              </div>
            </ActionForm>
          ) : (
            <p className="panel">Own this? <Link className="link" href={`/login?next=/products/${product.handle}`}>Sign in</Link> to review it.</p>
          )}
        </div>
      </section>

      {related.length > 0 && (
        <section className="mt-20"><h2 className="mb-6">You might also like</h2><ProductGrid products={related} currency={currency} /></section>
      )}
    </div>
  );
}
