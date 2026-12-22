import Link from 'next/link';
import { subscribe } from '@/actions/shop';
import { ActionForm, Submit } from '@/components/form';
import { getUser } from '@/lib/auth';
import { cartCount, getCart } from '@/lib/cart';
import { db } from '@/lib/db';
import { getSettings } from '@/lib/settings';

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const [settings, user, cart, collections, pages] = await Promise.all([
    getSettings(),
    getUser(),
    getCart(),
    db.collection.findMany({ where: { published: true }, orderBy: { position: 'asc' }, take: 5 }),
    db.content.findMany({ where: { kind: 'PAGE', published: true }, orderBy: { title: 'asc' }, select: { handle: true, title: true } }),
  ]);
  const count = cartCount(cart);
  const nav = [
    { href: '/products', label: 'Shop all' },
    ...collections.map((c) => ({ href: `/collections/${c.handle}`, label: c.title })),
    { href: '/blog', label: 'Journal' },
  ];
  const account = user ? (user.role === 'CUSTOMER' ? { href: '/account', label: 'Account' } : { href: '/admin', label: 'Admin' }) : { href: '/login', label: 'Sign in' };

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-paper focus:p-3">Skip to content</a>
      {settings.announcement && <p className="bg-ink px-4 py-2 text-center text-sm text-white">{settings.announcement}</p>}
      <header className="sticky top-0 z-30 border-b bg-paper">
        <div className="wrap flex h-16 items-center gap-5">
          <details className="relative lg:hidden">
            <summary className="-ml-2 list-none rounded p-2 text-sm font-medium">Menu</summary>
            <nav className="absolute left-0 top-full z-40 grid w-64 gap-1 rounded-xl border bg-paper p-3 shadow-lg">
              {[...nav, { href: '/wishlist', label: 'Wishlist' }, account].map((n) => (
                <a key={n.href} href={n.href} className="rounded-lg px-3 py-2.5 hover:bg-wash">{n.label}</a>
              ))}
            </nav>
          </details>
          <Link href="/" className="font-display text-2xl font-extrabold tracking-tight">{settings.storeName}</Link>
          <nav className="hidden gap-6 text-[.9375rem] lg:flex">
            {nav.map((n) => (
              <Link key={n.href} href={n.href} className="hover:underline underline-offset-4">{n.label}</Link>
            ))}
          </nav>
          <form action="/products" role="search" className="ml-auto hidden md:block">
            <input name="q" type="search" placeholder="Search products" aria-label="Search products" className="input min-h-10 w-52 text-sm" />
          </form>
          <div className="ml-auto flex items-center gap-5 text-[.9375rem] md:ml-0">
            <Link href="/products" className="hover:underline md:hidden">Search</Link>
            <Link href="/wishlist" className="hidden hover:underline lg:block">Wishlist</Link>
            <Link href={account.href} className="hidden hover:underline lg:block">{account.label}</Link>
            <Link href="/cart" className="font-semibold hover:underline">
              Cart{count > 0 && <span className="ml-1.5 inline-grid h-6 min-w-6 place-items-center rounded-full bg-accent px-1.5 text-xs text-on-accent">{count}</span>}
            </Link>
          </div>
        </div>
      </header>
      <main id="main" className="flex-1">{children}</main>
      <footer className="mt-20 bg-ink text-white">
        <div className="wrap grid gap-10 py-14 md:grid-cols-[2fr_1fr_1fr]">
          <div className="max-w-sm">
            <p className="font-display text-2xl font-extrabold">{settings.storeName}</p>
            <p className="mt-2 text-white/75">New products and the occasional sale, by email.</p>
            <ActionForm action={subscribe} className="mt-4 [&_.text-bad]:text-[#ffb4a8] [&_.text-good]:text-[#a8e6c1]">
              <div className="flex gap-2">
                <input name="email" type="email" required aria-label="Email address" placeholder="Email address" className="input text-ink" autoComplete="email" />
                <Submit className="btn-quiet min-h-11 text-ink">Sign up</Submit>
              </div>
            </ActionForm>
          </div>
          <nav aria-label="Shop" className="grid content-start gap-2.5">
            {nav.map((n) => <Link key={n.href} href={n.href} className="hover:underline">{n.label}</Link>)}
          </nav>
          <nav aria-label="Help" className="grid content-start gap-2.5">
            <Link href="/contact" className="hover:underline">Contact</Link>
            {pages.map((p) => <Link key={p.handle} href={`/pages/${p.handle}`} className="hover:underline">{p.title}</Link>)}
          </nav>
        </div>
      </footer>
    </div>
  );
}
