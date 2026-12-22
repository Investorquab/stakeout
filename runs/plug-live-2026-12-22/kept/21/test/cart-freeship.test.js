import { describe, expect, it } from "vitest";
import { applyDiscount, FREE_SHIPPING_FROM, SHIPPING_FEE } from "../src/cart.js";

describe("FREESHIP discount", () => {
  it("leaves the total unchanged for unknown codes at or above the threshold", () => {
    expect(applyDiscount(FREE_SHIPPING_FROM, "BOGUS")).toBe(FREE_SHIPPING_FROM);
    expect(applyDiscount(FREE_SHIPPING_FROM + 1000, "BOGUS")).toBe(FREE_SHIPPING_FROM + 1000);
    expect(applyDiscount(FREE_SHIPPING_FROM + 1000, undefined)).toBe(FREE_SHIPPING_FROM + 1000);
  });

  it("takes the shipping fee off FREESHIP at or above the threshold", () => {
    expect(applyDiscount(FREE_SHIPPING_FROM, "FREESHIP")).toBe(FREE_SHIPPING_FROM - SHIPPING_FEE);
    expect(applyDiscount(6000, "FREESHIP")).toBe(6000 - SHIPPING_FEE);
  });

  it("leaves the total unchanged for FREESHIP below the threshold", () => {
    expect(applyDiscount(FREE_SHIPPING_FROM - 1, "FREESHIP")).toBe(FREE_SHIPPING_FROM - 1);
  });
});
