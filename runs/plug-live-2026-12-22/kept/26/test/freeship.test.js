import { describe, expect, it } from "vitest";
import { applyDiscount } from "../src/cart.js";

// SHIPPING_FEE = 500, FREE_SHIPPING_FROM = 5000 (see src/cart.js).

describe("FREESHIP discount", () => {
  it("subtracts the shipping fee at the free-shipping threshold", () => {
    expect(applyDiscount(5000, "FREESHIP")).toBe(4500);
  });

  it("subtracts the shipping fee above the threshold", () => {
    expect(applyDiscount(6000, "FREESHIP")).toBe(5500);
  });

  it("leaves a total below the threshold unchanged", () => {
    expect(applyDiscount(4999, "FREESHIP")).toBe(4999);
  });
});
