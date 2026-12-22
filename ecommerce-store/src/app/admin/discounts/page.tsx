import Link from 'next/link';
import { PageHead, Table } from '@/components/admin';
import { Badge } from '@/components/status';
import { requireStaff } from '@/lib/auth';
import { db } from '@/lib/db';
import { date, money } from '@/lib/format';
import { getSettings } from '@/lib/settings';

export const metadata = { title: 'Discounts' };

export default async function Discounts() {
  await requireStaff();
  const [discounts, { currency }] = await Promise.all([db.discount.findMany({ orderBy: { createdAt: 'desc' }, include: { collection: true } }), getSettings()]);
  const now = new Date();
  return (
    <>
      <PageHead title="Discounts"><Link href="/admin/discounts/new" className="btn">Add code</Link></PageHead>
      <Table head={['Code', 'Gives', 'Rules', 'Used', 'Status']} empty="No discount codes yet.">
        {discounts.map((d) => {
          const status = !d.active ? 'Off' : d.startsAt > now ? 'Scheduled' : d.endsAt && d.endsAt < now ? 'Expired' : d.usageLimit != null && d.usageCount >= d.usageLimit ? 'Used up' : 'Active';
          return (
            <tr key={d.id}>
              <td><Link href={`/admin/discounts/${d.id}`} className="font-semibold hover:underline">{d.code}</Link></td>
              <td>{d.type === 'PERCENTAGE' ? `${d.value}% off` : d.type === 'FIXED' ? `${money(d.value, currency)} off` : 'Free shipping'}</td>
              <td className="text-muted">{[d.collection && `${d.collection.title} only`, d.minSubtotal && `over ${money(d.minSubtotal, currency)}`, d.oncePerCustomer && 'once per customer', d.endsAt && `until ${date(d.endsAt)}`].filter(Boolean).join(', ') || 'None'}</td>
              <td className="tabular-nums">{d.usageCount}{d.usageLimit != null && ` of ${d.usageLimit}`}</td>
              <td><Badge tone={status === 'Active' ? 'good' : 'plain'}>{status}</Badge></td>
            </tr>
          );
        })}
      </Table>
    </>
  );
}
