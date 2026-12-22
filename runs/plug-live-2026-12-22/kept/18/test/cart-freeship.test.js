import { describe, expect, it } from "vitest";
import { FREE_SHIPPING_FROM, SHIPPING_FEE, applyDiscount } from "../src/cart.js";

describe("FREESHIP discount", () => {
  it("removes the shipping fee at or above the threshold", () => {
    expect(applyDiscount(6000, "FREESHIP")).toBe(6000 - SHIPPING_FEE);
    expect(applyDiscount(FREE_SHIPPING_FROM, "FREESHIP")).toBe(
      FREE_SHIPPING_FROM - SHIPPING_FEE,
    );
  });

  it("leaves the total unchanged below the threshold", () => {
    expect(applyDiscount(FREE_SHIPPING_FROM - 1, "FREESHIP")).toBe(
      FREE_SHIPPING_FROM - 1,
    );
  });

  it("leaves the total unchanged for a different code", () => {
    expect(applyDiscount(6000, "NOPE")).toBe(6000);
  });
});
