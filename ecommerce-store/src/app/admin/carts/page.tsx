import { sendCartReminder } from '@/actions/admin';
import { PageHead, Table } from '@/components/admin';
import { ActionForm, Submit } from '@/components/form';
import { requireStaff } from '@/lib/auth';
import { db } from '@/lib/db';
import { dateTime, money } from '@/lib/format';
import { getSettings } from '@/lib/settings';

export const metadata = { title: 'Abandoned carts' };

export default async function Carts() {
  await requireStaff();
  const [carts, { currency }] = await Promise.all([
    db.cart.findMany({
      where: { email: { not: null }, items: { some: {} }, updatedAt: { lt: new Date(Date.now() - 3_600_000) } },
      orderBy: { updatedAt: 'desc' }, take: 100, include: { items: { include: { variant: { include: { product: true } } } } },
    }),
    getSettings(),
  ]);
  return (
    <>
      <PageHead title="Abandoned carts" />
      <p className="mb-4 text-sm text-muted">Carts left for more than an hour by people who gave an email address.</p>
      <Table head={['Shopper', 'Items', 'Last active', { label: 'Value', right: true }, '']} empty="No abandoned carts.">
        {carts.map((c) => (
          <tr key={c.id}>
            <td>{c.email}</td>
            <td>{c.items.map((i) => `${i.quantity} × ${i.variant.product.title}`).join(', ')}</td>
            <td className="whitespace-nowrap">{dateTime(c.updatedAt)}</td>
            <td className="text-right tabular-nums">{money(c.items.reduce((s, i) => s + i.quantity * i.variant.price, 0), currency)}</td>
            <td className="text-right">{c.recoverySentAt ? <span className="text-muted">Reminded {dateTime(c.recoverySentAt)}</span> : <ActionForm action={sendCartReminder}><input type="hidden" name="id" value={c.id} /><Submit className="btn-quiet">Email a reminder</Submit></ActionForm>}</td>
          </tr>
        ))}
      </Table>
    </>
  );
}
