'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { attempt, fields, text, type FormState } from '@/lib/action';
import { createSession, destroySession, hashToken, newToken, requireUser, safeNext } from '@/lib/auth';
import { addressSchema, attachCartToUser, forgetCart } from '@/lib/cart';
import { db } from '@/lib/db';
import { sendEmail } from '@/lib/email';
import { UserError } from '@/lib/errors';
import { hashPassword, verifyPassword } from '@/lib/password';
import { allow, clientIp } from '@/lib/rate-limit';
import { appUrl } from '@/lib/settings';

const email = z.email('Enter a valid email address').max(200).toLowerCase();
const password = z.string().min(10, 'Use at least 10 characters').max(200);
const TOO_MANY = 'Too many attempts. Please wait a few minutes.';

export async function register(_: FormState, form: FormData) {
  return attempt(async () => {
    const data = z.object({ name: z.string().trim().min(1, 'Enter your name').max(100), email, password }).parse(fields(form));
    if (!(await allow(`register:${await clientIp()}`, 10, 60))) throw new UserError(TOO_MANY);
    if (await db.user.findUnique({ where: { email: data.email } })) throw new UserError('An account with this email already exists. Sign in instead.');
    const acceptsMarketing = form.get('subscribe') === 'on';
    const user = await db.user.create({ data: { name: data.name, email: data.email, passwordHash: await hashPassword(data.password), acceptsMarketing } });
    if (acceptsMarketing) await db.subscriber.upsert({ where: { email: user.email }, create: { email: user.email }, update: {} });
    await createSession(user.id);
    await attachCartToUser(user);
    await sendEmail({ to: user.email, subject: 'Welcome', paragraphs: [`Hi ${user.name}, your account is ready. You can track orders and save addresses there.`], button: { label: 'Open your account', url: `${appUrl()}/account` } });
    redirect(safeNext(form.get('next')));
  });
}

export async function login(_: FormState, form: FormData) {
  return attempt(async () => {
    const address = text(form, 'email').toLowerCase();
    if (!(await allow(`login:${address}`, 10, 15)) || !(await allow(`login-ip:${await clientIp()}`, 50, 15))) throw new UserError(TOO_MANY);
    const user = await db.user.findUnique({ where: { email: address } });
    // Hash even when there is no such user, so response time does not reveal which emails have accounts.
    const ok = user ? await verifyPassword(String(form.get('password')), user.passwordHash) : (await hashPassword('x'), false);
    if (!user || !ok) throw new UserError('That email and password do not match.');
    await createSession(user.id);
    await attachCartToUser(user);
    const next = safeNext(form.get('next'));
    redirect(user.role !== 'CUSTOMER' && next === '/account' ? '/admin' : next);
  });
}

export async function logout() {
  await destroySession();
  await forgetCart();
  redirect('/');
}

export async function requestReset(_: FormState, form: FormData) {
  return attempt(async () => {
    const address = email.parse(text(form, 'email'));
    if (!(await allow(`reset:${address}`, 3, 60)) || !(await allow(`reset-ip:${await clientIp()}`, 20, 60))) throw new UserError(TOO_MANY);
    const user = await db.user.findUnique({ where: { email: address } });
    if (user) {
      const token = newToken();
      await db.passwordReset.create({ data: { tokenHash: hashToken(token), userId: user.id, expiresAt: new Date(Date.now() + 3_600_000) } });
      await sendEmail({
        to: user.email,
        subject: 'Reset your password',
        paragraphs: ['Use this link within an hour to choose a new password. If you did not ask for it, you can ignore this email.'],
        button: { label: 'Choose a new password', url: `${appUrl()}/reset-password?token=${token}` },
      });
    }
    return 'If that email has an account, a reset link is on its way.';
  });
}

export async function resetPassword(_: FormState, form: FormData) {
  return attempt(async () => {
    const next = password.parse(form.get('password'));
    const reset = await db.passwordReset.findUnique({ where: { tokenHash: hashToken(text(form, 'token')) } });
    if (!reset || reset.expiresAt < new Date()) throw new UserError('This link has expired. Request a new one.');
    await db.$transaction([
      db.user.update({ where: { id: reset.userId }, data: { passwordHash: await hashPassword(next) } }),
      db.passwordReset.deleteMany({ where: { userId: reset.userId } }),
      db.session.deleteMany({ where: { userId: reset.userId } }),
    ]);
    redirect('/login?reset=1');
  });
}

export async function updateProfile(_: FormState, form: FormData) {
  return attempt(async () => {
    const user = await requireUser();
    const name = z.string().trim().min(1, 'Enter your name').max(100).parse(text(form, 'name'));
    const acceptsMarketing = form.get('subscribe') === 'on';
    await db.user.update({ where: { id: user.id }, data: { name, acceptsMarketing } });
    if (acceptsMarketing) await db.subscriber.upsert({ where: { email: user.email }, create: { email: user.email }, update: {} });
    else await db.subscriber.deleteMany({ where: { email: user.email } });
    revalidatePath('/account', 'layout');
    return 'Saved.';
  });
}

export async function changePassword(_: FormState, form: FormData) {
  return attempt(async () => {
    const user = await requireUser();
    if (!(await allow(`login:${user.email}`, 10, 15))) throw new UserError(TOO_MANY);
    if (!(await verifyPassword(String(form.get('current')), user.passwordHash))) throw new UserError('Your current password is not right.');
    await db.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(password.parse(form.get('password'))) } });
    await db.session.deleteMany({ where: { userId: user.id } });
    await createSession(user.id);
    return 'Password changed. Other devices have been signed out.';
  });
}

export async function saveAddress(_: FormState, form: FormData) {
  return attempt(async () => {
    const user = await requireUser();
    const data = addressSchema.parse(fields(form));
    const id = text(form, 'id');
    const isDefault = form.get('isDefault') === 'on' || !(await db.address.count({ where: { userId: user.id, NOT: { id } } }));
    if (isDefault) await db.address.updateMany({ where: { userId: user.id }, data: { isDefault: false } });
    if (id) await db.address.updateMany({ where: { id, userId: user.id }, data: { ...data, isDefault } });
    else await db.address.create({ data: { ...data, isDefault, userId: user.id } });
    redirect('/account/addresses');
  });
}

export async function deleteAddress(_: FormState, form: FormData) {
  return attempt(async () => {
    const user = await requireUser();
    await db.address.deleteMany({ where: { id: text(form, 'id'), userId: user.id } });
    revalidatePath('/account/addresses');
  });
}
