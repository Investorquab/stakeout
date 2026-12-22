import { describe, expect, it } from 'vitest';
import { SHIPPING_FEE, shipping, subtotal, total } from '../src/cart.js';

// subtotal 860 is below FREE_SHIPPING_FROM (5000), so shipping is SHIPPING_FEE.
const belowThreshold = [
  { sku: 'apple', price: 120, qty: 3 },
  { sku: 'pear', price: 250, qty: 2 },
];

// subtotal 5000 is at FREE_SHIPPING_FROM, so shipping is 0.
const freeShipping = [{ sku: 'desk', price: 2500, qty: 2 }];

describe('cart total', () => {
  it('adds the exact shipping fee below the free-shipping threshold', () => {
    const sum = subtotal(belowThreshold);
    expect(sum).toBe(860);
    expect(shipping(sum)).toBe(SHIPPING_FEE);
    expect(total(belowThreshold, undefined)).toBe(sum + SHIPPING_FEE);
    expect(total(belowThreshold, undefined)).toBe(1360);
  });

  it('applies a discount code on top of subtotal plus shipping', () => {
    expect(total(belowThreshold, 'SAVE10')).toBe(Math.round(1360 * 0.9));
    expect(total(belowThreshold, 'SAVE10')).toBe(1224);
  });

  it('charges no shipping at the free-shipping threshold', () => {
    const sum = subtotal(freeShipping);
    expect(sum).toBe(5000);
    expect(shipping(sum)).toBe(0);
    expect(total(freeShipping, undefined)).toBe(5000);
  });

  it('applies FREESHIP discount at the free-shipping threshold', () => {
    expect(total(freeShipping, 'FREESHIP')).toBe(5000 - SHIPPING_FEE);
  });
});
