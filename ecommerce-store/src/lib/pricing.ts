export type PriceLine = { productId: string; unitPrice: number; quantity: number; taxable: boolean };

export type DiscountRule = {
  type: 'PERCENTAGE' | 'FIXED' | 'FREE_SHIPPING';
  value: number;
  /** Limits the discount to these products. */
  productIds?: Set<string>;
};

export type Totals = {
  subtotal: number;
  discountTotal: number;
  shippingTotal: number;
  taxTotal: number;
  total: number;
  giftCardTotal: number;
  amountDue: number;
};

export function subtotalOf(lines: PriceLine[]) {
  return lines.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0);
}

/** Splits a discount across lines in proportion to value; the parts always sum to the discount. */
export function discountPerLine(lines: PriceLine[], rule?: DiscountRule | null): number[] {
  const none = lines.map(() => 0);
  if (!rule || rule.type === 'FREE_SHIPPING') return none;

  const eligible = lines.map((line) =>
    !rule.productIds || rule.productIds.has(line.productId) ? line.unitPrice * line.quantity : 0,
  );
  const base = eligible.reduce((a, b) => a + b, 0);
  if (base === 0) return none;

  const discount = rule.type === 'PERCENTAGE' ? Math.round((base * Math.min(rule.value, 100)) / 100) : Math.min(rule.value, base);

  let allocatedBase = 0;
  let allocated = 0;
  return eligible.map((amount) => {
    allocatedBase += amount;
    const upTo = Math.round((discount * allocatedBase) / base);
    const share = upTo - allocated;
    allocated = upTo;
    return share;
  });
}

export function computeTotals(input: {
  lines: PriceLine[];
  discount?: DiscountRule | null;
  shipping: number;
  tax?: { rateBps: number; taxesShipping: boolean } | null;
  giftCardBalance?: number;
}): Totals {
  const { lines, discount, tax } = input;
  const subtotal = subtotalOf(lines);
  const perLine = discountPerLine(lines, discount);
  const discountTotal = perLine.reduce((a, b) => a + b, 0);
  const shippingTotal = discount?.type === 'FREE_SHIPPING' ? 0 : input.shipping;

  const taxableAmount =
    lines.reduce((sum, line, i) => sum + (line.taxable ? line.unitPrice * line.quantity - perLine[i] : 0), 0) +
    (tax?.taxesShipping ? shippingTotal : 0);
  const taxTotal = tax ? Math.round((taxableAmount * tax.rateBps) / 10_000) : 0;

  const total = subtotal - discountTotal + shippingTotal + taxTotal;
  const giftCardTotal = Math.min(input.giftCardBalance ?? 0, total);
  return { subtotal, discountTotal, shippingTotal, taxTotal, total, giftCardTotal, amountDue: total - giftCardTotal };
}
