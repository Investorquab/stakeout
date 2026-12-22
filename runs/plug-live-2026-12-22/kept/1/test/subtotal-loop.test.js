import { describe, expect, it } from "vitest";
import { subtotal } from "../src/cart.js";

describe("subtotal loop body", () => {
  it("sums price times qty across every item", () => {
    expect(
      subtotal([
        { price: 2, qty: 3 },
        { price: 5, qty: 1 },
      ]),
    ).toBe(11);
  });

  it("gives a nonzero value for a non-empty cart", () => {
    expect(subtotal([{ price: 120, qty: 3 }])).not.toBe(0);
  });
});
