import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import { BONK, leg, MAIN, opening, swap, USDC } from "./build";

describe("opening lots keep distinct ids", () => {
  it("gives each opening lot its own id and lets a sale draw on both", () => {
    // Two opening lots of BONK: 10 for $10, then 5 for $20 (acquired later).
    const lots = [
      { ...opening(MAIN, BONK, "10", "10"), acquiredAt: 1 },
      { ...opening(MAIN, BONK, "5", "20"), acquiredAt: 2 },
    ];
    // Sell 12 BONK: FIFO takes all 10 of the first lot and 2 of the second.
    const r = readLedger({
      wallets: [{ address: MAIN, label: "Main", proof: "signed" }],
      events: [swap(MAIN, "2026-03-01T10:00:00Z", leg(BONK, "12", "120"), leg(USDC, "120", "120"))],
      opening: lots,
    });

    const sale = r.disposals.find((d) => d.mint === BONK);
    expect(sale?.slices.map((s) => s.lotId)).toEqual(["opening:0", "opening:1"]);
    expect(sale?.slices.map((s) => s.qty.toString())).toEqual(["10", "2"]);
    // Cost: 10 from the first lot, plus 2 of 5 units at $20 from the second, so $18.
    expect(sale?.costUsd.toString()).toBe("18");

    // The second lot keeps its own id with the 3 units left at $12.
    const left = r.lotsLeft.filter((l) => l.mint === BONK);
    expect(left.map((l) => l.id)).toEqual(["opening:1"]);
    expect(left[0]?.qty.toString()).toBe("3");
    expect(left[0]?.costUsd?.toString()).toBe("12");
  });
});
