import { describe, expect, it } from "vitest";
import { subtotal } from "../src/cart.js";

describe("subtotal quantities", () => {
  it("multiplies price by qty for a single item with qty > 1", () => {
    expect(subtotal([{ sku: "x", price: 5, qty: 3 }])).toBe(15);
  });

  it("sums price * qty across items with differing prices and quantities", () => {
    const cart = [
      { sku: "a", price: 5, qty: 3 },
      { sku: "b", price: 120, qty: 3 },
      { sku: "c", price: 250, qty: 2 },
    ];
    expect(subtotal(cart)).toBe(15 + 360 + 500);
  });
});
