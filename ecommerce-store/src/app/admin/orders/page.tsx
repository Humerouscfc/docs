import type { Prisma } from '@prisma/client';
import Link from 'next/link';
import { PageHead, SearchBar, Table, Tabs } from '@/components/admin';
import { FulfillmentBadge, PaymentBadge } from '@/components/status';
import { Pager, withParams } from '@/components/ui';
import { requireStaff } from '@/lib/auth';
import { db } from '@/lib/db';
import { dateTime, money } from '@/lib/format';

export const metadata = { title: 'Orders' };
const SIZE = 50;
const views: Record<string, { label: string; where: Prisma.OrderWhereInput }> = {
  '': { label: 'All', where: { paymentStatus: { not: 'VOIDED' } } },
  ship: { label: 'To ship', where: { cancelledAt: null, paymentStatus: { in: ['PAID', 'PARTIALLY_REFUNDED'] }, fulfillmentStatus: { not: 'FULFILLED' } } },
  pending: { label: 'Awaiting payment', where: { paymentStatus: 'PENDING' } },
  refunded: { label: 'Refunded', where: { paymentStatus: { in: ['REFUNDED', 'PARTIALLY_REFUNDED'] } } },
  voided: { label: 'Not completed', where: { paymentStatus: 'VOIDED' } },
};

export default async function Orders({ searchParams }: { searchParams: Promise<{ q?: string; view?: string; page?: string }> }) {
  await requireStaff();
  const params = await searchParams;
  const view = views[params.view ?? ''] ?? views[''];
  const q = params.q?.trim();
  const number = Number(q?.replace('#', ''));
  const where: Prisma.OrderWhereInput = {
    AND: [
      view.where,
      q ? { OR: [{ email: { contains: q, mode: 'insensitive' } }, { shippingAddress: { path: ['name'], string_contains: q } }, ...(Number.isInteger(number) && number < 2 ** 31 ? [{ number }] : [])] } : {},
    ],
  };
  const page = Math.max(1, Math.trunc(Number(params.page)) || 1);
  const [orders, total] = await Promise.all([db.order.findMany({ where, orderBy: { createdAt: 'desc' }, take: SIZE, skip: (page - 1) * SIZE, include: { _count: { select: { items: true } } } }), db.order.count({ where })]);
  return (
    <>
      <PageHead title="Orders"><a className="btn-quiet" href="/admin/export/orders">Export CSV</a></PageHead>
      <Tabs current={view.label} items={Object.entries(views).map(([key, v]) => ({ href: withParams('/admin/orders', { view: key }), label: v.label }))} />
      <SearchBar action="/admin/orders" q={params.q} placeholder="Order number, email or name">{params.view && <input type="hidden" name="view" value={params.view} />}</SearchBar>
      <Table head={['Order', 'Placed', 'Customer', 'Payment', 'Delivery', { label: 'Total', right: true }]} empty="No orders here.">
        {orders.map((o) => (
          <tr key={o.id} className="hover:bg-wash">
            <td className="font-semibold"><Link href={`/admin/orders/${o.id}`} className="hover:underline">#{o.number}</Link></td>
            <td className="whitespace-nowrap">{dateTime(o.createdAt)}</td>
            <td>{(o.shippingAddress as { name: string }).name}<span className="block text-muted">{o.email}</span></td>
            <td><PaymentBadge status={o.paymentStatus} /></td>
            <td>{o.paidAt || o.cancelledAt ? <FulfillmentBadge order={o} /> : null}</td>
            <td className="text-right tabular-nums">{money(o.total, o.currency)}</td>
          </tr>
        ))}
      </Table>
      <Pager page={page} pages={Math.ceil(total / SIZE)} href={(p) => withParams('/admin/orders', params, { page: String(p) })} />
    </>
  );
}
