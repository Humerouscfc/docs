import type { Order, ProductStatus } from '@prisma/client';

const tones = { good: 'bg-[#dff3e6] text-[#14532d]', warn: 'bg-[#fff0c7] text-[#5c4400]', bad: 'bg-[#fde2df] text-[#8a1c14]', plain: 'bg-wash text-ink' };

export function Badge({ tone = 'plain', children }: { tone?: keyof typeof tones; children: React.ReactNode }) {
  return <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${tones[tone]}`}>{children}</span>;
}

export function PaymentBadge({ status }: { status: Order['paymentStatus'] }) {
  const map = { PENDING: ['warn', 'Awaiting payment'], PAID: ['good', 'Paid'], PARTIALLY_REFUNDED: ['plain', 'Partly refunded'], REFUNDED: ['plain', 'Refunded'], VOIDED: ['bad', 'Not completed'] } as const;
  return <Badge tone={map[status][0]}>{map[status][1]}</Badge>;
}

export function FulfillmentBadge({ order }: { order: Pick<Order, 'fulfillmentStatus' | 'cancelledAt'> }) {
  if (order.cancelledAt) return <Badge tone="bad">Cancelled</Badge>;
  const map = { UNFULFILLED: ['warn', 'To ship'], PARTIAL: ['warn', 'Partly shipped'], FULFILLED: ['good', 'Fulfilled'] } as const;
  return <Badge tone={map[order.fulfillmentStatus][0]}>{map[order.fulfillmentStatus][1]}</Badge>;
}

export function OrderStatus({ order }: { order: Pick<Order, 'paymentStatus' | 'fulfillmentStatus' | 'cancelledAt'> }) {
  if (order.cancelledAt) return <Badge tone="bad">Cancelled</Badge>;
  if (order.paymentStatus !== 'PAID' && order.paymentStatus !== 'PARTIALLY_REFUNDED') return <PaymentBadge status={order.paymentStatus} />;
  return <Badge tone={order.fulfillmentStatus === 'FULFILLED' ? 'good' : 'warn'}>{{ UNFULFILLED: 'Getting ready', PARTIAL: 'Partly shipped', FULFILLED: 'Complete' }[order.fulfillmentStatus]}</Badge>;
}

export function ProductBadge({ status }: { status: ProductStatus }) {
  return <Badge tone={status === 'ACTIVE' ? 'good' : 'plain'}>{{ ACTIVE: 'Active', DRAFT: 'Draft', ARCHIVED: 'Archived' }[status]}</Badge>;
}
