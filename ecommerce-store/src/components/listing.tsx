import Link from 'next/link';
import { AutoSubmit } from './form';
import { Pager, ProductGrid, withParams } from './ui';
import { searchProducts, SORTS, type CatalogQuery } from '@/lib/catalog';
import { plural } from '@/lib/format';
import { getSettings } from '@/lib/settings';

export async function Listing({ path, query, collection }: { path: string; query: CatalogQuery; collection?: { id: string; autoTag: string | null } }) {
  const [{ products, total, page, pages, sort, types }, { currency }] = await Promise.all([searchProducts(query, collection), getSettings()]);
  const filtered = Boolean(query.type || query.min || query.max || query.sale || query.stock);

  return (
    <div>
      <form action={path} className="mb-8 border-y py-4">
        {query.q && <input type="hidden" name="q" value={query.q} />}
        <AutoSubmit className="flex flex-wrap items-center gap-x-5 gap-y-3 text-sm">
          {types.length > 1 && (
            <label className="flex items-center gap-2">Type
              <select key={query.type} name="type" defaultValue={query.type ?? ''} className="input min-h-10 w-auto text-sm">
                <option value="">All</option>
                {types.map((t) => <option key={t}>{t}</option>)}
              </select>
            </label>
          )}
          <span className="flex items-center gap-2">Price
            <input name="min" inputMode="decimal" placeholder="Min" aria-label="Minimum price" defaultValue={query.min} className="input min-h-10 w-20 text-sm" />
            to
            <input name="max" inputMode="decimal" placeholder="Max" aria-label="Maximum price" defaultValue={query.max} className="input min-h-10 w-20 text-sm" />
          </span>
          <label className="check text-sm"><input type="checkbox" name="stock" value="1" defaultChecked={!!query.stock} key={`k${query.stock}`} />In stock</label>
          <label className="check text-sm"><input type="checkbox" name="sale" value="1" defaultChecked={!!query.sale} key={`s${query.sale}`} />On sale</label>
          <label className="flex items-center gap-2 md:ml-auto">Sort
            <select key={sort} name="sort" defaultValue={sort} className="input min-h-10 w-auto text-sm">
              {Object.entries(SORTS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <noscript><button className="btn-quiet">Apply</button></noscript>
        </AutoSubmit>
      </form>
      <p className="mb-5 text-sm text-muted">
        {plural(total, 'product')}
        {filtered && <> · <Link href={withParams(path, { q: query.q })} className="link">Clear filters</Link></>}
      </p>
      {products.length ? <ProductGrid products={products} currency={currency} /> : <p className="py-16 text-center text-lg">Nothing matches. Try fewer filters or a different word.</p>}
      <Pager page={page} pages={pages} href={(p) => withParams(path, query, { page: String(p) })} />
    </div>
  );
}
