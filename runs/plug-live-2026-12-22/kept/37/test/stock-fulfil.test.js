import { describe, expect, it } from "vitest";
import { canFulfil } from "../src/stock.js";

describe("canFulfil shortfalls", () => {
  it("returns false when on-hand stock is lower than the requested qty", () => {
    expect(canFulfil({ A: 1 }, [{ sku: "A", qty: 2 }])).toBe(false);
  });

  it("returns false when one item in a multi-item order is short", () => {
    expect(
      canFulfil({ A: 5, B: 1 }, [
        { sku: "A", qty: 2 },
        { sku: "B", qty: 3 },
      ]),
    ).toBe(false);
  });

  it("returns false when a missing SKU (treated as 0) is requested", () => {
    expect(canFulfil({ A: 5 }, [{ sku: "Z", qty: 1 }])).toBe(false);
  });
});
