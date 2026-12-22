import Image from 'next/image';
import { money } from '@/lib/format';

/** Local images go through the optimizer; imported catalogs may point at any host, so those load directly. */
export function Picture({ src, alt, sizes, className, priority }: { src: string; alt: string; sizes: string; className?: string; priority?: boolean }) {
  if (src.startsWith('/')) return <Image src={src} alt={alt} fill sizes={sizes} className={className} priority={priority} />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} loading={priority ? 'eager' : 'lazy'} className={`absolute inset-0 h-full w-full ${className ?? ''}`} />;
}

export function Price({ price, was, currency, from }: { price: number; was?: number | null; currency: string; from?: boolean }) {
  const sale = was != null && was > price;
  return (
    <span className="tabular-nums">
      {from && 'From '}
      <span className={sale ? 'font-semibold text-sale' : 'font-semibold'}>{money(price, currency)}</span>
      {sale && <s className="ml-2 text-muted">{money(was, currency)}</s>}
    </span>
  );
}
