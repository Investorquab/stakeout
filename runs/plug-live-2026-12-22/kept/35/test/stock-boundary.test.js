import { describe, expect, it } from "vitest";
import { canFulfil } from "../src/stock.js";

describe("canFulfil boundary", () => {
  it("fulfils an order whose qty exactly equals stock on hand", () => {
    expect(canFulfil({ A: 2 }, [{ sku: "A", qty: 2 }])).toBe(true);
  });

  it("rejects an order one above stock on hand", () => {
    expect(canFulfil({ A: 2 }, [{ sku: "A", qty: 3 }])).toBe(false);
  });
});
