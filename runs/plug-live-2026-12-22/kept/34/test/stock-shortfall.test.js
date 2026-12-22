import { describe, expect, it } from "vitest";
import { canFulfil } from "../src/stock.js";

describe("canFulfil shortfall", () => {
  it("returns false when stock on hand is lower than the requested qty", () => {
    expect(canFulfil({ A: 1 }, [{ sku: "A", qty: 2 }])).toBe(false);
  });

  it("returns false when an unknown sku is requested", () => {
    expect(canFulfil({ A: 1 }, [{ sku: "B", qty: 1 }])).toBe(false);
  });

  it("returns false when one item is short even though the others are covered", () => {
    const stock = { A: 5, B: 1 };
    const items = [
      { sku: "A", qty: 1 },
      { sku: "B", qty: 3 },
      { sku: "A", qty: 1 },
    ];
    expect(canFulfil(stock, items)).toBe(false);
  });

  it("returns true when every item is covered", () => {
    const stock = { A: 5, B: 3 };
    const items = [
      { sku: "A", qty: 2 },
      { sku: "B", qty: 3 },
    ];
    expect(canFulfil(stock, items)).toBe(true);
  });
});
