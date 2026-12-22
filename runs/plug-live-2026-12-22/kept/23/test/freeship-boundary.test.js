import { describe, expect, it } from "vitest";
import { FREE_SHIPPING_FROM, SHIPPING_FEE, applyDiscount } from "../src/cart.js";

describe("FREESHIP discount boundary", () => {
  it("leaves the total unchanged just below FREE_SHIPPING_FROM", () => {
    const total = FREE_SHIPPING_FROM - 1;
    expect(applyDiscount(total, "FREESHIP")).toBe(total);
  });

  it("removes the shipping fee at exactly FREE_SHIPPING_FROM", () => {
    expect(applyDiscount(FREE_SHIPPING_FROM, "FREESHIP")).toBe(
      FREE_SHIPPING_FROM - SHIPPING_FEE,
    );
  });
});
