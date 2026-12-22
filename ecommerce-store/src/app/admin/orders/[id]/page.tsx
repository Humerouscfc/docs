import Link from 'next/link';
import { notFound } from 'next/navigation';
import { addOrderNote, cancelAction, fulfillAction, refundAction, resendConfirmation } from '@/actions/admin';
import { PageHead } from '@/components/admin';
import { ActionForm, Submit } from '@/components/form';
import { FulfillmentBadge, PaymentBadge } from '@/components/status';
import { AddressLines, Totals } from '@/components/summary';
import { Thumb } from '@/components/ui';
import { requireStaff } from '@/lib/auth';
import { countryName } from '@/lib/countries';
import { db } from '@/lib/db';
import { centsToInput, dateTime, money } from '@/lib/format';
import { refundable, unshipped } from '@/lib/orders';

export default async function OrderDetail({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();
  const order = await db.order.findUnique({
    where: { id: (await params).id },
    include: { items: true, events: { orderBy: { createdAt: 'desc' } }, fulfillments: { orderBy: { createdAt: 'asc' }, include: { items: { include: { orderItem: true } } } }, user: true },
  });
  if (!order) notFound();
  const address = order.shippingAddress as Record<string, string>;
  const toShip = order.paidAt && !order.cancelledAt ? order.items.filter((i) => unshipped(i) > 0) : [];
  const canRefund = refundable(order) > 0;
  const canCancel = !order.cancelledAt && (order.paymentStatus === 'PENDING' || (canRefund && order.items.every((i) => i.fulfilledQty === 0)));
  const id = <input type="hidden" name="id" value={order.id} />;

  return (
    <>
      <PageHead title={<>Order #{order.number} <span className="ml-2 inline-flex gap-2 align-middle font-sans"><PaymentBadge status={order.paymentStatus} />{(order.paidAt || order.cancelledAt) && <FulfillmentBadge order={order} />}</span></>} back={{ href: '/admin/orders', label: 'Orders' }}>
        <Link className="btn-quiet" href={`/admin/orders/${order.id}/packing-slip`}>Packing slip</Link>
        <Link className="btn-quiet" href={`/orders/${order.token}`}>Customer’s view</Link>
      </PageHead>
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="grid gap-5">
          <section className="panel">
            <ul className="mb-5 divide-y">
              {order.items.map((i) => (
                <li key={i.id} className="flex items-center gap-4 py-3">
                  <Thumb src={i.imageUrl} alt="" size={52} />
                  <div className="flex-1 text-sm">
                    <Link href={`/admin/products/${i.productId}`} className="font-medium hover:underline">{i.title}</Link>
                    <p className="text-muted">{[i.variantTitle, i.sku].filter(Boolean).join(', ')}</p>
                    {(i.fulfilledQty > 0 || i.refundedQty > 0) && <p className="text-muted">{[i.fulfilledQty && `${i.fulfilledQty} shipped`, i.refundedQty && `${i.refundedQty} refunded`].filter(Boolean).join(', ')}</p>}
                  </div>
                  <span className="text-sm tabular-nums">{i.quantity} × {money(i.price, order.currency)}</span>
                </li>
              ))}
            </ul>
            <div className="ml-auto max-w-sm text-sm"><Totals settled amounts={order} currency={order.currency} discountCode={order.discountCode} refunded={order.refundedTotal} /></div>
          </section>

          {toShip.length > 0 && (
            <section className="panel">
              <h2 className="mb-4 text-base">Ship items</h2>
              <ActionForm action={fulfillAction}>
                {id}
                <div className="grid gap-3">
                  {toShip.map((i) => (
                    <label key={i.id} className="flex items-center gap-3 text-sm">
                      <input name={`qty:${i.id}`} type="number" min={0} max={unshipped(i)} defaultValue={unshipped(i)} className="input min-h-9 w-20" />
                      <span>of {unshipped(i)} × {i.title}{i.variantTitle && ` (${i.variantTitle})`}</span>
                    </label>
                  ))}
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  <label className="field">Carrier<input name="carrier" className="input" placeholder="UPS" /></label>
                  <label className="field">Tracking number<input name="trackingNumber" className="input" /></label>
                  <label className="field">Tracking link<input name="trackingUrl" type="url" className="input" placeholder="https://" /></label>
                </div>
                <Submit className="btn mt-4">Mark as shipped and email customer</Submit>
              </ActionForm>
            </section>
          )}

          {order.fulfillments.map((f) => (
            <section key={f.id} className="panel text-sm">
              <h2 className="mb-2 text-base">Shipped {dateTime(f.createdAt)}</h2>
              <p>{f.items.map((i) => `${i.quantity} × ${i.orderItem.title}`).join(', ')}</p>
              {f.trackingNumber && <p className="mt-1">{f.carrier} {f.trackingUrl ? <a href={f.trackingUrl} className="link" target="_blank" rel="noreferrer">{f.trackingNumber}</a> : f.trackingNumber}</p>}
            </section>
          ))}

          {canRefund && (
            <details key={order.refundedTotal} className="panel">
              <summary className="font-semibold">Refund</summary>
              <ActionForm action={refundAction} confirm="Issue this refund? It cannot be undone." className="mt-4">
                {id}
                <p className="mb-3 text-sm text-muted">Enter how many of each item are being returned, then the amount to give back.</p>
                <div className="grid gap-3">
                  {order.items.filter((i) => i.quantity > i.refundedQty).map((i) => (
                    <label key={i.id} className="flex items-center gap-3 text-sm">
                      <input name={`qty:${i.id}`} type="number" min={0} max={i.quantity - i.refundedQty} defaultValue={0} className="input min-h-9 w-20" />
                      <span>of {i.quantity - i.refundedQty} × {i.title}{i.variantTitle && ` (${i.variantTitle})`}, {money(i.price, order.currency)} each</span>
                    </label>
                  ))}
                </div>
                <label className="check mt-4"><input type="checkbox" name="restock" defaultChecked />Put returned items back in stock</label>
                <div className="mt-4 grid gap-3 sm:grid-cols-[10rem_1fr]">
                  <label className="field">Amount<input name="amount" inputMode="decimal" className="input" placeholder={centsToInput(refundable(order))} required /></label>
                  <label className="field">Reason<input name="reason" className="input" /></label>
                </div>
                <p className="mt-2 text-sm text-muted">Up to {money(refundable(order), order.currency)}.{order.giftCardTotal > 0 && ' Anything beyond the card payment goes back to the gift card.'}</p>
                <Submit className="btn mt-4">Refund</Submit>
              </ActionForm>
            </details>
          )}

          <section className="panel">
            <h2 className="mb-4 text-base">Timeline</h2>
            <ActionForm action={addOrderNote} className="mb-4">
              {id}
              <div className="flex gap-2"><input key={order.events.length} name="message" className="input" placeholder="Add a private note" aria-label="Private note" /><Submit className="btn-quiet min-h-11">Add</Submit></div>
            </ActionForm>
            <ol className="grid gap-3 text-sm">
              {order.events.map((e) => <li key={e.id}><span className="whitespace-pre-line">{e.message}</span><span className="block text-muted">{e.actor}, {dateTime(e.createdAt)}</span></li>)}
            </ol>
          </section>
        </div>

        <aside className="grid gap-5 text-sm">
          <section className="panel">
            <h2 className="mb-2 text-base">Customer</h2>
            {order.user ? <Link href={`/admin/customers/${order.user.id}`} className="link">{order.user.name}</Link> : <p>Guest</p>}
            <p className="break-all"><a href={`mailto:${order.email}`} className="link">{order.email}</a></p>
            <h3 className="mb-1 mt-4 font-semibold">Address</h3>
            <AddressLines address={{ ...address, country: countryName(address.country) }} />
            {order.shippingMethod && <p className="mt-4"><span className="font-semibold">Delivery:</span> {order.shippingMethod}</p>}
            {order.paymentMethod && <p className="mt-1"><span className="font-semibold">Payment:</span> {order.paymentMethod}</p>}
          </section>
          {(order.paidAt || canCancel) && (
            <section className="panel grid gap-4">
              {order.paidAt && <ActionForm action={resendConfirmation}>{id}<Submit className="btn-quiet w-full">Resend confirmation</Submit></ActionForm>}
              {canCancel && (
                <ActionForm action={cancelAction} confirm={order.paidAt ? 'Cancel this order, refund it in full and restock every item?' : 'Cancel this unpaid order?'}>
                  {id}
                  <label className="field">Reason<input name="reason" className="input" /></label>
                  <Submit className="btn-quiet mt-2 w-full text-bad">Cancel order</Submit>
                </ActionForm>
              )}
            </section>
          )}
        </aside>
      </div>
    </>
  );
}
