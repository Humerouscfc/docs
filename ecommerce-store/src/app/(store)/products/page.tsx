import type { Metadata } from 'next';
import { Listing } from '@/components/listing';
import type { CatalogQuery } from '@/lib/catalog';

type Props = { searchParams: Promise<CatalogQuery> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { q } = await searchParams;
  return { title: q ? `Search: ${q}` : 'All products', alternates: { canonical: '/products' }, robots: q ? { index: false } : undefined };
}

export default async function Products({ searchParams }: Props) {
  const query = await searchParams;
  return (
    <div className="wrap pt-10">
      <h1 className="mb-6">{query.q ? <>Results for “{query.q}”</> : 'All products'}</h1>
      <form action="/products" role="search" className="mb-6 flex gap-2 md:hidden">
        <input name="q" type="search" defaultValue={query.q} placeholder="Search products" aria-label="Search products" className="input" />
        <button className="btn min-h-11">Search</button>
      </form>
      <Listing path="/products" query={query} />
    </div>
  );
}
