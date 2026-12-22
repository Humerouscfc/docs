import Link from 'next/link';
import { redirect } from 'next/navigation';
import { saveContact } from '@/actions/shop';
import { AddressFields } from '@/components/address-fields';
import { CheckoutItems } from '@/components/checkout-items';
import { ActionForm, Submit } from '@/components/form';
import { Totals } from '@/components/summary';
import { getUser } from '@/lib/auth';
import { getCart, quoteCart, type AddressData } from '@/lib/cart';
import { db } from '@/lib/db';
import { getSettings } from '@/lib/settings';

export const metadata = { title: 'Checkout', robots: { index: false } };

export default async function Checkout() {
  const [cart, user, { currency }] = await Promise.all([getCart(), getUser(), getSettings()]);
  if (!cart?.items.length) redirect('/cart');
  const [quote, saved] = await Promise.all([
    quoteCart(db, cart),
    user ? db.address.findFirst({ where: { userId: user.id }, orderBy: { isDefault: 'desc' } }) : null,
  ]);
  const address = (cart.address as AddressData | null) ?? saved ?? { name: user?.name };
  return (
    <div className="wrap grid items-start gap-12 pt-10 lg:grid-cols-[1fr_24rem]">
      <div>
        <h1 className="mb-8">Checkout</h1>
        <ActionForm action={saveContact}>
          <h2 className="mb-4 text-xl">Contact</h2>
          {!user && <p className="mb-4 text-sm text-muted">Have an account? <Link href="/login?next=/checkout" className="link">Sign in</Link>. You can also check out without one.</p>}
          <label className="field">Email<input name="email" type="email" className="input" defaultValue={cart.email ?? user?.email} required autoComplete="email" /></label>
          <label className="check mt-3"><input type="checkbox" name="subscribe" />Email me about new products</label>
          <h2 className="mb-4 mt-10 text-xl">{quote.needsShipping ? 'Delivery address' : 'Billing address'}</h2>
          <AddressFields values={address} />
          <Submit className="btn mt-8 h-12 w-full">Continue to delivery and payment</Submit>
        </ActionForm>
      </div>
      <aside className="panel grid gap-5 lg:sticky lg:top-24">
        <CheckoutItems items={cart.items} currency={currency} />
        <Totals amounts={quote} currency={currency} shippingKnown={false} />
      </aside>
    </div>
  );
}
