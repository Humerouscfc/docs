import Link from 'next/link';
import type { CardProduct } from '@/lib/catalog';
import { plural } from '@/lib/format';
import { stockLimit } from '@/lib/cart';
import { Picture, Price } from './bits';

export function Thumb({ src, alt, size = 64 }: { src?: string | null; alt: string; size?: number }) {
  return (
    <span className="relative block shrink-0 overflow-hidden rounded-md bg-wash" style={{ width: size, height: size }}>
      {src && <Picture src={src} alt={alt} sizes={`${size}px`} className="object-cover" />}
    </span>
  );
}

export function Stars({ value, count }: { value: number; count?: number }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-sm">
      <span role="img" aria-label={`${value.toFixed(1)} out of 5 stars`} className="relative inline-block tracking-widest text-line">
        ★★★★★
        <span className="absolute inset-0 overflow-hidden whitespace-nowrap text-star" style={{ width: `${(value / 5) * 100}%` }}>★★★★★</span>
      </span>
      {count != null && <span className="text-muted">{plural(count, 'review')}</span>}
    </span>
  );
}

export function ProductCard({ product, currency, priority }: { product: CardProduct; currency: string; priority?: boolean }) {
  const cheapest = product.variants.reduce((a, b) => (b.price < a.price ? b : a), product.variants[0]);
  const soldOut = product.variants.every((v) => stockLimit(v) === 0);
  const [image, hover] = product.images;
  return (
    <Link href={`/products/${product.handle}`} className="group block">
      <div className="relative aspect-square overflow-hidden rounded-xl bg-wash">
        {image && <Picture src={image.url} alt={image.alt || product.title} sizes="(min-width: 1024px) 25vw, 50vw" className="object-cover" priority={priority} />}
        {hover && <Picture src={hover.url} alt="" sizes="(min-width: 1024px) 25vw, 50vw" className="object-cover opacity-0 transition-opacity duration-200 group-hover:opacity-100" />}
        {(soldOut || product.onSale) && <span className="absolute left-3 top-3 rounded-full bg-paper px-2.5 py-1 text-xs font-semibold">{soldOut ? 'Sold out' : 'Sale'}</span>}
      </div>
      <h3 className="mt-3 font-medium group-hover:underline">{product.title}</h3>
      {cheapest && <Price price={cheapest.price} was={cheapest.compareAtPrice} currency={currency} from={product.variants.some((v) => v.price !== cheapest.price)} />}
      {product.rating && <div><Stars value={product.rating.average} count={product.rating.count} /></div>}
    </Link>
  );
}

export function ProductGrid({ products, currency }: { products: CardProduct[]; currency: string }) {
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-4 lg:gap-x-6">
      {products.map((p, i) => (
        <li key={p.id}><ProductCard product={p} currency={currency} priority={i < 4} /></li>
      ))}
    </ul>
  );
}

export function Pager({ page, pages, href }: { page: number; pages: number; href: (page: number) => string }) {
  if (pages <= 1) return null;
  return (
    <nav aria-label="Pages" className="mt-10 flex items-center justify-center gap-4 text-sm">
      {page > 1 && <Link className="btn-quiet" href={href(page - 1)}>Previous</Link>}
      <span className="text-muted">Page {page} of {pages}</span>
      {page < pages && <Link className="btn-quiet" href={href(page + 1)}>Next</Link>}
    </nav>
  );
}

/** Builds a URL from the current filters with some changed; empty values are dropped. */
export function withParams(path: string, current: Record<string, string | undefined>, changes: Record<string, string | undefined> = {}) {
  const entries = Object.entries({ ...current, ...changes }).filter((e): e is [string, string] => typeof e[1] === 'string' && e[1] !== '');
  const query = new URLSearchParams(entries).toString();
  return query ? `${path}?${query}` : path;
}
