import { describe, expect, it } from "vitest";
import {
  FREE_SHIPPING_FROM,
  SHIPPING_FEE,
  shipping,
} from "../src/cart.js";

describe("shipping threshold", () => {
  it("charges SHIPPING_FEE just below FREE_SHIPPING_FROM", () => {
    expect(shipping(FREE_SHIPPING_FROM - 1)).toBe(SHIPPING_FEE);
  });

  it("is free exactly at FREE_SHIPPING_FROM", () => {
    expect(shipping(FREE_SHIPPING_FROM)).toBe(0);
  });

  it("is free well above FREE_SHIPPING_FROM", () => {
    expect(shipping(FREE_SHIPPING_FROM + 1000)).toBe(0);
  });
});
