import Link from 'next/link';
import { PageHead } from '@/components/admin';
import { SalesChart } from '@/components/sales-chart';
import { requireStaff } from '@/lib/auth';
import { db } from '@/lib/db';
import { money, plural } from '@/lib/format';
import { paymentMode } from '@/lib/payments';
import { getSettings } from '@/lib/settings';

const DAYS = 30;

function niceMax(value: number) {
  if (value <= 0) return 10_000;
  const power = 10 ** Math.floor(Math.log10(value));
  return [1, 2, 4, 5, 10].map((m) => m * power).find((m) => m >= value)!;
}

export default async function Dashboard() {
  await requireStaff();
  const { currency, lowStockThreshold } = await getSettings();
  const day = 86_400_000;
  const today = new Date(new Date().toISOString().slice(0, 10));
  const since = new Date(+today - (DAYS - 1) * day);
  const before = new Date(+since - DAYS * day);

  const [rows, previous, top, lowStock, shipping] = await Promise.all([
    db.$queryRaw<{ day: string; sales: bigint; orders: bigint }[]>`
      SELECT to_char(date_trunc('day', "paidAt"), 'YYYY-MM-DD') AS day, SUM("total" - "refundedTotal") AS sales, COUNT(*) AS orders
      FROM "Order" WHERE "paidAt" >= ${since} GROUP BY 1`,
    db.order.aggregate({ where: { paidAt: { gte: before, lt: since } }, _sum: { total: true, refundedTotal: true }, _count: true }),
    db.$queryRaw<{ productId: string; title: string; units: bigint; sales: bigint }[]>`
      SELECT i."productId", MAX(i."title") AS title, SUM(i."quantity" - i."refundedQty") AS units, SUM(i."price" * (i."quantity" - i."refundedQty")) AS sales
      FROM "OrderItem" i JOIN "Order" o ON o."id" = i."orderId"
      WHERE o."paidAt" >= ${since} GROUP BY 1 HAVING SUM(i."quantity" - i."refundedQty") > 0 ORDER BY sales DESC LIMIT 5`,
    db.variant.findMany({
      where: { trackInventory: true, allowBackorder: false, inventory: { lte: lowStockThreshold }, product: { status: 'ACTIVE' } },
      include: { product: true }, orderBy: { inventory: 'asc' }, take: 6,
    }),
    db.shippingRate.count(),
  ]);

  const byDay = new Map(rows.map((r) => [r.day, r]));
  const days = Array.from({ length: DAYS }, (_, i) => {
    const key = new Date(+since + i * day).toISOString().slice(0, 10);
    return { day: key, sales: Number(byDay.get(key)?.sales ?? 0), orders: Number(byDay.get(key)?.orders ?? 0) };
  });
  const sales = days.reduce((s, d) => s + d.sales, 0);
  const orders = days.reduce((s, d) => s + d.orders, 0);
  const lastSales = (previous._sum.total ?? 0) - (previous._sum.refundedTotal ?? 0);
  const compare = (now: number, then: number) => (then ? `${now >= then ? 'Up' : 'Down'} ${Math.abs(Math.round(((now - then) / then) * 100))}% on the 30 days before` : 'No earlier sales to compare');

  const max = niceMax(Math.max(...days.map((d) => d.sales)));
  const compact = (cents: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency, notation: 'compact', maximumFractionDigits: 1, trailingZeroDisplay: 'stripIfInteger' }).format(cents / 100);

  const mode = paymentMode();
  const setup = [
    ...(mode === 'stripe' ? [] : [mode === 'test' ? 'Payments are in test mode. Orders complete without charging anyone. Add Stripe keys before you open.' : 'Payments are off. Add Stripe keys so customers can check out.']),
    ...(mode === 'stripe' && !process.env.STRIPE_WEBHOOK_SECRET ? ['The Stripe webhook secret is missing, so paid orders will stay “Awaiting payment”.'] : []),
    ...(process.env.SMTP_HOST ? [] : ['Email is not set up. Order confirmations and password resets are only written to the server log.']),
    ...(shipping ? [] : ['There are no shipping rates, so nobody can check out. Add one in Settings.']),
  ];

  return (
    <>
      <PageHead title="Dashboard" />
      {setup.length > 0 && (
        <section className="mb-5 rounded-xl bg-[#fff3cd] p-4 text-sm text-[#5c4400]">
          <h2 className="mb-1 text-base">Before you open</h2>
          <ul className="list-disc pl-5">{setup.map((s) => <li key={s}>{s}</li>)}</ul>
        </section>
      )}
      <dl className="mb-5 grid gap-4 sm:grid-cols-3">
        {[
          ['Sales, last 30 days', money(sales, currency), compare(sales, lastSales)],
          ['Orders', String(orders), compare(orders, previous._count)],
          ['Average order', orders ? money(Math.round(sales / orders), currency) : 'No orders yet', ''],
        ].map(([label, value, note]) => (
          <div key={label} className="panel"><dt className="text-sm text-muted">{label}</dt><dd className="mt-1 text-2xl font-semibold">{value}</dd>{note && <dd className="mt-1 text-sm text-muted">{note}</dd>}</div>
        ))}
      </dl>
      <section className="panel mb-5"><h2 className="mb-6 text-base">Sales by day, after refunds</h2><SalesChart days={days} currency={currency} max={max} ticks={[compact(max), compact(max / 2), compact(0)]} /></section>
      <div className="grid gap-5 md:grid-cols-2">
        <section className="panel">
          <h2 className="mb-3 text-base">Best sellers</h2>
          {top.length === 0 && <p className="text-sm text-muted">Your best sellers will show here after the first orders.</p>}
          <ul className="divide-y text-sm">
            {top.map((t) => <li key={t.productId} className="flex justify-between gap-4 py-2.5"><Link href={`/admin/products/${t.productId}`} className="hover:underline">{t.title}</Link><span className="tabular-nums text-muted">{Number(t.units)} sold, {money(Number(t.sales), currency)}</span></li>)}
          </ul>
        </section>
        <section className="panel">
          <h2 className="mb-3 text-base">Running low</h2>
          {lowStock.length === 0 && <p className="text-sm text-muted">Everything is above {plural(lowStockThreshold, 'unit')}.</p>}
          <ul className="divide-y text-sm">
            {lowStock.map((v) => <li key={v.id} className="flex justify-between gap-4 py-2.5"><Link href={`/admin/products/${v.productId}`} className="hover:underline">{v.product.title}{v.options.length > 0 && `, ${v.title}`}</Link><span className="tabular-nums">{v.inventory > 0 ? `${v.inventory} left` : 'Sold out'}</span></li>)}
          </ul>
        </section>
      </div>
    </>
  );
}
