import Link from 'next/link';
import type { Prisma } from '@prisma/client';
import { adjustInventory } from '@/actions/admin';
import { PageHead, SearchBar, Table, Tabs } from '@/components/admin';
import { ActionForm, Submit } from '@/components/form';
import { Pager, withParams } from '@/components/ui';
import { requireStaff } from '@/lib/auth';
import { db } from '@/lib/db';
import { getSettings } from '@/lib/settings';

export const metadata = { title: 'Inventory' };
const SIZE = 50;

export default async function Inventory({ searchParams }: { searchParams: Promise<{ q?: string; view?: string; page?: string }> }) {
  await requireStaff();
  const params = await searchParams;
  const { lowStockThreshold } = await getSettings();
  const q = params.q?.trim();
  const low = params.view === 'low';
  const where: Prisma.VariantWhereInput = {
    trackInventory: true,
    product: { status: { not: 'ARCHIVED' } },
    ...(low ? { inventory: { lte: lowStockThreshold } } : {}),
    ...(q ? { OR: [{ sku: { contains: q, mode: 'insensitive' } }, { barcode: q }, { product: { title: { contains: q, mode: 'insensitive' } } }] } : {}),
  };
  const page = Math.max(1, Math.trunc(Number(params.page)) || 1);
  const [variants, total] = await Promise.all([db.variant.findMany({ where, include: { product: true }, orderBy: [{ product: { title: 'asc' } }, { position: 'asc' }], take: SIZE, skip: (page - 1) * SIZE }), db.variant.count({ where })]);
  return (
    <>
      <PageHead title="Inventory" />
      <Tabs current={low ? 'Running low' : 'All'} items={[{ href: '/admin/inventory', label: 'All' }, { href: '/admin/inventory?view=low', label: 'Running low' }]} />
      <SearchBar action="/admin/inventory" q={params.q} placeholder="Product, SKU or barcode">{low && <input type="hidden" name="view" value="low" />}</SearchBar>
      <Table head={['Product', 'SKU', { label: 'In stock', right: true }, 'Add or remove']} empty="Nothing to show.">
        {variants.map((v) => (
          <tr key={v.id}>
            <td><Link href={`/admin/products/${v.productId}`} className="font-medium hover:underline">{v.product.title}</Link>{v.options.length > 0 && <span className="block text-muted">{v.title}</span>}</td>
            <td>{v.sku}</td>
            <td className={`text-right font-semibold tabular-nums ${v.inventory <= lowStockThreshold ? 'text-sale' : ''}`}>{v.inventory}</td>
            <td><ActionForm key={v.inventory} action={adjustInventory}><input type="hidden" name="id" value={v.id} /><div className="flex gap-2"><input name="change" inputMode="numeric" placeholder="+10 or -2" aria-label={`Change stock of ${v.product.title} ${v.title}`} className="input min-h-9 w-28 text-sm" required /><Submit className="btn-quiet min-h-9">Apply</Submit></div></ActionForm></td>
          </tr>
        ))}
      </Table>
      <Pager page={page} pages={Math.ceil(total / SIZE)} href={(p) => withParams('/admin/inventory', params, { page: String(p) })} />
    </>
  );
}
