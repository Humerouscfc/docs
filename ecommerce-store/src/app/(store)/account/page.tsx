import Link from 'next/link';
import { OrderStatus } from '@/components/status';
import { requireUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { date, money } from '@/lib/format';

export const metadata = { title: 'Your orders' };

export default async function Account() {
  const user = await requireUser();
  const orders = await db.order.findMany({ where: { userId: user.id, paymentStatus: { not: 'VOIDED' } }, orderBy: { createdAt: 'desc' }, include: { items: true } });
  return (
    <>
      <h1 className="mb-6">Your orders</h1>
      {orders.length === 0 && <p>You have not ordered anything yet. <Link href="/products" className="link">Have a look around</Link>.</p>}
      <ul className="divide-y">
        {orders.map((o) => (
          <li key={o.id}>
            <Link href={`/orders/${o.token}`} className="grid gap-x-6 gap-y-1 py-4 hover:bg-wash sm:grid-cols-[6rem_1fr_auto_6rem] sm:items-center">
              <span className="font-semibold">#{o.number}</span>
              <span><span className="block truncate">{o.items.map((i) => i.title).join(', ')}</span><span className="text-sm text-muted">{date(o.createdAt)}</span></span>
              <OrderStatus order={o} />
              <span className="tabular-nums sm:text-right">{money(o.total, o.currency)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
