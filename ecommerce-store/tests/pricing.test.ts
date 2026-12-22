import { describe, expect, it } from 'vitest';
import { parseMoney } from '@/lib/format';
import { computeTotals, discountPerLine } from '@/lib/pricing';

const line = (productId: string, unitPrice: number, quantity = 1, taxable = true) => ({ productId, unitPrice, quantity, taxable });

describe('computeTotals', () => {
  it('taxes the discounted price, not the original one', () => {
    const totals = computeTotals({
      lines: [line('a', 10_000)],
      discount: { type: 'PERCENTAGE', value: 10 },
      shipping: 500,
      tax: { rateBps: 1000, taxesShipping: false },
    });
    expect(totals).toMatchObject({ subtotal: 10_000, discountTotal: 1000, taxTotal: 900, total: 10_400, amountDue: 10_400 });
  });

  it('taxes shipping only when the rate says so and skips untaxed products', () => {
    const lines = [line('a', 1000), line('b', 5000, 1, false)];
    expect(computeTotals({ lines, shipping: 1000, tax: { rateBps: 1000, taxesShipping: true } }).taxTotal).toBe(200);
    expect(computeTotals({ lines, shipping: 1000, tax: { rateBps: 1000, taxesShipping: false } }).taxTotal).toBe(100);
  });

  it('never discounts below zero', () => {
    expect(computeTotals({ lines: [line('a', 500)], discount: { type: 'FIXED', value: 2000 }, shipping: 0 }).total).toBe(0);
  });

  it('spends a gift card on the final total including tax and shipping', () => {
    const totals = computeTotals({ lines: [line('a', 1000)], shipping: 500, giftCardBalance: 10_000 });
    expect(totals).toMatchObject({ total: 1500, giftCardTotal: 1500, amountDue: 0 });
  });

  it('makes shipping free with a free shipping code', () => {
    expect(computeTotals({ lines: [line('a', 1000)], discount: { type: 'FREE_SHIPPING', value: 0 }, shipping: 500 }).total).toBe(1000);
  });
});

describe('discountPerLine', () => {
  it('splits awkward amounts without losing a cent', () => {
    const parts = discountPerLine([line('a', 333), line('b', 333), line('c', 334)], { type: 'FIXED', value: 100 });
    expect(parts.reduce((a, b) => a + b)).toBe(100);
  });

  it('only touches products in scope', () => {
    const parts = discountPerLine([line('a', 1000), line('b', 1000)], { type: 'PERCENTAGE', value: 50, productIds: new Set(['b']) });
    expect(parts).toEqual([0, 500]);
  });
});

describe('parseMoney', () => {
  it.each([['19.99', 1999], ['1,299.5', 129_950], ['0', 0], ['-5', null], ['abc', null], ['1.999', null], ['', null]])('%s', (input, expected) => {
    expect(parseMoney(input)).toBe(expected);
  });
});
