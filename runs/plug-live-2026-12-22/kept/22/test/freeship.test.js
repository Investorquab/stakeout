import { describe, expect, it } from "vitest";
import { applyDiscount, FREE_SHIPPING_FROM, SHIPPING_FEE } from "../src/cart.js";

describe("FREESHIP discount", () => {
  it("removes the shipping fee at and above the threshold", () => {
    expect(applyDiscount(FREE_SHIPPING_FROM, "FREESHIP")).toBe(
      FREE_SHIPPING_FROM - SHIPPING_FEE,
    );
    expect(applyDiscount(9000, "FREESHIP")).toBe(9000 - SHIPPING_FEE);
  });

  it("leaves the total unchanged below the threshold", () => {
    expect(applyDiscount(FREE_SHIPPING_FROM - 1, "FREESHIP")).toBe(
      FREE_SHIPPING_FROM - 1,
    );
  });

  it("does not apply the FREESHIP fee waiver to an empty code", () => {
    expect(applyDiscount(9000, "")).toBe(9000);
    expect(applyDiscount(FREE_SHIPPING_FROM, "")).toBe(FREE_SHIPPING_FROM);
  });
});
