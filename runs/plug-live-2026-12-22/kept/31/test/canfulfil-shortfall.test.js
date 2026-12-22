import { describe, expect, it } from "vitest";
import { canFulfil } from "../src/stock.js";

describe("canFulfil shortfall", () => {
  it("returns false when stock on hand is below the requested qty", () => {
    const stock = { A: 1 };
    expect(canFulfil(stock, [{ sku: "A", qty: 2 }])).toBe(false);
  });

  it("returns false when a SKU is missing from stock and qty > 0", () => {
    const stock = { A: 5 };
    expect(canFulfil(stock, [{ sku: "B", qty: 1 }])).toBe(false);
  });

  it("returns false if any one item in the order is short", () => {
    const stock = { A: 5, B: 0 };
    expect(
      canFulfil(stock, [
        { sku: "A", qty: 1 },
        { sku: "B", qty: 1 },
      ]),
    ).toBe(false);
  });

  it("returns true when stock exactly covers the requested qty", () => {
    const stock = { A: 2 };
    expect(canFulfil(stock, [{ sku: "A", qty: 2 }])).toBe(true);
  });
});
