import { notFound } from 'next/navigation';
import { PrintButton } from '@/components/print-button';
import { AddressLines } from '@/components/summary';
import { requireStaff } from '@/lib/auth';
import { countryName } from '@/lib/countries';
import { db } from '@/lib/db';
import { date } from '@/lib/format';
import { getSettings } from '@/lib/settings';

export default async function PackingSlip({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();
  const [order, { storeName }] = await Promise.all([db.order.findUnique({ where: { id: (await params).id }, include: { items: true } }), getSettings()]);
  if (!order) notFound();
  const address = order.shippingAddress as Record<string, string>;
  return (
    <div className="mx-auto max-w-2xl bg-paper p-8 print:p-0">
      <div className="mb-8 flex items-start justify-between"><div><p className="font-display text-2xl font-extrabold">{storeName}</p><p>Order #{order.number}, {date(order.createdAt)}</p></div><PrintButton /></div>
      <h2 className="mb-2 text-base">Ship to</h2>
      <AddressLines address={{ ...address, country: countryName(address.country) }} />
      <table className="mt-8 w-full text-left [&_td]:border-t [&_td]:py-3">
        <thead><tr><th className="pb-2">Item</th><th className="pb-2">SKU</th><th className="pb-2 text-right">Quantity</th></tr></thead>
        <tbody>{order.items.filter((i) => i.requiresShipping && i.quantity > i.refundedQty).map((i) => <tr key={i.id}><td>{i.title}{i.variantTitle && `, ${i.variantTitle}`}</td><td>{i.sku}</td><td className="text-right">{i.quantity - i.refundedQty}</td></tr>)}</tbody>
      </table>
    </div>
  );
}
