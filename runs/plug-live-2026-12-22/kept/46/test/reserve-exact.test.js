import { describe, expect, it } from "vitest";
import { reserve } from "../src/stock.js";

describe("reserve at exact on-hand quantity", () => {
  it("allows reserving exactly the on-hand quantity and leaves zero", () => {
    expect(() => reserve({ A: 3 }, [{ sku: "A", qty: 3 }])).not.toThrow();
    expect(reserve({ A: 3 }, [{ sku: "A", qty: 3 }])).toEqual({ A: 0 });
  });

  it("still throws when asking one above the on-hand quantity", () => {
    expect(() => reserve({ A: 3 }, [{ sku: "A", qty: 4 }])).toThrow(
      "not enough stock for A: have 3, need 4",
    );
  });
});
