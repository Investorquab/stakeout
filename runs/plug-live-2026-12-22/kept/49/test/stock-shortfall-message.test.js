import { describe, expect, it } from "vitest";
import { reserve } from "../src/stock.js";

describe("stock shortfall message", () => {
  it("names the sku and both quantities when stock is short", () => {
    expect(() => reserve({ A: 1 }, [{ sku: "A", qty: 3 }])).toThrow(
      "not enough stock for A: have 1, need 3",
    );
  });
});
