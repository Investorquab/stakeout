import { describe, expect, it } from "vitest";
import { FREE_SHIPPING_FROM, SHIPPING_FEE, applyDiscount } from "../src/cart.js";

describe("applyDiscount free shipping code", () => {
  it("does not waive shipping for other codes at the free-shipping threshold", () => {
    const total = FREE_SHIPPING_FROM;
    expect(applyDiscount(total, "OTHER")).toBe(total);
    expect(applyDiscount(total, "")).toBe(total);
    expect(applyDiscount(total, undefined)).toBe(total);
  });

  it("waives shipping for FREESHIP at the same threshold total", () => {
    const total = FREE_SHIPPING_FROM;
    expect(applyDiscount(total, "FREESHIP")).toBe(total - SHIPPING_FEE);
  });
});
