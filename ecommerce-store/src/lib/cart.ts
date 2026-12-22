import type { Prisma, Variant } from '@prisma/client';
import { cookies } from 'next/headers';
import { cache } from 'react';
import { z } from 'zod';
import { cookieOptions, getUser, newToken } from './auth';
import { COUNTRY_CODES, REGIONS } from './countries';
import { db, type Db } from './db';
import { computeTotals, discountPerLine, subtotalOf, type DiscountRule } from './pricing';

const COOKIE = 'cart';
const CART_DAYS = 60;
export const MAX_LINE_QUANTITY = 99;

export const addressSchema = z.object({
  name: z.string().trim().min(1, 'Enter a name').max(100),
  line1: z.string().trim().min(1, 'Enter a street address').max(200),
  line2: z.string().trim().max(200).default(''),
  city: z.string().trim().min(1, 'Enter a city').max(100),
  state: z.string().trim().max(50).default(''),
  zip: z.string().trim().min(1, 'Enter a postal code').max(20),
  country: z.string().refine((c) => COUNTRY_CODES.has(c), 'Choose a country'),
  phone: z.string().trim().max(30).default(''),
}).refine((a) => !REGIONS[a.country] || REGIONS[a.country].some(([code]) => code === a.state), 'Choose a state or province');
export type AddressData = z.infer<typeof addressSchema>;

const cartInclude = {
  items: { orderBy: { id: 'asc' }, include: { variant: { include: { product: { include: { images: { orderBy: { position: 'asc' }, take: 1 } } } } } } },
} satisfies Prisma.CartInclude;

export type FullCart = Prisma.CartGetPayload<{ include: typeof cartInclude }>;

export const getCart = cache(async () => {
  const token = (await cookies()).get(COOKIE)?.value;
  return token ? db.cart.findUnique({ where: { token }, include: cartInclude }) : null;
});

export const loadCart = (client: Db, id: string) => client.cart.findUniqueOrThrow({ where: { id }, include: cartInclude });

export async function useCartToken(token: string) {
  (await cookies()).set(COOKIE, token, cookieOptions(CART_DAYS));
}

/** Carts hold an email and address, so signing out must not leave one behind on a shared computer. It returns at the next sign-in. */
export async function forgetCart() {
  (await cookies()).delete(COOKIE);
}

/** Only callable from actions and route handlers, because it may set a cookie. */
export async function getOrCreateCart() {
  const existing = await getCart();
  if (existing) return existing;
  const user = await getUser();
  const cart = await db.cart.create({ data: { token: newToken(), userId: user?.id, email: user?.email }, include: cartInclude });
  await useCartToken(cart.token);
  return cart;
}

/** On sign-in, keep the cart in this browser; if it is empty, bring back the shopper's last one. */
export async function attachCartToUser(user: { id: string; email: string }) {
  const current = await getCart();
  if (current?.items.length) {
    await db.cart.update({ where: { id: current.id }, data: { userId: user.id, email: current.email ?? user.email } });
    return;
  }
  const previous = await db.cart.findFirst({ where: { userId: user.id, items: { some: {} } }, orderBy: { updatedAt: 'desc' } });
  if (previous) await useCartToken(previous.token);
}

export function stockLimit(variant: Pick<Variant, 'trackInventory' | 'allowBackorder' | 'inventory'>) {
  return variant.trackInventory && !variant.allowBackorder ? Math.max(0, variant.inventory) : MAX_LINE_QUANTITY;
}

export const collectionProductsWhere = (collection: { id: string; autoTag: string | null }): Prisma.ProductWhereInput => ({
  OR: [
    { collections: { some: { collectionId: collection.id } } },
    ...(collection.autoTag ? [{ tags: { has: collection.autoTag } }] : []),
  ],
});

async function resolveDiscount(client: Db, cart: FullCart, subtotal: number) {
  if (!cart.discountCode) return { rule: null, discount: null, error: null };
  const fail = (error: string) => ({ rule: null, discount: null, error });

  const discount = await client.discount.findUnique({ where: { code: cart.discountCode }, include: { collection: true } });
  const now = new Date();
  if (!discount || !discount.active || discount.startsAt > now) return fail('This discount code is not valid.');
  if (discount.endsAt && discount.endsAt < now) return fail('This discount code has expired.');
  if (discount.usageLimit != null && discount.usageCount >= discount.usageLimit) return fail('This discount code has been fully used.');
  if (subtotal < discount.minSubtotal) return fail(`MIN:${discount.minSubtotal}`);
  if (discount.oncePerCustomer && cart.email) {
    const used = await client.order.count({
      where: { discountId: discount.id, email: cart.email, paymentStatus: { not: 'VOIDED' }, cartId: { not: cart.id } },
    });
    const usedThisCart = await client.order.count({ where: { discountId: discount.id, email: cart.email, cartId: cart.id, paidAt: { not: null } } });
    if (used + usedThisCart > 0) return fail('You have already used this discount code.');
  }

  const rule: DiscountRule = { type: discount.type, value: discount.value };
  if (discount.collection) {
    const matches = await client.product.findMany({
      where: { AND: [{ id: { in: cart.items.map((i) => i.variant.productId) } }, collectionProductsWhere(discount.collection)] },
      select: { id: true },
    });
    if (!matches.length) return fail(`This code only applies to ${discount.collection.title}.`);
    rule.productIds = new Set(matches.map((p) => p.id));
  }
  return { rule, discount, error: null };
}

/** The single source of truth for what a cart costs. The browser never supplies a price. */
export async function quoteCart(client: Db, cart: FullCart) {
  const address = cart.address as AddressData | null;
  const lines = cart.items.map(({ variant, quantity }) => ({
    productId: variant.productId,
    unitPrice: variant.price,
    quantity,
    taxable: variant.product.taxable,
  }));
  const subtotal = subtotalOf(lines);

  const problems = cart.items.flatMap(({ variant, quantity }) => {
    if (variant.product.status !== 'ACTIVE') return [`${variant.product.title} is no longer available.`];
    const limit = stockLimit(variant);
    if (limit === 0) return [`${variant.product.title} is sold out.`];
    return quantity > limit ? [`Only ${limit} of ${variant.product.title} left.`] : [];
  });

  const { rule, discount, error: discountError } = await resolveDiscount(client, cart, subtotal);
  const discounted = subtotal - discountPerLine(lines, rule).reduce((a, b) => a + b, 0);

  const needsShipping = cart.items.some((i) => i.variant.product.requiresShipping);
  const grams = cart.items.reduce((sum, i) => sum + (i.variant.product.requiresShipping ? i.variant.weightGrams * i.quantity : 0), 0);
  let rates: Prisma.ShippingRateGetPayload<object>[] = [];
  if (needsShipping && address) {
    const zones = await client.shippingZone.findMany({ include: { rates: { orderBy: { price: 'asc' } } } });
    const zone = zones.find((z) => z.countries.includes(address.country)) ?? zones.find((z) => z.countries.includes('*'));
    rates = (zone?.rates ?? []).filter(
      (r) => discounted >= r.minSubtotal && (r.maxSubtotal == null || discounted <= r.maxSubtotal) && (r.maxGrams == null || grams <= r.maxGrams),
    );
  }
  const rate = rates.find((r) => r.id === cart.shippingRateId) ?? rates[0] ?? null;

  const taxRates = address ? await client.taxRate.findMany({ where: { country: address.country } }) : [];
  const state = address?.state.toUpperCase();
  const tax = taxRates.find((t) => t.state && t.state.toUpperCase() === state) ?? taxRates.find((t) => !t.state) ?? null;

  let giftCard = null;
  let giftCardError = null;
  if (cart.giftCardCode) {
    giftCard = await client.giftCard.findUnique({ where: { code: cart.giftCardCode } });
    if (!giftCard || !giftCard.active || (giftCard.expiresAt && giftCard.expiresAt < new Date())) giftCardError = 'This gift card is not valid.';
    else if (giftCard.balance === 0) giftCardError = 'This gift card has no balance left.';
    if (giftCardError) giftCard = null;
  }

  return {
    lines,
    problems,
    address,
    needsShipping,
    rates,
    rate,
    discount,
    discountError,
    giftCard,
    giftCardError,
    ...computeTotals({ lines, discount: rule, shipping: rate?.price ?? 0, tax, giftCardBalance: giftCard?.balance }),
  };
}

export type Quote = Awaited<ReturnType<typeof quoteCart>>;
export const cartCount = (cart: FullCart | null) => cart?.items.reduce((sum, i) => sum + i.quantity, 0) ?? 0;
