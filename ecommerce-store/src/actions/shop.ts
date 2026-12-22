'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { attempt, fields, text, type FormState } from '@/lib/action';
import { getUser, requireUser } from '@/lib/auth';
import { addressSchema, getCart, getOrCreateCart, MAX_LINE_QUANTITY, stockLimit } from '@/lib/cart';
import { db } from '@/lib/db';
import { sendEmail } from '@/lib/email';
import { UserError } from '@/lib/errors';
import { placeOrder } from '@/lib/orders';
import { allow, clientIp } from '@/lib/rate-limit';
import { getSettings } from '@/lib/settings';

const email = z.email('Enter a valid email address').max(200).toLowerCase();
const refresh = () => revalidatePath('/', 'layout');

async function limit(action: string, max: number, minutes: number) {
  if (!(await allow(`${action}:${await clientIp()}`, max, minutes))) throw new UserError('Too many attempts. Please try again later.');
}

async function requireCart() {
  const cart = await getCart();
  if (!cart) throw new UserError('Your cart is empty.');
  return cart;
}

export async function addToCart(_: FormState, form: FormData) {
  return attempt(async () => {
    const quantity = z.coerce.number().int().min(1).max(MAX_LINE_QUANTITY).parse(form.get('quantity') ?? 1);
    const variant = await db.variant.findUnique({ where: { id: text(form, 'variantId') }, include: { product: true } });
    if (!variant || variant.product.status !== 'ACTIVE') throw new UserError('This product is no longer available.');
    const cart = await getOrCreateCart();
    const inCart = cart.items.find((i) => i.variantId === variant.id)?.quantity ?? 0;
    const max = Math.min(stockLimit(variant), MAX_LINE_QUANTITY);
    if (inCart + quantity > max) {
      throw new UserError(inCart ? `You already have ${inCart} in your cart, and only ${max} are available.` : `Only ${max} available.`);
    }
    await db.cartItem.upsert({
      where: { cartId_variantId: { cartId: cart.id, variantId: variant.id } },
      create: { cartId: cart.id, variantId: variant.id, quantity },
      update: { quantity: { increment: quantity } },
    });
    await db.cart.update({ where: { id: cart.id }, data: { updatedAt: new Date() } });
    refresh();
    return 'Added to your cart.';
  });
}

export async function setQuantity(_: FormState, form: FormData) {
  return attempt(async () => {
    const cart = await requireCart();
    const quantity = z.coerce.number().int().min(0).max(MAX_LINE_QUANTITY).parse(form.get('remove') ? 0 : form.get('quantity'));
    const item = cart.items.find((i) => i.id === form.get('itemId'));
    if (!item) return;
    if (quantity === 0) await db.cartItem.deleteMany({ where: { id: item.id } });
    else {
      if (quantity > item.quantity && quantity > stockLimit(item.variant)) throw new UserError(`Only ${stockLimit(item.variant)} available.`);
      await db.cartItem.update({ where: { id: item.id }, data: { quantity } });
    }
    refresh();
  });
}

export async function saveContact(_: FormState, form: FormData) {
  return attempt(async () => {
    const cart = await requireCart();
    const contact = email.parse(text(form, 'email'));
    const address = addressSchema.parse(fields(form));
    await db.cart.update({ where: { id: cart.id }, data: { email: contact, address } });
    if (form.get('subscribe')) await db.subscriber.upsert({ where: { email: contact }, create: { email: contact }, update: {} });
    const user = await getUser();
    if (user && !(await db.address.count({ where: { userId: user.id } }))) {
      await db.address.create({ data: { ...address, userId: user.id, isDefault: true } });
    }
    redirect('/checkout/payment');
  });
}

export async function chooseRate(_: FormState, form: FormData) {
  return attempt(async () => {
    const cart = await requireCart();
    const rate = await db.shippingRate.findUnique({ where: { id: text(form, 'rateId') } });
    if (rate) await db.cart.update({ where: { id: cart.id }, data: { shippingRateId: rate.id } });
    refresh();
  });
}

/** One box for both kinds of code, so shoppers do not need to know which they have. */
export async function applyCode(_: FormState, form: FormData) {
  return attempt(async () => {
    const cart = await requireCart();
    await limit('code', 20, 15);
    const code = text(form, 'code').toUpperCase();
    if (!code) throw new UserError('Enter a code.');
    if (await db.giftCard.findUnique({ where: { code } })) await db.cart.update({ where: { id: cart.id }, data: { giftCardCode: code } });
    else if (await db.discount.findUnique({ where: { code } })) await db.cart.update({ where: { id: cart.id }, data: { discountCode: code } });
    else throw new UserError('We do not recognize that code.');
    refresh();
  });
}

export async function removeCode(_: FormState, form: FormData) {
  return attempt(async () => {
    const cart = await requireCart();
    await db.cart.update({ where: { id: cart.id }, data: form.get('kind') === 'gift' ? { giftCardCode: null } : { discountCode: null } });
    refresh();
  });
}

export async function checkout(): Promise<FormState> {
  return attempt(async () => {
    const cart = await requireCart();
    const url = await placeOrder(cart.id);
    refresh();
    redirect(url);
  });
}

export async function toggleWishlist(_: FormState, form: FormData) {
  return attempt(async () => {
    const productId = text(form, 'productId');
    const product = await db.product.findUnique({ where: { id: productId } });
    if (!product) return;
    const user = await requireUser(`/products/${product.handle}`);
    const { count } = await db.wishlistItem.deleteMany({ where: { userId: user.id, productId } });
    if (!count) await db.wishlistItem.create({ data: { userId: user.id, productId } });
    refresh();
  });
}

export async function submitReview(_: FormState, form: FormData) {
  return attempt(async () => {
    const productId = text(form, 'productId');
    const user = await requireUser();
    const review = z
      .object({ rating: z.coerce.number().int().min(1, 'Choose a rating').max(5), title: z.string().trim().max(120), body: z.string().trim().min(1, 'Write a few words').max(4000) })
      .parse({ rating: form.get('rating') ?? 0, title: form.get('title'), body: form.get('body') });
    const verified = (await db.order.count({ where: { userId: user.id, paidAt: { not: null }, items: { some: { productId } } } })) > 0;
    const data = { ...review, verified, status: 'PENDING' as const };
    await db.review.upsert({ where: { productId_userId: { productId, userId: user.id } }, create: { ...data, productId, userId: user.id }, update: data });
    return 'Thank you. Your review will appear once we have checked it.';
  });
}

export async function subscribe(_: FormState, form: FormData) {
  return attempt(async () => {
    const address = email.parse(text(form, 'email'));
    await limit('subscribe', 10, 60);
    await db.subscriber.upsert({ where: { email: address }, create: { email: address }, update: {} });
    return 'You are on the list.';
  });
}

export async function sendContactMessage(_: FormState, form: FormData) {
  return attempt(async () => {
    const message = z
      .object({ name: z.string().trim().min(1, 'Enter your name').max(100), email, message: z.string().trim().min(5, 'Write a message').max(5000) })
      .parse(fields(form));
    await limit('contact', 5, 60);
    await db.contactMessage.create({ data: message });
    const { contactEmail } = await getSettings();
    if (contactEmail) await sendEmail({ to: contactEmail, replyTo: message.email, subject: `Message from ${message.name}`, paragraphs: [message.message, `Reply to ${message.email}`] });
    return 'Message sent. We will reply by email.';
  });
}
