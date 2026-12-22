import { notFound } from 'next/navigation';
import { AddressLines, Totals } from '@/components/summary';
import { Thumb } from '@/components/ui';
import { AutoRefresh } from '@/components/auto-refresh';
import { countryName } from '@/lib/countries';
import { db } from '@/lib/db';
import { date, money } from '@/lib/format';

export const metadata = { title: 'Your order', robots: { index: false } };

export default async function OrderPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ placed?: string }> }) {
  const order = await db.order.findUnique({
    where: { token: (await params).token },
    include: { items: true, fulfillments: { orderBy: { createdAt: 'asc' }, include: { items: { include: { orderItem: true } } } } },
  });
  if (!order) notFound();
  const { placed } = await searchParams;
  const address = order.shippingAddress as Record<string, string>;
  const waiting = order.paymentStatus === 'PENDING';

  const status = order.cancelledAt
    ? 'This order was cancelled.'
    : waiting
      ? 'We are confirming your payment. This page updates by itself.'
      : order.paymentStatus === 'REFUNDED'
        ? 'This order was refunded.'
        : { UNFULFILLED: 'We are getting your order ready.', PARTIAL: 'Part of your order is on its way.', FULFILLED: order.fulfillments.length ? 'Your order is on its way.' : 'Your order is complete.' }[order.fulfillmentStatus];

  return (
    <div className="wrap max-w-5xl pt-10">
      {waiting && <AutoRefresh seconds={3} />}
      <p className="text-muted">Order #{order.number}, {date(order.createdAt)}</p>
      <h1 className="mt-1">{placed && order.paidAt && !order.cancelledAt ? `Thank you, ${address.name.split(' ')[0]}` : `Order #${order.number}`}</h1>
      <p className="mt-3 text-lg">{status}{placed && order.paidAt && ` A confirmation is on its way to ${order.email}.`}</p>

      {order.fulfillments.map((f) => (
        <section key={f.id} className="panel mt-6">
          <p className="font-semibold">Shipped {date(f.createdAt)}</p>
          <p className="mt-1 text-sm text-muted">{f.items.map((i) => `${i.quantity} × ${i.orderItem.title}`).join(', ')}</p>
          {f.trackingNumber && <p className="mt-2">{f.carrier || 'Tracking'}: {f.trackingUrl ? <a className="link" href={f.trackingUrl} rel="noreferrer" target="_blank">{f.trackingNumber}</a> : f.trackingNumber}</p>}
        </section>
      ))}

      <div className="mt-10 grid items-start gap-10 md:grid-cols-[1fr_20rem]">
        <ul className="divide-y border-y">
          {order.items.map((i) => (
            <li key={i.id} className="flex items-center gap-4 py-4">
              <Thumb src={i.imageUrl} alt="" />
              <span className="flex-1"><span className="block font-medium">{i.title}</span><span className="text-sm text-muted">{i.variantTitle && `${i.variantTitle}, `}Qty {i.quantity}</span></span>
              <span className="tabular-nums">{money(i.price * i.quantity, order.currency)}</span>
            </li>
          ))}
        </ul>
        <div className="grid gap-8">
          <Totals settled amounts={order} currency={order.currency} discountCode={order.discountCode} refunded={order.refundedTotal} />
          <div><h2 className="mb-2 text-base">Address</h2><AddressLines address={{ ...address, country: countryName(address.country) }} /></div>
        </div>
      </div>
    </div>
  );
}
