import { describe, expect, it } from "vitest";
import {
  FREE_SHIPPING_FROM,
  SHIPPING_FEE,
  applyDiscount,
} from "../src/cart.js";

describe("FREESHIP discount", () => {
  it("takes the shipping fee off when the total reaches the threshold", () => {
    expect(applyDiscount(FREE_SHIPPING_FROM, "FREESHIP")).toBe(
      FREE_SHIPPING_FROM - SHIPPING_FEE,
    );
  });

  it("leaves the total unchanged just below the threshold", () => {
    expect(applyDiscount(FREE_SHIPPING_FROM - 1, "FREESHIP")).toBe(
      FREE_SHIPPING_FROM - 1,
    );
  });

  it("leaves the total unchanged for an unknown code at the threshold", () => {
    expect(applyDiscount(FREE_SHIPPING_FROM, "NOTACODE")).toBe(
      FREE_SHIPPING_FROM,
    );
  });
});
