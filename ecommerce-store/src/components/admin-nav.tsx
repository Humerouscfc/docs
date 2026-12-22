'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export function AdminNav({ items }: { items: { href: string; label: string; count?: number }[] }) {
  const path = usePathname();
  return (
    <nav className="flex gap-1 overflow-x-auto lg:flex-col">
      {items.map((i) => {
        const active = i.href === '/admin' ? path === i.href : path.startsWith(i.href);
        return (
          <Link key={i.href} href={i.href} aria-current={active ? 'page' : undefined} className="flex items-center justify-between gap-3 whitespace-nowrap rounded-lg px-3 py-2 text-sm hover:bg-white/10 aria-[current=page]:bg-white aria-[current=page]:font-semibold aria-[current=page]:text-ink">
            {i.label}
            {!!i.count && <span className="rounded-full bg-accent px-2 text-xs font-semibold text-on-accent">{i.count}</span>}
          </Link>
        );
      })}
    </nav>
  );
}
