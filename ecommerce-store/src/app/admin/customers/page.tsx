import type { Prisma } from '@prisma/client';
import Link from 'next/link';
import { PageHead, SearchBar, Table } from '@/components/admin';
import { Pager, withParams } from '@/components/ui';
import { requireStaff } from '@/lib/auth';
import { db } from '@/lib/db';
import { date, money } from '@/lib/format';
import { getSettings } from '@/lib/settings';

export const metadata = { title: 'Customers' };
const SIZE = 50;

export default async function Customers({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  await requireStaff();
  const params = await searchParams;
  const q = params.q?.trim();
  const where: Prisma.UserWhereInput = { role: 'CUSTOMER', ...(q ? { OR: [{ name: { contains: q, mode: 'insensitive' } }, { email: { contains: q, mode: 'insensitive' } }] } : {}) };
  const page = Math.max(1, Math.trunc(Number(params.page)) || 1);
  const [customers, total, { currency }] = await Promise.all([
    db.user.findMany({ where, orderBy: { createdAt: 'desc' }, take: SIZE, skip: (page - 1) * SIZE, include: { orders: { where: { paidAt: { not: null } }, select: { total: true, refundedTotal: true } } } }),
    db.user.count({ where }),
    getSettings(),
  ]);
  return (
    <>
      <PageHead title="Customers"><a className="btn-quiet" href="/admin/export/customers">Export CSV</a><a className="btn-quiet" href="/admin/export/subscribers">Export mailing list</a></PageHead>
      <SearchBar action="/admin/customers" q={params.q} placeholder="Name or email" />
      <Table head={['Customer', 'Joined', 'Mailing list', { label: 'Orders', right: true }, { label: 'Spent', right: true }]} empty="No customer accounts yet. Guest orders appear under Orders.">
        {customers.map((c) => (
          <tr key={c.id} className="hover:bg-wash">
            <td><Link href={`/admin/customers/${c.id}`} className="font-medium hover:underline">{c.name}</Link><span className="block text-muted">{c.email}</span></td>
            <td>{date(c.createdAt)}</td>
            <td>{c.acceptsMarketing ? 'Yes' : 'No'}</td>
            <td className="text-right tabular-nums">{c.orders.length}</td>
            <td className="text-right tabular-nums">{money(c.orders.reduce((s, o) => s + o.total - o.refundedTotal, 0), currency)}</td>
          </tr>
        ))}
      </Table>
      <Pager page={page} pages={Math.ceil(total / SIZE)} href={(p) => withParams('/admin/customers', params, { page: String(p) })} />
    </>
  );
}
