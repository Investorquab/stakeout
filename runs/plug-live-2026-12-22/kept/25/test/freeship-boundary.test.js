import { describe, expect, it } from "vitest";
import {
  applyDiscount,
  FREE_SHIPPING_FROM,
  SHIPPING_FEE,
} from "../src/cart.js";

describe("FREESHIP boundary", () => {
  it("leaves the total unchanged just below FREE_SHIPPING_FROM", () => {
    const total = FREE_SHIPPING_FROM - 1;
    expect(applyDiscount(total, "FREESHIP")).toBe(total);
  });

  it("removes the shipping fee exactly at FREE_SHIPPING_FROM", () => {
    const total = FREE_SHIPPING_FROM;
    expect(applyDiscount(total, "FREESHIP")).toBe(total - SHIPPING_FEE);
  });

  it("removes the shipping fee above FREE_SHIPPING_FROM", () => {
    const total = FREE_SHIPPING_FROM + 1000;
    expect(applyDiscount(total, "FREESHIP")).toBe(total - SHIPPING_FEE);
  });
});
