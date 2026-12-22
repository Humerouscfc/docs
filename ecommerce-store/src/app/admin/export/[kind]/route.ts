import Papa from 'papaparse';
import { requireStaff } from '@/lib/auth';
import { db } from '@/lib/db';
import { exportProducts } from '@/lib/product-csv';

const amount = (cents: number) => (cents / 100).toFixed(2);
// Shoppers type these values, so formulas are escaped before anyone opens the file in a spreadsheet.
const csv = (rows: object[]) => Papa.unparse(rows, { escapeFormulae: true });

const exporters: Record<string, () => Promise<string>> = {
  products: exportProducts,
  orders: async () => {
    const orders = await db.order.findMany({ where: { paymentStatus: { not: 'VOIDED' } }, orderBy: { createdAt: 'desc' }, include: { items: true } });
    return csv(
      orders.flatMap((o) => {
        const a = o.shippingAddress as Record<string, string>;
        return o.items.map((i) => ({
          Order: o.number, Date: o.createdAt.toISOString(), Email: o.email, Payment: o.paymentStatus, Fulfillment: o.fulfillmentStatus, Cancelled: o.cancelledAt?.toISOString() ?? '', Currency: o.currency,
          Subtotal: amount(o.subtotal), Discount: amount(o.discountTotal), 'Discount code': o.discountCode ?? '', Shipping: amount(o.shippingTotal), Tax: amount(o.taxTotal), Total: amount(o.total), 'Gift card': amount(o.giftCardTotal), Refunded: amount(o.refundedTotal),
          Item: i.title, Variant: i.variantTitle, SKU: i.sku, Quantity: i.quantity, 'Item price': amount(i.price),
          Name: a.name, Address: [a.line1, a.line2].filter(Boolean).join(', '), City: a.city, State: a.state, 'Postal code': a.zip, Country: a.country, Phone: a.phone,
        }));
      }),
    );
  },
  customers: async () => {
    const customers = await db.user.findMany({ where: { role: 'CUSTOMER' }, include: { orders: { where: { paidAt: { not: null } } } } });
    return csv(customers.map((c) => ({ Name: c.name, Email: c.email, Joined: c.createdAt.toISOString(), 'Accepts marketing': c.acceptsMarketing, Orders: c.orders.length, Spent: amount(c.orders.reduce((s, o) => s + o.total - o.refundedTotal, 0)) })));
  },
  subscribers: async () => csv((await db.subscriber.findMany({ orderBy: { createdAt: 'desc' } })).map((s) => ({ Email: s.email, Joined: s.createdAt.toISOString() }))),
};

export async function GET(_: Request, { params }: { params: Promise<{ kind: string }> }) {
  await requireStaff();
  const { kind } = await params;
  if (!Object.hasOwn(exporters, kind)) return new Response('Not found', { status: 404 });
  return new Response(await exporters[kind](), {
    headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${kind}-${new Date().toISOString().slice(0, 10)}.csv"` },
  });
}
