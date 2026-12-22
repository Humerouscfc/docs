import type { FulfillmentStatus, Order, OrderItem, Prisma } from '@prisma/client';
import { newToken } from './auth';
import { loadCart, quoteCart } from './cart';
import { db } from './db';
import { sendEmail, sendOrderConfirmation } from './email';
import { money } from './format';
import { createPaymentSession, paymentMode, stripe } from './payments';
import { appUrl, getSettings } from './settings';

/** An error whose message is safe and useful to show to the person who triggered it. */
export class UserError extends Error {}

type Tx = Prisma.TransactionClient;

const lockOrder = async (tx: Tx, id: string) => {
  await tx.$queryRaw`SELECT 1 FROM "Order" WHERE "id" = ${id} FOR UPDATE`;
  return tx.order.findUniqueOrThrow({ where: { id }, include: { items: true } });
};

/** Releases an unpaid order's stock, discount use and gift card balance. Safe to call twice. */
export async function voidOrder(orderId: string, reason: string) {
  await db.$transaction(async (tx) => {
    const order = await lockOrder(tx, orderId);
    if (order.paymentStatus !== 'PENDING') return;
    await tx.order.update({
      where: { id: orderId },
      data: { paymentStatus: 'VOIDED', cancelledAt: new Date(), events: { create: { message: reason } } },
    });
    await restock(tx, order.items.map((item) => ({ item, quantity: item.quantity })));
    if (order.discountId) await tx.discount.update({ where: { id: order.discountId }, data: { usageCount: { decrement: 1 } } });
    if (order.giftCardId) await tx.giftCard.update({ where: { id: order.giftCardId }, data: { balance: { increment: order.giftCardTotal } } });
  });
}

async function restock(tx: Tx, entries: { item: OrderItem; quantity: number }[]) {
  const sorted = [...entries].sort((a, b) => a.item.variantId.localeCompare(b.item.variantId));
  for (const { item, quantity } of sorted) {
    if (item.stockReserved && quantity > 0) {
      await tx.variant.updateMany({ where: { id: item.variantId }, data: { inventory: { increment: quantity } } });
    }
  }
}

/** Ends payment attempts left over from this cart so their stock is free for the new one. */
async function closePendingOrders(cartId: string) {
  const pending = await db.order.findMany({ where: { cartId, paymentStatus: 'PENDING' } });
  for (const order of pending) {
    if (order.stripeSessionId) {
      const session = await stripe().checkout.sessions.retrieve(order.stripeSessionId);
      if (session.status === 'complete') return order;
      if (session.status === 'open') await stripe().checkout.sessions.expire(session.id);
    }
    await voidOrder(order.id, 'Replaced by a newer checkout');
  }
  return null;
}

/** Turns a cart into an order and returns the URL the shopper should go to next. */
export async function placeOrder(cartId: string): Promise<string> {
  const mode = paymentMode();
  const alreadyPaid = await closePendingOrders(cartId);
  if (alreadyPaid) return `/orders/${alreadyPaid.token}?placed=1`;
  const { currency } = await getSettings();

  const { order, amountDue } = await db.$transaction(async (tx) => {
    // Serialises double-clicks: the second request waits here, then finds the pending order or an empty cart.
    await tx.$queryRaw`SELECT 1 FROM "Cart" WHERE "id" = ${cartId} FOR UPDATE`;
    const cart = await loadCart(tx, cartId);
    if (!cart.items.length) throw new UserError('Your cart is empty.');
    if (await tx.order.count({ where: { cartId, paymentStatus: 'PENDING' } })) {
      throw new UserError('This order is already being placed. Give it a moment.');
    }

    const quote = await quoteCart(tx, cart);
    if (quote.problems.length) throw new UserError(quote.problems.join(' '));
    if (!cart.email || !quote.address) throw new UserError('Enter your contact and address details first.');
    if (quote.needsShipping && !quote.rate) throw new UserError('We do not ship to this address.');
    if (cart.discountCode && !quote.discount) throw new UserError('Your discount code no longer applies. Remove it to continue.');
    if (cart.giftCardCode && !quote.giftCard) throw new UserError('Your gift card can no longer be used. Remove it to continue.');
    if (quote.amountDue > 0 && mode === 'none') throw new UserError('This store is not set up to take payments yet.');

    const sorted = [...cart.items].sort((a, b) => a.variantId.localeCompare(b.variantId));
    for (const { variant, quantity } of sorted) {
      if (!variant.trackInventory) continue;
      const { count } = await tx.variant.updateMany({
        where: { id: variant.id, ...(variant.allowBackorder ? {} : { inventory: { gte: quantity } }) },
        data: { inventory: { decrement: quantity } },
      });
      if (!count) throw new UserError(`${variant.product.title} just sold out in that quantity.`);
    }
    if (quote.discount) {
      const used = await tx.$executeRaw`
        UPDATE "Discount" SET "usageCount" = "usageCount" + 1
        WHERE "id" = ${quote.discount.id} AND ("usageLimit" IS NULL OR "usageCount" < "usageLimit")`;
      if (!used) throw new UserError('This discount code has been fully used.');
    }
    if (quote.giftCard) {
      const { count } = await tx.giftCard.updateMany({
        where: { id: quote.giftCard.id, balance: { gte: quote.giftCardTotal } },
        data: { balance: { decrement: quote.giftCardTotal } },
      });
      if (!count) throw new UserError('This gift card balance has changed. Try again.');
    }

    const order = await tx.order.create({
      include: { items: true },
      data: {
        token: newToken(),
        cartId,
        userId: cart.userId,
        email: cart.email,
        currency,
        subtotal: quote.subtotal,
        discountTotal: quote.discountTotal,
        shippingTotal: quote.shippingTotal,
        taxTotal: quote.taxTotal,
        total: quote.total,
        giftCardTotal: quote.giftCardTotal,
        discountCode: quote.discount?.code,
        discountId: quote.discount?.id,
        giftCardId: quote.giftCard?.id,
        shippingMethod: quote.rate?.name ?? '',
        shippingAddress: quote.address,
        items: {
          create: cart.items.map(({ variant, quantity }) => ({
            productId: variant.productId,
            variantId: variant.id,
            title: variant.product.title,
            variantTitle: variant.options.length ? variant.title : '',
            sku: variant.sku ?? '',
            imageUrl: variant.imageUrl ?? variant.product.images[0]?.url,
            price: variant.price,
            quantity,
            requiresShipping: variant.product.requiresShipping,
            stockReserved: variant.trackInventory,
          })),
        },
        events: { create: { message: 'Order placed', actor: 'Customer' } },
      },
    });
    return { order, amountDue: quote.amountDue };
  });

  if (amountDue === 0 || mode === 'test') {
    await markPaid(order.id, { method: amountDue === 0 ? (order.giftCardTotal ? 'Gift card' : 'No payment needed') : 'Test payment' });
    return `/orders/${order.token}?placed=1`;
  }

  try {
    const session = await createPaymentSession(order);
    await db.order.update({ where: { id: order.id }, data: { stripeSessionId: session.id } });
    return session.url!;
  } catch (error) {
    console.error('Could not start payment', error);
    await voidOrder(order.id, 'Payment could not be started');
    throw new UserError('We could not start the payment. You have not been charged. Please try again.');
  }
}

/** Idempotent: Stripe may deliver the same event more than once. */
export async function markPaid(orderId: string, payment: { method: string; paymentIntentId?: string }) {
  const paid = await db.$transaction(async (tx) => {
    const order = await lockOrder(tx, orderId);
    if (order.paymentStatus === 'VOIDED') {
      await tx.orderEvent.create({
        data: { orderId, message: `Payment ${payment.paymentIntentId ?? ''} arrived after this order was voided. Refund it in Stripe.` },
      });
      return false;
    }
    if (order.paymentStatus !== 'PENDING') return false;
    await tx.order.update({
      where: { id: orderId },
      data: {
        paymentStatus: 'PAID',
        paidAt: new Date(),
        paymentMethod: payment.method,
        paymentIntentId: payment.paymentIntentId,
        fulfillmentStatus: order.items.some((i) => i.requiresShipping) ? 'UNFULFILLED' : 'FULFILLED',
        events: { create: { message: `Paid: ${payment.method}` } },
      },
    });
    if (order.cartId) {
      await tx.cartItem.deleteMany({ where: { cartId: order.cartId, variantId: { in: order.items.map((i) => i.variantId) } } });
      await tx.cart.update({ where: { id: order.cartId }, data: { discountCode: null, giftCardCode: null, recoverySentAt: null } });
    }
    return true;
  });
  if (paid) await sendOrderConfirmation(orderId);
}

/** Units still to ship. Refunded units are assumed to be ones that had not shipped, as far as possible. */
export const unshipped = (item: Pick<OrderItem, 'requiresShipping' | 'quantity' | 'fulfilledQty' | 'refundedQty'>) =>
  item.requiresShipping ? Math.max(0, item.quantity - item.fulfilledQty - item.refundedQty) : 0;

function fulfillmentStatusOf(items: OrderItem[]): FulfillmentStatus {
  if (items.every((i) => unshipped(i) === 0)) return 'FULFILLED';
  return items.some((i) => i.fulfilledQty > 0) ? 'PARTIAL' : 'UNFULFILLED';
}

export async function fulfillOrder(
  orderId: string,
  input: { quantities: Record<string, number>; carrier: string; trackingNumber: string; trackingUrl: string },
  actor: string,
) {
  const order = await db.$transaction(async (tx) => {
    const order = await lockOrder(tx, orderId);
    if (order.cancelledAt || !order.paidAt) throw new UserError('Only paid, open orders can be fulfilled.');
    const shipping = order.items.map((item) => ({ item, quantity: input.quantities[item.id] ?? 0 })).filter((s) => s.quantity > 0);
    if (!shipping.length) throw new UserError('Choose at least one item to fulfil.');
    for (const { item, quantity } of shipping) {
      if (quantity > unshipped(item)) throw new UserError(`Only ${unshipped(item)} of ${item.title} left to fulfil.`);
      await tx.orderItem.update({ where: { id: item.id }, data: { fulfilledQty: { increment: quantity } } });
    }
    await tx.fulfillment.create({
      data: {
        orderId,
        carrier: input.carrier,
        trackingNumber: input.trackingNumber,
        trackingUrl: input.trackingUrl,
        items: { create: shipping.map(({ item, quantity }) => ({ orderItemId: item.id, quantity })) },
      },
    });
    const units = shipping.reduce((sum, s) => sum + s.quantity, 0);
    return tx.order.update({
      where: { id: orderId },
      data: {
        fulfillmentStatus: fulfillmentStatusOf(await tx.orderItem.findMany({ where: { orderId } })),
        events: { create: { message: `Fulfilled ${units} item(s)${input.trackingNumber ? `, tracking ${input.trackingNumber}` : ''}`, actor } },
      },
    });
  });
  await sendEmail({
    to: order.email,
    subject: `Order #${order.number} is on its way`,
    paragraphs: [
      'Good news: items from your order have shipped.',
      ...(input.trackingNumber ? [`${input.carrier || 'Carrier'} tracking number: ${input.trackingNumber}`] : []),
    ],
    button: input.trackingUrl
      ? { label: 'Track your package', url: input.trackingUrl }
      : { label: 'View your order', url: `${appUrl()}/orders/${order.token}` },
  });
}

export const refundable = (order: Pick<Order, 'paidAt' | 'total' | 'refundedTotal'>) => (order.paidAt ? order.total - order.refundedTotal : 0);

export async function refundOrder(
  orderId: string,
  input: { amount: number; quantities: Record<string, number>; restock: boolean; reason: string; cancel?: boolean },
  actor: string,
) {
  // Claim the money first, under a lock, so two refunds can never exceed the order total.
  const { order, refund } = await db.$transaction(async (tx) => {
    const order = await lockOrder(tx, orderId);
    if (input.amount < 0 || input.amount > refundable(order)) {
      throw new UserError(`You can refund up to ${money(refundable(order), order.currency)}.`);
    }
    for (const item of order.items) {
      const quantity = input.quantities[item.id] ?? 0;
      if (quantity > item.quantity - item.refundedQty) throw new UserError(`Too many units of ${item.title}.`);
    }
    const earlier = await tx.refund.aggregate({ where: { orderId, status: { not: 'FAILED' } }, _sum: { toPayment: true } });
    const paymentLeft = order.total - order.giftCardTotal - (earlier._sum.toPayment ?? 0);
    const toPayment = Math.min(input.amount, paymentLeft);
    const refund = await tx.refund.create({
      data: { orderId, amount: input.amount, toPayment, toGiftCard: input.amount - toPayment, reason: input.reason },
    });
    await tx.order.update({ where: { id: orderId }, data: { refundedTotal: { increment: input.amount } } });
    return { order, refund };
  });

  let stripeRefundId: string | undefined;
  if (refund.toPayment > 0 && order.paymentIntentId) {
    try {
      const result = await stripe().refunds.create(
        { payment_intent: order.paymentIntentId, amount: refund.toPayment, metadata: { orderId } },
        { idempotencyKey: refund.id },
      );
      stripeRefundId = result.id;
    } catch (error) {
      console.error('Refund failed', error);
      await db.$transaction([
        db.refund.update({ where: { id: refund.id }, data: { status: 'FAILED' } }),
        db.order.update({ where: { id: orderId }, data: { refundedTotal: { decrement: input.amount } } }),
      ]);
      throw new UserError(`Stripe did not accept the refund: ${error instanceof Error ? error.message : 'unknown error'}`);
    }
  }

  await db.$transaction(async (tx) => {
    const current = await lockOrder(tx, orderId);
    await tx.refund.update({ where: { id: refund.id }, data: { status: 'SUCCEEDED', stripeRefundId } });
    const returned = current.items.map((item) => ({ item, quantity: input.quantities[item.id] ?? 0 })).filter((r) => r.quantity > 0);
    for (const { item, quantity } of returned) {
      await tx.orderItem.update({ where: { id: item.id }, data: { refundedQty: { increment: quantity } } });
    }
    if (input.restock) await restock(tx, returned);
    if (refund.toGiftCard && order.giftCardId) {
      await tx.giftCard.update({ where: { id: order.giftCardId }, data: { balance: { increment: refund.toGiftCard } } });
    }
    await tx.order.update({
      where: { id: orderId },
      data: {
        paymentStatus: current.refundedTotal >= current.total ? 'REFUNDED' : current.refundedTotal > 0 ? 'PARTIALLY_REFUNDED' : current.paymentStatus,
        ...(input.cancel
          ? { cancelledAt: new Date() }
          : { fulfillmentStatus: fulfillmentStatusOf(await tx.orderItem.findMany({ where: { orderId } })) }),
        events: {
          create: {
            message: `${input.cancel ? 'Cancelled and refunded' : 'Refunded'} ${money(input.amount, order.currency)}${input.reason ? `: ${input.reason}` : ''}`,
            actor,
          },
        },
      },
    });
  });

  await sendEmail({
    to: order.email,
    subject: input.cancel ? `Order #${order.number} was cancelled` : `Refund for order #${order.number}`,
    paragraphs: [
      ...(input.cancel ? ['Your order has been cancelled.'] : []),
      `We have refunded ${money(input.amount, order.currency)}. Card refunds usually take 5 to 10 days to appear.`,
    ],
  });
}

export async function cancelOrder(orderId: string, reason: string, actor: string) {
  const order = await db.order.findUniqueOrThrow({ where: { id: orderId }, include: { items: true } });
  if (order.cancelledAt) throw new UserError('This order is already cancelled.');
  if (!order.paidAt) {
    if (order.stripeSessionId) await stripe().checkout.sessions.expire(order.stripeSessionId);
    return voidOrder(orderId, `Cancelled by ${actor}`);
  }
  if (order.items.some((i) => i.fulfilledQty > 0)) throw new UserError('Items have already shipped. Issue a refund instead.');
  await refundOrder(
    orderId,
    {
      amount: refundable(order),
      quantities: Object.fromEntries(order.items.map((i) => [i.id, i.quantity - i.refundedQty])),
      restock: true,
      reason,
      cancel: true,
    },
    actor,
  );
}
