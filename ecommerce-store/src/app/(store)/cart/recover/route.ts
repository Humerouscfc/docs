import { redirect } from 'next/navigation';
import { useCartToken } from '@/lib/cart';
import { db } from '@/lib/db';

export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get('token') ?? '';
  if (await db.cart.findUnique({ where: { token } })) await useCartToken(token);
  redirect('/cart');
}
