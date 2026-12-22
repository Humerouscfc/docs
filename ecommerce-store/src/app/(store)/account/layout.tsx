import Link from 'next/link';
import { logout } from '@/actions/account';

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="wrap grid items-start gap-10 pt-10 md:grid-cols-[12rem_1fr]">
      <nav className="flex flex-wrap gap-x-5 gap-y-2 md:flex-col md:pt-2">
        <Link href="/account" className="hover:underline">Orders</Link>
        <Link href="/account/addresses" className="hover:underline">Addresses</Link>
        <Link href="/wishlist" className="hover:underline">Wishlist</Link>
        <Link href="/account/settings" className="hover:underline">Settings</Link>
        <form action={logout}><button className="hover:underline">Sign out</button></form>
      </nav>
      <div>{children}</div>
    </div>
  );
}
