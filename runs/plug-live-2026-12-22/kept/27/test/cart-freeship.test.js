import { describe, expect, it } from "vitest";
import { applyDiscount } from "../src/cart.js";

describe("FREESHIP discount", () => {
  it("subtracts the shipping fee at the free-shipping threshold", () => {
    // threshold is 5000, shipping fee is 500
    expect(applyDiscount(5000, "FREESHIP")).toBe(4500);
  });

  it("subtracts the shipping fee above the threshold", () => {
    expect(applyDiscount(7000, "FREESHIP")).toBe(6500);
  });

  it("returns a total just below the threshold unchanged", () => {
    expect(applyDiscount(4999, "FREESHIP")).toBe(4999);
  });
});
