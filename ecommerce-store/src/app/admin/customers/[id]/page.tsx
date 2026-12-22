import Link from 'next/link';
import { notFound } from 'next/navigation';
import { saveCustomerNote } from '@/actions/admin';
import { PageHead, Table } from '@/components/admin';
import { ActionForm, Submit } from '@/components/form';
import { FulfillmentBadge, PaymentBadge } from '@/components/status';
import { AddressLines } from '@/components/summary';
import { requireStaff } from '@/lib/auth';
import { countryName } from '@/lib/countries';
import { db } from '@/lib/db';
import { date, money } from '@/lib/format';

export default async function Customer({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();
  const customer = await db.user.findUnique({ where: { id: (await params).id }, include: { orders: { orderBy: { createdAt: 'desc' } }, addresses: true } });
  if (!customer) notFound();
  return (
    <>
      <PageHead title={customer.name} back={{ href: '/admin/customers', label: 'Customers' }} />
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Table head={['Order', 'Date', 'Payment', 'Delivery', { label: 'Total', right: true }]} empty="No orders yet.">
          {customer.orders.map((o) => (
            <tr key={o.id}>
              <td><Link href={`/admin/orders/${o.id}`} className="font-semibold hover:underline">#{o.number}</Link></td>
              <td>{date(o.createdAt)}</td><td><PaymentBadge status={o.paymentStatus} /></td><td>{o.paidAt && <FulfillmentBadge order={o} />}</td>
              <td className="text-right tabular-nums">{money(o.total, o.currency)}</td>
            </tr>
          ))}
        </Table>
        <aside className="grid gap-5 text-sm">
          <section className="panel"><a href={`mailto:${customer.email}`} className="link break-all">{customer.email}</a><p className="mt-1 text-muted">Joined {date(customer.createdAt)}</p></section>
          {customer.addresses.map(({ id, userId: _userId, isDefault: _isDefault, ...a }) => <section key={id} className="panel"><AddressLines address={{ ...a, country: countryName(a.country) }} /></section>)}
          <ActionForm action={saveCustomerNote} className="panel"><input type="hidden" name="id" value={customer.id} /><label className="field">Private note<textarea name="note" rows={4} className="input" defaultValue={customer.adminNote} /></label><Submit className="btn-quiet mt-3">Save note</Submit></ActionForm>
        </aside>
      </div>
    </>
  );
}
