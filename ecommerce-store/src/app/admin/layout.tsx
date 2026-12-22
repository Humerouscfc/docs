import Link from 'next/link';
import { logout } from '@/actions/account';
import { AdminNav } from '@/components/admin-nav';
import { requireStaff } from '@/lib/auth';
import { db } from '@/lib/db';
import { getSettings } from '@/lib/settings';

export const metadata = { title: { default: 'Admin', template: '%s | Admin' }, robots: { index: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireStaff();
  const [{ storeName }, toShip, reviews, messages] = await Promise.all([
    getSettings(),
    db.order.count({ where: { cancelledAt: null, paymentStatus: { in: ['PAID', 'PARTIALLY_REFUNDED'] }, fulfillmentStatus: { not: 'FULFILLED' } } }),
    db.review.count({ where: { status: 'PENDING' } }),
    db.contactMessage.count({ where: { handled: false } }),
  ]);
  const items = [
    { href: '/admin', label: 'Dashboard' },
    { href: '/admin/orders', label: 'Orders', count: toShip },
    { href: '/admin/products', label: 'Products' },
    { href: '/admin/inventory', label: 'Inventory' },
    { href: '/admin/collections', label: 'Collections' },
    { href: '/admin/customers', label: 'Customers' },
    { href: '/admin/carts', label: 'Abandoned carts' },
    { href: '/admin/discounts', label: 'Discounts' },
    { href: '/admin/gift-cards', label: 'Gift cards' },
    { href: '/admin/reviews', label: 'Reviews', count: reviews },
    { href: '/admin/content', label: 'Content' },
    { href: '/admin/inbox', label: 'Inbox', count: messages },
    ...(user.role === 'OWNER' ? [{ href: '/admin/settings', label: 'Settings' }] : []),
  ];
  return (
    <div className="min-h-screen bg-wash lg:grid lg:grid-cols-[14rem_1fr] print:block print:bg-paper">
      <aside className="flex flex-col gap-4 bg-ink p-4 text-white lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto print:hidden">
        <div className="flex items-baseline justify-between px-3 lg:block">
          <p className="font-display text-xl font-extrabold">{storeName}</p>
          <Link href="/" className="text-sm text-white/75 hover:underline">View store</Link>
        </div>
        <AdminNav items={items} />
        <form action={logout} className="mt-auto hidden px-3 text-sm lg:block"><p className="truncate text-white/75">{user.name}</p><button className="hover:underline">Sign out</button></form>
      </aside>
      <main className="min-w-0 p-5 lg:p-8 print:p-0"><div className="mx-auto max-w-6xl">{children}</div></main>
    </div>
  );
}
