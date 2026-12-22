import { describe, expect, it } from "vitest";
import { FREE_SHIPPING_FROM, SHIPPING_FEE, shipping } from "../src/cart.js";

describe("shipping threshold boundary", () => {
  it("grants free shipping exactly at the threshold (inclusive)", () => {
    expect(shipping(FREE_SHIPPING_FROM)).toBe(0);
  });

  it("still charges the fee one cent below the threshold", () => {
    expect(shipping(FREE_SHIPPING_FROM - 1)).toBe(SHIPPING_FEE);
  });
});
