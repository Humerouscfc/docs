'use server';

import { randomInt } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { attempt, fields, text, type FormState } from '@/lib/action';
import { requireOwner, requireStaff } from '@/lib/auth';
import { COUNTRY_CODES, REGIONS } from '@/lib/countries';
import { db } from '@/lib/db';
import { sendEmail, sendOrderConfirmation } from '@/lib/email';
import { UserError } from '@/lib/errors';
import { CURRENCIES, money, parseMoney, slugify } from '@/lib/format';
import { cancelOrder, fulfillOrder, refundOrder } from '@/lib/orders';
import { importProducts } from '@/lib/product-csv';
import { imageUrl, productInput, type ProductInput } from '@/lib/product-input';
import { saveProduct } from '@/lib/products';
import { hashPassword } from '@/lib/password';
import { appUrl, getSettings } from '@/lib/settings';

const refresh = () => revalidatePath('/', 'layout');

function amount(form: FormData, name: string, label: string) {
  const cents = parseMoney(text(form, name));
  if (cents == null) throw new UserError(`${label} must be an amount like 12.50.`);
  return cents;
}
const optionalAmount = (form: FormData, name: string, label: string) => (text(form, name) ? amount(form, name, label) : null);
const optionalCount = (form: FormData, name: string, label: string) =>
  text(form, name) ? z.coerce.number(`${label} must be a number`).int().min(1, `${label} must be at least 1`).max(1_000_000).parse(text(form, name)) : null;
const optionalImage = (form: FormData, name: string) => (text(form, name) ? imageUrl.parse(text(form, name)) : null);
const optionalDate = (form: FormData, name: string) => (text(form, name) ? z.coerce.date().parse(text(form, name)) : null);

const quantities = (form: FormData) =>
  Object.fromEntries(
    [...form.entries()].filter(([key]) => key.startsWith('qty:')).map(([key, value]) => [key.slice(4), z.coerce.number().int().min(0).max(100_000).parse(value || 0)]),
  );

// Products

export async function saveProductAction(id: string | null, input: ProductInput): Promise<FormState> {
  await requireStaff();
  return attempt(async () => {
    const product = await saveProduct(id, productInput.parse(input));
    refresh();
    if (!id) redirect(`/admin/products/${product.id}?created=1`);
    return 'Saved.';
  });
}

export async function deleteProduct(_: FormState, form: FormData) {
  await requireStaff();
  return attempt(async () => {
    await db.product.deleteMany({ where: { id: text(form, 'id') } });
    refresh();
    redirect('/admin/products');
  });
}

export async function bulkProducts(_: FormState, form: FormData) {
  await requireStaff();
  return attempt(async () => {
    const ids = form.getAll('id').map(String);
    if (!ids.length) throw new UserError('Select some products first.');
    const status = z.enum(['ACTIVE', 'DRAFT', 'ARCHIVED']).parse(form.get('status'));
    const { count } = await db.product.updateMany({ where: { id: { in: ids } }, data: { status } });
    refresh();
    return `${count} updated.`;
  });
}

export async function importProductsAction(_: FormState, form: FormData) {
  await requireStaff();
  return attempt(async () => {
    const file = form.get('file');
    if (!(file instanceof File) || !file.size) throw new UserError('Choose a CSV file.');
    const { created, updated, failures } = await importProducts(await file.text());
    refresh();
    const summary = `${created} added, ${updated} updated.`;
    if (failures.length) throw new UserError(`${summary} ${failures.length} skipped. ${failures.slice(0, 10).join('. ')}`);
    return summary;
  });
}

export async function adjustInventory(_: FormState, form: FormData) {
  await requireStaff();
  return attempt(async () => {
    const change = z.coerce.number('Enter a whole number').int('Enter a whole number').min(-100_000).max(100_000).parse(text(form, 'change'));
    await db.variant.update({ where: { id: text(form, 'id') }, data: { inventory: { increment: change } } });
    refresh();
  });
}

// Collections

export async function saveCollection(_: FormState, form: FormData) {
  await requireStaff();
  return attempt(async () => {
    const id = text(form, 'id');
    const title = z.string().min(1, 'Enter a title').max(200).parse(text(form, 'title'));
    const handle = slugify(text(form, 'handle')) || slugify(title);
    const clash = await db.collection.findUnique({ where: { handle } });
    if (clash && clash.id !== id) throw new UserError('Another collection already uses that address.');
    const productIds = [...new Set(form.getAll('productId').map(String))];
    const products = { create: productIds.map((productId, position) => ({ productId, position })) };
    const data = {
      title,
      handle,
      description: text(form, 'description'),
      imageUrl: optionalImage(form, 'imageUrl'),
      position: z.coerce.number().int().catch(0).parse(text(form, 'position')),
      published: form.get('published') === 'on',
      autoTag: text(form, 'autoTag').toLowerCase() || null,
    };
    if (id) await db.collection.update({ where: { id }, data: { ...data, products: { deleteMany: {}, ...products } } });
    else await db.collection.create({ data: { ...data, products } });
    refresh();
    redirect('/admin/collections');
  });
}

export async function deleteCollection(_: FormState, form: FormData) {
  await requireStaff();
  return attempt(async () => {
    const id = text(form, 'id');
    const uses = await db.discount.count({ where: { collectionId: id } });
    if (uses) throw new UserError('A discount code depends on this collection. Change or delete the code first.');
    await db.collection.deleteMany({ where: { id } });
    refresh();
    redirect('/admin/collections');
  });
}

// Orders

export async function fulfillAction(_: FormState, form: FormData) {
  const staff = await requireStaff();
  return attempt(async () => {
    const trackingUrl = text(form, 'trackingUrl');
    if (trackingUrl && !/^https?:\/\//.test(trackingUrl)) throw new UserError('The tracking link must start with https://');
    await fulfillOrder(text(form, 'id'), { quantities: quantities(form), carrier: text(form, 'carrier'), trackingNumber: text(form, 'trackingNumber'), trackingUrl }, staff.name);
    refresh();
    return 'Marked as shipped. The customer has been emailed.';
  });
}

export async function refundAction(_: FormState, form: FormData) {
  const staff = await requireStaff();
  return attempt(async () => {
    const value = amount(form, 'amount', 'Refund');
    if (value === 0) throw new UserError('Enter an amount to refund.');
    await refundOrder(text(form, 'id'), { amount: value, quantities: quantities(form), restock: form.get('restock') === 'on', reason: text(form, 'reason') }, staff.name);
    refresh();
    return 'Refund issued.';
  });
}

export async function cancelAction(_: FormState, form: FormData) {
  const staff = await requireStaff();
  return attempt(async () => {
    await cancelOrder(text(form, 'id'), text(form, 'reason'), staff.name);
    refresh();
  });
}

export async function addOrderNote(_: FormState, form: FormData) {
  const staff = await requireStaff();
  return attempt(async () => {
    const message = z.string().min(1, 'Write a note').max(2000).parse(text(form, 'message'));
    await db.orderEvent.create({ data: { orderId: text(form, 'id'), message, actor: staff.name } });
    refresh();
  });
}

export async function resendConfirmation(_: FormState, form: FormData) {
  await requireStaff();
  return attempt(async () => {
    await sendOrderConfirmation(text(form, 'id'));
    return 'Confirmation sent again.';
  });
}

// Customers

export async function saveCustomerNote(_: FormState, form: FormData) {
  await requireStaff();
  return attempt(async () => {
    await db.user.update({ where: { id: text(form, 'id') }, data: { adminNote: text(form, 'note').slice(0, 5000) } });
    return 'Saved.';
  });
}

// Discounts and gift cards

export async function saveDiscount(_: FormState, form: FormData) {
  await requireStaff();
  return attempt(async () => {
    const id = text(form, 'id');
    const code = z.string().regex(/^[A-Z0-9_-]{2,40}$/, 'Codes use 2 to 40 letters, numbers, dashes or underscores').parse(text(form, 'code').toUpperCase());
    if (await db.giftCard.findUnique({ where: { code } })) throw new UserError('A gift card already uses that code.');
    const type = z.enum(['PERCENTAGE', 'FIXED', 'FREE_SHIPPING']).parse(form.get('type'));
    const value =
      type === 'PERCENTAGE' ? z.coerce.number('Enter a percentage').int('Use a whole percentage').min(1, 'Use 1 to 100 percent').max(100, 'Use 1 to 100 percent').parse(text(form, 'value')) : type === 'FIXED' ? amount(form, 'value', 'Value') : 0;
    const data = {
      code, type, value,
      minSubtotal: optionalAmount(form, 'minSubtotal', 'Minimum') ?? 0,
      usageLimit: optionalCount(form, 'usageLimit', 'Usage limit'),
      oncePerCustomer: form.get('oncePerCustomer') === 'on',
      active: form.get('active') === 'on',
      startsAt: optionalDate(form, 'startsAt') ?? new Date(),
      endsAt: optionalDate(form, 'endsAt'),
      collectionId: text(form, 'collectionId') || null,
    };
    if (data.endsAt && data.endsAt <= data.startsAt) throw new UserError('The end date must be after the start date.');
    if (id) await db.discount.update({ where: { id }, data });
    else await db.discount.create({ data });
    refresh();
    redirect('/admin/discounts');
  });
}

export async function deleteDiscount(_: FormState, form: FormData) {
  await requireStaff();
  return attempt(async () => {
    await db.discount.deleteMany({ where: { id: text(form, 'id') } });
    redirect('/admin/discounts');
  });
}

export async function issueGiftCard(_: FormState, form: FormData) {
  await requireStaff();
  return attempt(async () => {
    const value = amount(form, 'amount', 'Amount');
    if (value === 0) throw new UserError('Enter an amount.');
    const recipientEmail = text(form, 'email') ? z.email('Enter a valid email address').parse(text(form, 'email')) : '';
    // No 0/O or 1/I, so codes survive being read aloud.
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const code = Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => alphabet[randomInt(alphabet.length)]).join('')).join('-');
    await db.giftCard.create({ data: { code, initialBalance: value, balance: value, recipientEmail, note: text(form, 'note'), expiresAt: optionalDate(form, 'expiresAt') } });
    if (recipientEmail) {
      const { storeName, currency } = await getSettings();
      await sendEmail({
        to: recipientEmail,
        subject: `Your ${storeName} gift card`,
        paragraphs: [`Here is a gift card worth ${money(value, currency)}. Enter this code at checkout: ${code}`],
        button: { label: 'Start shopping', url: appUrl() },
      });
    }
    refresh();
    return `Created ${code}.`;
  });
}

export async function toggleGiftCard(_: FormState, form: FormData) {
  await requireStaff();
  return attempt(async () => {
    await db.giftCard.update({ where: { id: text(form, 'id') }, data: { active: form.get('active') === '1' } });
    refresh();
  });
}

// Reviews, carts, messages

export async function moderateReview(_: FormState, form: FormData) {
  await requireStaff();
  return attempt(async () => {
    await db.review.update({ where: { id: text(form, 'id') }, data: { status: z.enum(['APPROVED', 'REJECTED']).parse(form.get('status')) } });
    refresh();
  });
}

export async function sendCartReminder(_: FormState, form: FormData) {
  await requireStaff();
  return attempt(async () => {
    const cart = await db.cart.findUniqueOrThrow({ where: { id: text(form, 'id') }, include: { items: { include: { variant: { include: { product: true } } } } } });
    if (!cart.email || !cart.items.length) throw new UserError('This cart is empty now.');
    const { storeName } = await getSettings();
    await sendEmail({
      to: cart.email,
      subject: `You left something at ${storeName}`,
      paragraphs: ['Your cart is still here if you want it:', cart.items.map((i) => `${i.quantity} × ${i.variant.product.title}`).join(', ')],
      button: { label: 'Return to your cart', url: `${appUrl()}/cart/recover?token=${cart.token}` },
    });
    await db.cart.update({ where: { id: cart.id }, data: { recoverySentAt: new Date() } });
    refresh();
  });
}

export async function toggleMessage(_: FormState, form: FormData) {
  await requireStaff();
  return attempt(async () => {
    await db.contactMessage.update({ where: { id: text(form, 'id') }, data: { handled: form.get('handled') === '1' } });
    refresh();
  });
}

// Content

export async function saveContent(_: FormState, form: FormData) {
  await requireStaff();
  return attempt(async () => {
    const id = text(form, 'id');
    const kind = z.enum(['PAGE', 'POST']).parse(form.get('kind'));
    const title = z.string().min(1, 'Enter a title').max(200).parse(text(form, 'title'));
    const handle = slugify(text(form, 'handle')) || slugify(title);
    const clash = await db.content.findUnique({ where: { kind_handle: { kind, handle } } });
    if (clash && clash.id !== id) throw new UserError('Something else already uses that address.');
    const data = {
      kind, title, handle,
      excerpt: text(form, 'excerpt'),
      body: text(form, 'body'),
      imageUrl: optionalImage(form, 'imageUrl'),
      author: text(form, 'author'),
      published: form.get('published') === 'on',
      publishedAt: optionalDate(form, 'publishedAt') ?? new Date(),
      seoDescription: text(form, 'seoDescription'),
    };
    if (id) await db.content.update({ where: { id }, data });
    else await db.content.create({ data });
    refresh();
    redirect('/admin/content');
  });
}

export async function deleteContent(_: FormState, form: FormData) {
  await requireStaff();
  return attempt(async () => {
    await db.content.deleteMany({ where: { id: text(form, 'id') } });
    refresh();
    redirect('/admin/content');
  });
}

// Settings: owners only

export async function saveSettings(_: FormState, form: FormData) {
  await requireOwner();
  return attempt(async () => {
    const data = z
      .object({
        storeName: z.string().trim().min(1, 'Enter a store name').max(80),
        tagline: z.string().trim().max(200),
        contactEmail: z.union([z.literal(''), z.email('Enter a valid contact email')]),
        currency: z.enum(CURRENCIES as [string, ...string[]]),
        announcement: z.string().trim().max(200),
        heroTitle: z.string().trim().max(120),
        heroText: z.string().trim().max(300),
        accentColor: z.string().regex(/^#[0-9a-f]{6}$/i),
        lowStockThreshold: z.coerce.number().int().min(0).max(10_000),
      })
      .parse(fields(form));
    await db.settings.update({ where: { id: 1 }, data: { ...data, heroImageUrl: optionalImage(form, 'heroImageUrl') } });
    refresh();
    return 'Saved.';
  });
}

export async function saveZone(_: FormState, form: FormData) {
  await requireOwner();
  return attempt(async () => {
    const id = text(form, 'id');
    const name = z.string().min(1, 'Name the zone').max(80).parse(text(form, 'name'));
    const countries = [...new Set(form.getAll('countries').map(String))].filter((c) => c === '*' || COUNTRY_CODES.has(c));
    if (!countries.length) throw new UserError('Choose at least one country.');
    const others = await db.shippingZone.findMany({ where: { id: { not: id } } });
    const clash = others.find((z) => z.countries.some((c) => countries.includes(c)));
    if (clash) throw new UserError(`“${clash.name}” already covers one of those countries.`);
    if (id) await db.shippingZone.update({ where: { id }, data: { name, countries } });
    else await db.shippingZone.create({ data: { name, countries } });
    refresh();
    return 'Saved.';
  });
}

export async function deleteZone(_: FormState, form: FormData) {
  await requireOwner();
  return attempt(async () => {
    await db.shippingZone.deleteMany({ where: { id: text(form, 'id') } });
    refresh();
  });
}

export async function saveRate(_: FormState, form: FormData) {
  await requireOwner();
  return attempt(async () => {
    const maxKg = text(form, 'maxKg');
    await db.shippingRate.create({
      data: {
        zoneId: text(form, 'zoneId'),
        name: z.string().min(1, 'Name the rate').max(80).parse(text(form, 'name')),
        detail: text(form, 'detail').slice(0, 120),
        price: amount(form, 'price', 'Price'),
        minSubtotal: optionalAmount(form, 'minSubtotal', 'Minimum order') ?? 0,
        maxSubtotal: optionalAmount(form, 'maxSubtotal', 'Maximum order'),
        maxGrams: maxKg ? Math.round(z.coerce.number('Weight must be a number').positive().max(10_000).parse(maxKg) * 1000) : null,
      },
    });
    refresh();
    return 'Rate added.';
  });
}

export async function deleteRate(_: FormState, form: FormData) {
  await requireOwner();
  return attempt(async () => {
    await db.shippingRate.deleteMany({ where: { id: text(form, 'id') } });
    refresh();
  });
}

export async function saveTax(_: FormState, form: FormData) {
  await requireOwner();
  return attempt(async () => {
    const [country, state = ''] = text(form, 'region').split('-');
    if (!COUNTRY_CODES.has(country) || (state && !REGIONS[country]?.some(([code]) => code === state))) throw new UserError('Choose a region.');
    const percent = z.coerce.number('Enter a percentage').min(0).max(100).parse(text(form, 'percent') || 'x');
    const data = { name: text(form, 'name') || 'Tax', rateBps: Math.round(percent * 100), taxesShipping: form.get('taxesShipping') === 'on' };
    await db.taxRate.upsert({ where: { country_state: { country, state } }, create: { ...data, country, state }, update: data });
    refresh();
    return 'Saved.';
  });
}

export async function deleteTax(_: FormState, form: FormData) {
  await requireOwner();
  return attempt(async () => {
    await db.taxRate.deleteMany({ where: { id: text(form, 'id') } });
    refresh();
  });
}

export async function addStaff(_: FormState, form: FormData) {
  await requireOwner();
  return attempt(async () => {
    const data = z
      .object({ name: z.string().trim().min(1, 'Enter a name').max(100), email: z.email('Enter a valid email address').toLowerCase(), password: z.string().min(10, 'Use at least 10 characters').max(200), role: z.enum(['STAFF', 'OWNER']) })
      .parse(fields(form));
    if (await db.user.findUnique({ where: { email: data.email } })) {
      throw new UserError('That email already has a customer account. Use a separate work email for staff.');
    }
    await db.user.create({ data: { name: data.name, email: data.email, role: data.role, passwordHash: await hashPassword(data.password) } });
    refresh();
    return 'Added. Share the password with them and ask them to change it.';
  });
}

export async function removeStaff(_: FormState, form: FormData) {
  const owner = await requireOwner();
  return attempt(async () => {
    const id = text(form, 'id');
    if (id === owner.id) throw new UserError('You cannot remove yourself.');
    await db.$transaction([db.user.update({ where: { id }, data: { role: 'CUSTOMER' } }), db.session.deleteMany({ where: { userId: id } })]);
    refresh();
  });
}
