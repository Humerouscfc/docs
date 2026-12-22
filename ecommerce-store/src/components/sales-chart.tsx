'use client';

import { useState } from 'react';
import { money } from '@/lib/format';

type Day = { day: string; sales: number; orders: number };
const label = (day: string) => new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(day));

function niceMax(value: number) {
  if (value <= 0) return 10_000;
  const power = 10 ** Math.floor(Math.log10(value));
  return [1, 2, 4, 5, 10].map((m) => m * power).find((m) => m >= value)!;
}

export function SalesChart({ days, currency }: { days: Day[]; currency: string }) {
  const [active, setActive] = useState<number | null>(null);
  const max = niceMax(Math.max(...days.map((d) => d.sales)));
  const compact = (cents: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency, notation: 'compact', maximumFractionDigits: 1 }).format(cents / 100);
  const day = active == null ? null : days[active];

  return (
    <figure>
      <div className="relative ml-12 h-56" onPointerLeave={() => setActive(null)}>
        {[1, 0.5, 0].map((t) => (
          <div key={t} className="absolute inset-x-0 border-t" style={{ top: `${(1 - t) * 100}%` }}>
            <span className="absolute -left-12 -translate-y-1/2 text-xs tabular-nums text-muted">{compact(max * t)}</span>
          </div>
        ))}
        <div className="absolute inset-0 flex">
          {days.map((d, i) => (
            <div key={d.day} tabIndex={0} aria-label={`${label(d.day)}: ${money(d.sales, currency)}, ${d.orders} orders`} role="img"
              className="flex h-full flex-1 items-end px-px outline-offset-0" onPointerEnter={() => setActive(i)} onFocus={() => setActive(i)} onBlur={() => setActive(null)}>
              <div className={`mx-auto w-full max-w-6 rounded-t-[4px] bg-[#2a78d6] ${active != null && active !== i ? 'opacity-45' : ''}`} style={{ height: `${(d.sales / max) * 100}%` }} />
            </div>
          ))}
        </div>
        {day && active != null && (
          <div className="pointer-events-none absolute top-0 z-10 rounded-lg border bg-paper px-3 py-2 text-sm shadow-md" style={active < days.length / 2 ? { left: `${((active + 1) / days.length) * 100}%` } : { right: `${(1 - active / days.length) * 100}%` }}>
            <p className="text-muted">{label(day.day)}</p>
            <p className="whitespace-nowrap font-semibold tabular-nums">{money(day.sales, currency)}</p>
            <p className="whitespace-nowrap tabular-nums">{day.orders} orders</p>
          </div>
        )}
      </div>
      <div className="ml-12 mt-2 flex justify-between text-xs text-muted"><span>{label(days[0].day)}</span><span>{label(days[Math.floor(days.length / 2)].day)}</span><span>{label(days.at(-1)!.day)}</span></div>
      <details className="mt-4 text-sm">
        <summary className="link">Show as a table</summary>
        <table className="mt-3 w-full max-w-md [&_td]:py-1">
          <thead><tr className="text-left text-muted"><th>Day</th><th className="text-right">Sales</th><th className="text-right">Orders</th></tr></thead>
          <tbody>{days.map((d) => <tr key={d.day}><td>{label(d.day)}</td><td className="text-right tabular-nums">{money(d.sales, currency)}</td><td className="text-right tabular-nums">{d.orders}</td></tr>)}</tbody>
        </table>
      </details>
    </figure>
  );
}
