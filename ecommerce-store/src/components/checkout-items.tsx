import type { FullCart } from '@/lib/cart';
import { money } from '@/lib/format';
import { Thumb } from './ui';

export function CheckoutItems({ items, currency }: { items: FullCart['items']; currency: string }) {
  return (
    <ul className="grid gap-3 border-b pb-5">
      {items.map(({ id, quantity, variant }) => (
        <li key={id} className="flex items-center gap-3">
          <Thumb src={variant.imageUrl ?? variant.product.images[0]?.url} alt="" size={56} />
          <span className="flex-1 text-sm">
            <span className="block font-medium">{variant.product.title}</span>
            <span className="text-muted">{variant.options.length > 0 && `${variant.title}, `}Qty {quantity}</span>
          </span>
          <span className="text-sm tabular-nums">{money(variant.price * quantity, currency)}</span>
        </li>
      ))}
    </ul>
  );
}
