import type { Prisma } from '@prisma/client';
import Link from 'next/link';
import { bulkProducts } from '@/actions/admin';
import { PageHead, SearchBar, Table, Tabs } from '@/components/admin';
import { ActionForm, Submit } from '@/components/form';
import { ProductBadge } from '@/components/status';
import { Pager, Thumb, withParams } from '@/components/ui';
import { requireStaff } from '@/lib/auth';
import { db } from '@/lib/db';
import { money } from '@/lib/format';
import { getSettings } from '@/lib/settings';

export const metadata = { title: 'Products' };
const SIZE = 50;
const views = { '': 'All', ACTIVE: 'Active', DRAFT: 'Draft', ARCHIVED: 'Archived' } as const;

export default async function Products({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; page?: string }> }) {
  await requireStaff();
  const params = await searchParams;
  const status = params.status && params.status in views ? (params.status as keyof typeof views) : '';
  const q = params.q?.trim();
  const where: Prisma.ProductWhereInput = {
    ...(status ? { status } : {}),
    ...(q ? { OR: [{ title: { contains: q, mode: 'insensitive' } }, { variants: { some: { sku: { contains: q, mode: 'insensitive' } } } }, { tags: { has: q.toLowerCase() } }] } : {}),
  };
  const page = Math.max(1, Math.trunc(Number(params.page)) || 1);
  const [products, total, { currency }] = await Promise.all([
    db.product.findMany({ where, orderBy: { updatedAt: 'desc' }, take: SIZE, skip: (page - 1) * SIZE, include: { images: { orderBy: { position: 'asc' }, take: 1 }, variants: true } }),
    db.product.count({ where }),
    getSettings(),
  ]);
  return (
    <>
      <PageHead title="Products">
        <a className="btn-quiet" href="/admin/export/products">Export CSV</a>
        <Link className="btn-quiet" href="/admin/products/import">Import CSV</Link>
        <Link className="btn" href="/admin/products/new">Add product</Link>
      </PageHead>
      <Tabs current={views[status]} items={Object.entries(views).map(([key, label]) => ({ href: withParams('/admin/products', { status: key }), label }))} />
      <SearchBar action="/admin/products" q={params.q} placeholder="Title, SKU or tag">{status && <input type="hidden" name="status" value={status} />}</SearchBar>
      <ActionForm action={bulkProducts}>
        <Table head={['', 'Product', 'Status', 'Stock', 'Type', { label: 'Price', right: true }]} empty="No products here.">
          {products.map((p) => {
            const tracked = p.variants.filter((v) => v.trackInventory);
            const stock = tracked.reduce((s, v) => s + v.inventory, 0);
            return (
              <tr key={p.id} className="hover:bg-wash">
                <td className="w-8"><input type="checkbox" name="id" value={p.id} aria-label={`Select ${p.title}`} /></td>
                <td><Link href={`/admin/products/${p.id}`} className="flex items-center gap-3 font-medium hover:underline"><Thumb src={p.images[0]?.url} alt="" size={40} />{p.title}</Link></td>
                <td><ProductBadge status={p.status} /></td>
                <td>{tracked.length ? `${stock} in ${p.variants.length === 1 ? 'stock' : `${p.variants.length} variants`}` : 'Not tracked'}</td>
                <td>{p.productType}</td>
                <td className="text-right tabular-nums">{money(p.priceMin, currency)}</td>
              </tr>
            );
          })}
        </Table>
        {products.length > 0 && (
          <div className="mt-4 flex items-center gap-2 text-sm">
            <label htmlFor="bulk">Change selected to</label>
            <select id="bulk" name="status" className="input min-h-10 w-auto text-sm"><option value="ACTIVE">Active</option><option value="DRAFT">Draft</option><option value="ARCHIVED">Archived</option></select>
            <Submit className="btn-quiet">Apply</Submit>
          </div>
        )}
      </ActionForm>
      <Pager page={page} pages={Math.ceil(total / SIZE)} href={(p) => withParams('/admin/products', params, { page: String(p) })} />
    </>
  );
}
