import Link from 'next/link';
import { setQuantity } from '@/actions/shop';
import { ActionForm, AutoSubmit, Submit } from '@/components/form';
import { Thumb } from '@/components/ui';
import { getCart, quoteCart, stockLimit } from '@/lib/cart';
import { db } from '@/lib/db';
import { money } from '@/lib/format';
import { getSettings } from '@/lib/settings';

export const metadata = { title: 'Your cart' };

export default async function CartPage() {
  const [cart, { currency }] = await Promise.all([getCart(), getSettings()]);
  if (!cart?.items.length) {
    return (
      <div className="wrap grid place-items-center gap-4 py-28 text-center">
        <h1>Your cart is empty</h1>
        <Link href="/products" className="btn">Find something</Link>
      </div>
    );
  }
  const quote = await quoteCart(db, cart);
  return (
    <div className="wrap pt-10">
      <h1 className="mb-8">Your cart</h1>
      <div className="grid items-start gap-10 lg:grid-cols-[1fr_22rem]">
        <ul className="divide-y border-y">
          {cart.items.map((item) => (
            <li key={item.id} className="flex gap-4 py-5">
              <Thumb src={item.variant.imageUrl ?? item.variant.product.images[0]?.url} alt="" size={96} />
              <div className="min-w-0 flex-1">
                <div className="flex justify-between gap-4">
                  <Link href={`/products/${item.variant.product.handle}`} className="font-medium hover:underline">{item.variant.product.title}</Link>
                  <span className="font-semibold tabular-nums">{money(item.variant.price * item.quantity, currency)}</span>
                </div>
                {item.variant.options.length > 0 && <p className="text-sm text-muted">{item.variant.title}</p>}
                <ActionForm action={setQuantity} className="mt-3">
                  <input type="hidden" name="itemId" value={item.id} />
                  <div className="flex items-center gap-4">
                    <AutoSubmit>
                      <input key={item.quantity} name="quantity" type="number" min={1} max={Math.max(item.quantity, stockLimit(item.variant))} defaultValue={item.quantity} aria-label={`Quantity of ${item.variant.product.title}`} className="input min-h-10 w-20" />
                    </AutoSubmit>
                    <Submit className="link text-sm" name="remove" value="1">Remove</Submit>
                  </div>
                </ActionForm>
              </div>
            </li>
          ))}
        </ul>
        <aside className="panel lg:sticky lg:top-24">
          <div className="flex justify-between text-lg font-bold"><span>Subtotal</span><span className="tabular-nums">{money(quote.subtotal, currency)}</span></div>
          <p className="mt-1 text-sm text-muted">Shipping, tax and discount codes come next.</p>
          {quote.problems.map((p) => <p key={p} className="mt-3 text-sm font-medium text-bad">{p}</p>)}
          {quote.problems.length ? <p className="mt-4 text-sm">Update the items above to continue.</p> : <Link href="/checkout" className="btn mt-5 h-12 w-full">Check out</Link>}
        </aside>
      </div>
    </div>
  );
}
