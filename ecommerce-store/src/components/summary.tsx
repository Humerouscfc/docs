import type { Quote } from '@/lib/cart';
import { money } from '@/lib/format';

type Amounts = Pick<Quote, 'subtotal' | 'discountTotal' | 'shippingTotal' | 'taxTotal' | 'total' | 'giftCardTotal'>;

export function Totals({ amounts, currency, discountCode, shippingKnown = true, settled, refunded = 0 }: { amounts: Amounts; currency: string; discountCode?: string | null; shippingKnown?: boolean; settled?: boolean; refunded?: number }) {
  const row = (label: string, value: string, className = '') => (
    <div className={`flex justify-between gap-4 ${className}`}><dt>{label}</dt><dd className="tabular-nums">{value}</dd></div>
  );
  return (
    <dl className="grid gap-2">
      {row('Subtotal', money(amounts.subtotal, currency))}
      {(amounts.discountTotal > 0 || discountCode) && row(`Discount${discountCode ? ` (${discountCode})` : ''}`, amounts.discountTotal ? `-${money(amounts.discountTotal, currency)}` : 'Free shipping')}
      {row('Shipping', !shippingKnown ? 'Calculated at checkout' : amounts.shippingTotal ? money(amounts.shippingTotal, currency) : 'Free')}
      {row('Tax', shippingKnown ? money(amounts.taxTotal, currency) : 'Calculated at checkout')}
      {row('Total', money(amounts.total, currency), 'border-t pt-3 text-lg font-bold')}
      {amounts.giftCardTotal > 0 && row('Gift card', `-${money(amounts.giftCardTotal, currency)}`)}
      {amounts.giftCardTotal > 0 && row(settled ? 'Other payment' : 'Left to pay', money(amounts.total - amounts.giftCardTotal, currency), 'font-bold')}
      {refunded > 0 && row('Refunded', `-${money(refunded, currency)}`)}
    </dl>
  );
}

export function AddressLines({ address }: { address: Record<string, string> }) {
  return (
    <address className="not-italic leading-relaxed">
      {[address.name, address.line1, address.line2, `${address.city}${address.state ? `, ${address.state}` : ''} ${address.zip}`, address.country, address.phone]
        .filter(Boolean)
        .map((line, i) => <span key={i} className="block">{line}</span>)}
    </address>
  );
}
