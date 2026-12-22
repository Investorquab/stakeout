import { describe, expect, it } from "vitest";
import { canFulfil } from "../src/stock.js";

describe("canFulfil shortfalls", () => {
  it("returns false when one item's qty exceeds stock on hand", () => {
    const stock = { apple: 5, pear: 1 };
    expect(
      canFulfil(stock, [
        { sku: "apple", qty: 2 },
        { sku: "pear", qty: 3 },
      ]),
    ).toBe(false);
  });

  it("returns false when the sku is missing from stock", () => {
    expect(canFulfil({ apple: 5 }, [{ sku: "kiwi", qty: 1 }])).toBe(false);
  });

  it("returns true when every item is fully stocked", () => {
    const stock = { apple: 5, pear: 1 };
    expect(
      canFulfil(stock, [
        { sku: "apple", qty: 5 },
        { sku: "pear", qty: 1 },
      ]),
    ).toBe(true);
  });
});
