import type Stripe from 'stripe';
import { db } from '@/lib/db';
import { markPaid, voidOrder } from '@/lib/orders';
import { stripe } from '@/lib/payments';

export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return new Response('STRIPE_WEBHOOK_SECRET is not set', { status: 500 });

  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(await request.text(), request.headers.get('stripe-signature') ?? '', secret);
  } catch {
    return new Response('Invalid signature', { status: 400 });
  }

  // Any thrown error becomes a 500, which makes Stripe retry.
  switch (event.type) {
    case 'checkout.session.completed':
    case 'checkout.session.async_payment_succeeded': {
      const session = event.data.object;
      const orderId = await orderIdFor(session);
      if (orderId && session.payment_status === 'paid') {
        const paymentIntentId = typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id;
        await markPaid(orderId, { method: 'Card (Stripe)', paymentIntentId });
      }
      break;
    }
    case 'checkout.session.async_payment_failed':
    case 'checkout.session.expired': {
      const orderId = await orderIdFor(event.data.object);
      if (orderId) await voidOrder(orderId, event.type.endsWith('expired') ? 'Checkout expired before payment' : 'Payment failed');
      break;
    }
  }
  return Response.json({ received: true });
}

/** The Stripe account may also serve other apps, so sessions we did not create are ignored. */
async function orderIdFor(session: Stripe.Checkout.Session) {
  const id = session.metadata?.orderId;
  return id && (await db.order.count({ where: { id } })) ? id : null;
}
