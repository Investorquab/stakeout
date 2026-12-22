import { describe, expect, it } from "vitest";
import { swapProceeds } from "../src/ledger";
import { BONK, leg, MAIN, swap, USDC } from "./build";

describe("swapProceeds", () => {
  it("prefers the sold leg's own market price when the bought leg has none", () => {
    const e = swap(MAIN, "2026-02-01T00:00:00Z", leg(BONK, "10", "100"), leg(USDC, "5", null));
    const r = swapProceeds(e);
    expect(r.usd).not.toBeNull();
    expect(r.usd?.toString()).toBe("100");
    expect(r.usd).toBe(e.sold.usd);
    expect(r.price).toBe(e.sold.price);
    expect(r.price.kind).toBe("trade");
  });

  it("uses the sold leg's market value, not the bought leg's, when both are market-priced", () => {
    const e = swap(MAIN, "2026-02-01T00:00:00Z", leg(BONK, "10", "100"), leg(USDC, "5", "250"));
    const r = swapProceeds(e);
    expect(r.usd?.toString()).toBe("100");
    expect(r.usd).toBe(e.sold.usd);
    expect(r.price).toBe(e.sold.price);
  });
});
