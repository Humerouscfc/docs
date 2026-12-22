import { createHash, randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { db } from './db';
import { appUrl } from './settings';

const COOKIE = 'session';
const SESSION_DAYS = 30;

export const newToken = () => randomBytes(32).toString('base64url');
export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

export function cookieOptions(days: number) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: appUrl().startsWith('https://'),
    path: '/',
    maxAge: days * 86_400,
  };
}

export async function createSession(userId: string) {
  const token = newToken();
  await db.session.create({
    data: { tokenHash: hashToken(token), userId, expiresAt: new Date(Date.now() + SESSION_DAYS * 86_400_000) },
  });
  (await cookies()).set(COOKIE, token, cookieOptions(SESSION_DAYS));
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db.session.deleteMany({ where: { tokenHash: hashToken(token) } });
  jar.delete(COOKIE);
}

export const getUser = cache(async () => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const session = await db.session.findUnique({ where: { tokenHash: hashToken(token) }, include: { user: true } });
  return session && session.expiresAt > new Date() ? session.user : null;
});

export async function requireUser(next = '/account') {
  return (await getUser()) ?? redirect(`/login?next=${encodeURIComponent(next)}`);
}

/** Every admin page and action must call this itself: layouts do not guard actions or parallel page renders. */
export async function requireStaff() {
  const user = await requireUser('/admin');
  if (user.role === 'CUSTOMER') redirect('/account');
  return user;
}

export async function requireOwner() {
  const user = await requireStaff();
  if (user.role !== 'OWNER') redirect('/admin');
  return user;
}

export function safeNext(next: unknown) {
  return typeof next === 'string' && /^\/(?![/\\])/.test(next) ? next : '/account';
}
