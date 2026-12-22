import Stripe from 'stripe';
import type { Order, OrderItem } from '@prisma/client';
import { appUrl } from './settings';

let client: Stripe | undefined;

export function stripe() {
  if (!process.env.STRIPE_SECRET_KEY) throw new Error('STRIPE_SECRET_KEY is not set');
  return (client ??= new Stripe(process.env.STRIPE_SECRET_KEY));
}

export function paymentMode(): 'stripe' | 'test' | 'none' {
  if (process.env.STRIPE_SECRET_KEY) return 'stripe';
  return process.env.ALLOW_TEST_PAYMENTS === 'true' ? 'test' : 'none';
}

export async function createPaymentSession(order: Order & { items: OrderItem[] }) {
  const currency = order.currency.toLowerCase();
  const line = (name: string, unit_amount: number, quantity = 1) => ({
    quantity,
    price_data: { currency, unit_amount, product_data: { name } },
  });

  // Discount and gift card are both reductions; Stripe accepts one, so they are combined into a single-use coupon.
  const reduction = order.discountTotal + order.giftCardTotal;
  const coupon = reduction
    ? await stripe().coupons.create({
        amount_off: reduction,
        currency,
        duration: 'once',
        max_redemptions: 1,
        name: [order.discountCode, order.giftCardTotal ? 'Gift card' : ''].filter(Boolean).join(' + ').slice(0, 40),
      })
    : null;

  const session = await stripe().checkout.sessions.create({
    mode: 'payment',
    customer_email: order.email,
    client_reference_id: order.id,
    metadata: { orderId: order.id },
    payment_intent_data: { metadata: { orderId: order.id }, description: `Order #${order.number}` },
    line_items: [
      ...order.items
        .filter((i) => i.price > 0)
        .map((i) => line(i.variantTitle ? `${i.title} (${i.variantTitle})` : i.title, i.price, i.quantity)),
      ...(order.shippingTotal ? [line(`Shipping: ${order.shippingMethod}`, order.shippingTotal)] : []),
      ...(order.taxTotal ? [line('Tax', order.taxTotal)] : []),
    ],
    ...(coupon ? { discounts: [{ coupon: coupon.id }] } : {}),
    expires_at: Math.floor(Date.now() / 1000) + 31 * 60,
    success_url: `${appUrl()}/orders/${order.token}?placed=1`,
    cancel_url: `${appUrl()}/checkout/payment`,
  });

  if (session.amount_total !== order.total - order.giftCardTotal) {
    await stripe().checkout.sessions.expire(session.id);
    throw new Error(`Stripe total ${session.amount_total} does not match order ${order.id}`);
  }
  return session;
}
