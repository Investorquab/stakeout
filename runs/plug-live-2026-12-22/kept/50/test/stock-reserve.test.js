import { describe, expect, it } from "vitest";
import { reserve } from "../src/stock.js";

describe("reserve remaining counts", () => {
  it("subtracts the reserved quantity from the on-hand count", () => {
    const result = reserve({ A: 10 }, [{ sku: "A", qty: 3 }]);
    expect(result).toEqual({ A: 7 });
    expect(result.A).toBe(7);
  });

  it("subtracts each line when the same sku appears several times", () => {
    const result = reserve({ A: 10, B: 4 }, [
      { sku: "A", qty: 3 },
      { sku: "B", qty: 1 },
      { sku: "A", qty: 2 },
    ]);
    expect(result).toEqual({ A: 5, B: 3 });
  });

  it("leaves the input stock object unmutated", () => {
    const stock = { A: 10, B: 4 };
    const result = reserve(stock, [{ sku: "A", qty: 3 }]);
    expect(result).not.toBe(stock);
    expect(stock).toEqual({ A: 10, B: 4 });
  });

  it("still throws when a shortfall occurs on a repeated sku", () => {
    expect(() =>
      reserve({ A: 4 }, [
        { sku: "A", qty: 3 },
        { sku: "A", qty: 2 },
      ]),
    ).toThrow(/not enough stock for A/);
  });
});
