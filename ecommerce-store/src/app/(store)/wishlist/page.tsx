import Link from 'next/link';
import { ProductGrid } from '@/components/ui';
import { requireUser } from '@/lib/auth';
import { cardInclude, withRatings } from '@/lib/catalog';
import { db } from '@/lib/db';
import { getSettings } from '@/lib/settings';

export const metadata = { title: 'Wishlist' };

export default async function Wishlist() {
  const user = await requireUser('/wishlist');
  const [items, { currency }] = await Promise.all([
    db.wishlistItem.findMany({ where: { userId: user.id, product: { status: 'ACTIVE' } }, orderBy: { createdAt: 'desc' }, include: { product: { include: cardInclude } } }),
    getSettings(),
  ]);
  return (
    <div className="wrap pt-10">
      <h1 className="mb-8">Wishlist</h1>
      {items.length ? <ProductGrid products={await withRatings(items.map((i) => i.product))} currency={currency} /> : <p>Nothing saved yet. Use “Save to wishlist” on any product. <Link className="link" href="/products">See products</Link></p>}
    </div>
  );
}
