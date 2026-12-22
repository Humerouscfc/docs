import Link from 'next/link';
import { redirect } from 'next/navigation';
import { applyCode, checkout, chooseRate, removeCode } from '@/actions/shop';
import { CheckoutItems } from '@/components/checkout-items';
import { ActionForm, AutoSubmit, Submit } from '@/components/form';
import { AddressLines, Totals } from '@/components/summary';
import { getCart, quoteCart } from '@/lib/cart';
import { countryName } from '@/lib/countries';
import { db } from '@/lib/db';
import { money } from '@/lib/format';
import { paymentMode } from '@/lib/payments';
import { getSettings } from '@/lib/settings';

export const metadata = { title: 'Delivery and payment', robots: { index: false } };

export default async function Payment() {
  const [cart, { currency }] = await Promise.all([getCart(), getSettings()]);
  if (!cart?.items.length) redirect('/cart');
  const quote = await quoteCart(db, cart);
  if (!cart.email || !quote.address) redirect('/checkout');
  const mode = paymentMode();
  const undeliverable = quote.needsShipping && !quote.rate;
  const discountError = quote.discountError?.startsWith('MIN:')
    ? `${cart.discountCode} needs a subtotal of ${money(Number(quote.discountError.slice(4)), currency)} or more.`
    : quote.discountError;
  const blocked = quote.problems.length > 0 || undeliverable || !!discountError || !!quote.giftCardError || (mode === 'none' && quote.amountDue > 0);

  const code = (kind: 'gift' | 'discount', value: string | null, error: string | null) =>
    value && (
      <ActionForm action={removeCode} className="mt-3 text-sm">
        <input type="hidden" name="kind" value={kind} />
        <span className="font-semibold">{value}</span> <Submit className="link ml-2">Remove</Submit>
        {error && <p className="mt-1 font-medium text-bad">{error}</p>}
      </ActionForm>
    );

  return (
    <div className="wrap grid items-start gap-12 pt-10 lg:grid-cols-[1fr_24rem]">
      <div className="grid gap-8">
        <h1>Delivery and payment</h1>
        <section className="panel flex justify-between gap-6">
          <div>
            <p className="mb-2">{cart.email}</p>
            <AddressLines address={{ ...quote.address, country: countryName(quote.address.country) }} />
          </div>
          <Link href="/checkout" className="link text-sm">Change</Link>
        </section>

        {quote.needsShipping && (
          <section>
            <h2 className="mb-4 text-xl">Delivery</h2>
            {undeliverable ? (
              <p className="font-medium text-bad">We do not deliver to this address yet.</p>
            ) : (
              <ActionForm action={chooseRate}>
                <AutoSubmit className="divide-y rounded-xl border">
                  {quote.rates.map((r) => (
                    <label key={r.id} className="check p-4">
                      <input type="radio" name="rateId" value={r.id} defaultChecked={r.id === quote.rate?.id} />
                      <span className="flex-1"><span className="font-medium">{r.name}</span>{r.detail && <span className="block text-sm text-muted">{r.detail}</span>}</span>
                      <span className="tabular-nums">{r.price ? money(r.price, currency) : 'Free'}</span>
                    </label>
                  ))}
                </AutoSubmit>
              </ActionForm>
            )}
          </section>
        )}

        <section>
          <h2 className="mb-4 text-xl">Discount code or gift card</h2>
          <ActionForm action={applyCode}>
            <div className="flex gap-2">
              <input name="code" aria-label="Discount code or gift card" className="input uppercase" autoComplete="off" />
              <Submit className="btn-quiet min-h-11">Apply</Submit>
            </div>
          </ActionForm>
          {code('discount', cart.discountCode, discountError)}
          {code('gift', cart.giftCardCode, quote.giftCardError)}
        </section>
      </div>

      <aside className="panel grid gap-5 lg:sticky lg:top-24">
        <CheckoutItems items={cart.items} currency={currency} />
        <Totals amounts={quote} currency={currency} discountCode={quote.discount?.code} shippingKnown={!undeliverable} />
        {quote.problems.map((p) => <p key={p} className="text-sm font-medium text-bad">{p} <Link href="/cart" className="underline">Edit cart</Link></p>)}
        <ActionForm action={checkout}>
          <Submit className="btn h-12 w-full" disabled={blocked}>{quote.amountDue ? (mode === 'stripe' ? 'Continue to payment' : `Pay ${money(quote.amountDue, currency)}`) : 'Place order'}</Submit>
        </ActionForm>
        {quote.amountDue > 0 && mode === 'stripe' && <p className="text-sm text-muted">You will enter your card details on Stripe’s secure page.</p>}
        {quote.amountDue > 0 && mode === 'test' && <p className="rounded-lg bg-[#fff3cd] p-3 text-sm text-[#5c4400]">Test mode: orders complete without taking any money.</p>}
        {quote.amountDue > 0 && mode === 'none' && <p className="text-sm font-medium text-bad">This store is not set up to take payments yet.</p>}
      </aside>
    </div>
  );
}
