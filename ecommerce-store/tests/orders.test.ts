import { beforeEach, describe, expect, it } from 'vitest';
import { loadCart, quoteCart } from '@/lib/cart';
import { db } from '@/lib/db';
import { cancelOrder, fulfillOrder, markPaid, placeOrder, refundOrder, voidOrder } from '@/lib/orders';

const address = { name: 'A', line1: '1 St', line2: '', city: 'X', state: 'CA', zip: '1', country: 'US', phone: '' };
let n = 0;

async function product(inventory: number, price = 2000) {
  const p = await db.product.create({
    data: { handle: `p${++n}`, title: `P${n}`, status: 'ACTIVE', variants: { create: { price, inventory } } },
    include: { variants: true },
  });
  return p.variants[0];
}

const cartWith = (variantId: string, quantity: number, extra: object = {}) =>
  db.cart.create({ data: { token: `t${++n}`, email: `c${n}@example.com`, address, items: { create: { variantId, quantity } }, ...extra } });

const stock = async (id: string) => (await db.variant.findUniqueOrThrow({ where: { id } })).inventory;
const latestOrder = () => db.order.findFirstOrThrow({ orderBy: { number: 'desc' }, include: { items: true } });

beforeEach(async () => {
  await db.$executeRaw`TRUNCATE "Order", "Cart", "Product", "Discount", "GiftCard", "ShippingZone", "TaxRate", "EmailLog", "Collection" CASCADE`;
  await db.shippingZone.create({ data: { name: 'US', countries: ['US'], rates: { create: { name: 'Standard', price: 500 } } } });
});

describe('placing orders', () => {
  it('charges the catalog price, takes stock and empties the cart', async () => {
    const variant = await product(5);
    const cart = await cartWith(variant.id, 2);
    await placeOrder(cart.id);
    expect(await latestOrder()).toMatchObject({ subtotal: 4000, shippingTotal: 500, total: 4500, paymentStatus: 'PAID' });
    expect(await stock(variant.id)).toBe(3);
    expect((await loadCart(db, cart.id)).items).toHaveLength(0);
  });

  it('does not oversell the last unit to simultaneous shoppers', async () => {
    const variant = await product(1);
    const carts = await Promise.all([1, 2, 3, 4, 5].map(() => cartWith(variant.id, 1)));
    const results = await Promise.allSettled(carts.map((c) => placeOrder(c.id)));
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(await stock(variant.id)).toBe(0);
  });

  it('creates one order when the button is double-clicked', async () => {
    const variant = await product(10);
    const cart = await cartWith(variant.id, 1);
    await Promise.allSettled([placeOrder(cart.id), placeOrder(cart.id)]);
    expect(await db.order.count({ where: { paymentStatus: 'PAID' } })).toBe(1);
    expect(await stock(variant.id)).toBe(9);
  });

  it('respects the discount usage limit under concurrency', async () => {
    const variant = await product(10);
    await db.discount.create({ data: { code: 'ONE', type: 'PERCENTAGE', value: 10, usageLimit: 1 } });
    const carts = await Promise.all([1, 2, 3].map(() => cartWith(variant.id, 1, { discountCode: 'ONE' })));
    const results = await Promise.allSettled(carts.map((c) => placeOrder(c.id)));
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
  });

  it('enforces once-per-customer codes', async () => {
    const variant = await product(10);
    await db.discount.create({ data: { code: 'HI', type: 'FIXED', value: 500, oncePerCustomer: true } });
    await placeOrder((await cartWith(variant.id, 1, { discountCode: 'HI', email: 'same@example.com' })).id);
    const second = await cartWith(variant.id, 1, { discountCode: 'HI', email: 'same@example.com' });
    await expect(placeOrder(second.id)).rejects.toThrow(/discount/i);
  });

  it('refuses addresses no zone covers', async () => {
    const cart = await cartWith((await product(1)).id, 1, { address: { ...address, country: 'FR' } });
    await expect(placeOrder(cart.id)).rejects.toThrow(/ship/);
  });

  it('prefers a state tax rate over the country rate', async () => {
    await db.taxRate.createMany({ data: [{ name: 'US', country: 'US', rateBps: 100 }, { name: 'CA', country: 'US', state: 'CA', rateBps: 1000 }] });
    const cart = await cartWith((await product(1)).id, 1);
    expect((await quoteCart(db, await loadCart(db, cart.id))).taxTotal).toBe(200);
  });
});

describe('after the order', () => {
  it('voiding an unpaid order returns stock, code use and gift card balance exactly once', async () => {
    const variant = await product(3);
    const discount = await db.discount.create({ data: { code: 'X', type: 'FIXED', value: 100, usageCount: 1 } });
    const card = await db.giftCard.create({ data: { code: 'G', initialBalance: 1000, balance: 400 } });
    const order = await db.order.create({
      data: {
        token: 'v', email: 'a@b.c', currency: 'USD', subtotal: 2000, total: 1900, giftCardTotal: 600, shippingAddress: address,
        discountId: discount.id, giftCardId: card.id,
        items: { create: { productId: 'x', variantId: variant.id, title: 'P', price: 2000, quantity: 2, stockReserved: true } },
      },
    });
    await Promise.all([voidOrder(order.id, 'x'), voidOrder(order.id, 'x')]);
    expect(await stock(variant.id)).toBe(5);
    expect((await db.discount.findUniqueOrThrow({ where: { id: discount.id } })).usageCount).toBe(0);
    expect((await db.giftCard.findUniqueOrThrow({ where: { id: card.id } })).balance).toBe(1000);

    await markPaid(order.id, { method: 'Card' });
    expect((await latestOrder()).paymentStatus).toBe('VOIDED');
  });

  it('refunds card money first, then the gift card, and never more than was paid', async () => {
    const variant = await product(5);
    const card = await db.giftCard.create({ data: { code: 'G2', initialBalance: 1000, balance: 1000 } });
    await placeOrder((await cartWith(variant.id, 1, { giftCardCode: 'G2' })).id);
    const order = await latestOrder();
    const refund = (amount: number) => refundOrder(order.id, { amount, quantities: {}, restock: false, reason: '' }, 'T');
    const results = await Promise.allSettled([refund(2000), refund(2000)]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    await refund(500);
    expect((await latestOrder()).paymentStatus).toBe('REFUNDED');
    expect((await db.giftCard.findUniqueOrThrow({ where: { id: card.id } })).balance).toBe(1000);
  });

  it('tracks partial fulfilment and blocks shipping too many', async () => {
    await placeOrder((await cartWith((await product(5)).id, 3)).id);
    const order = await latestOrder();
    const ship = (q: number) => fulfillOrder(order.id, { quantities: { [order.items[0].id]: q }, carrier: '', trackingNumber: '', trackingUrl: '' }, 'T');
    await ship(1);
    expect((await latestOrder()).fulfillmentStatus).toBe('PARTIAL');
    await expect(ship(3)).rejects.toThrow(/Only 2/);
    await ship(2);
    expect((await latestOrder()).fulfillmentStatus).toBe('FULFILLED');
  });

  it('cancelling a paid order refunds everything and restocks', async () => {
    const variant = await product(5);
    await placeOrder((await cartWith(variant.id, 2)).id);
    const order = await latestOrder();
    await cancelOrder(order.id, 'Changed mind', 'T');
    expect(await latestOrder()).toMatchObject({ paymentStatus: 'REFUNDED', refundedTotal: 4500 });
    expect(await stock(variant.id)).toBe(5);
  });
});
