import Link from 'next/link';
import type { ReactNode } from 'react';

export function PageHead({ title, back, children }: { title: ReactNode; back?: { href: string; label: string }; children?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        {back && <Link href={back.href} className="text-sm text-muted hover:underline">← {back.label}</Link>}
        <h1 className="text-2xl">{title}</h1>
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}

export function Table({ head, children, empty }: { head: (string | { label: string; right?: boolean })[]; children: ReactNode[]; empty: string }) {
  if (!children.length) return <p className="panel py-12 text-center text-muted">{empty}</p>;
  return (
    <div className="overflow-x-auto rounded-xl border bg-paper">
      <table className="w-full text-sm [&_td]:px-4 [&_td]:py-3 [&_th]:px-4 [&_th]:py-2.5">
        <thead>
          <tr className="border-b bg-wash text-left">
            {head.map((h, i) => {
              const { label, right } = typeof h === 'string' ? { label: h, right: false } : h;
              return <th key={i} scope="col" className={`whitespace-nowrap font-medium text-muted ${right ? 'text-right' : ''}`}>{label}</th>;
            })}
          </tr>
        </thead>
        <tbody className="divide-y">{children}</tbody>
      </table>
    </div>
  );
}

export function SearchBar({ action, q, placeholder, children }: { action: string; q?: string; placeholder: string; children?: ReactNode }) {
  return (
    <form action={action} role="search" className="mb-4 flex flex-wrap gap-2">
      <input name="q" type="search" defaultValue={q} placeholder={placeholder} aria-label={placeholder} className="input min-h-10 w-72 max-w-full text-sm" />
      {children}
      <button className="btn-quiet">Search</button>
    </form>
  );
}

export function Tabs({ items, current }: { items: { href: string; label: string }[]; current: string }) {
  return (
    <nav className="mb-5 flex gap-5 overflow-x-auto border-b text-sm">
      {items.map((t) => (
        <Link key={t.href} href={t.href} aria-current={t.label === current ? 'page' : undefined} className="-mb-px whitespace-nowrap border-b-2 border-transparent pb-2.5 text-muted hover:text-ink aria-[current=page]:border-ink aria-[current=page]:font-semibold aria-[current=page]:text-ink">
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
