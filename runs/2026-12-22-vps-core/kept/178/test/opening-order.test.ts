import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import { BONK, leg, MAIN, opening, swap, USDC } from "./build";

describe("opening lots are consumed oldest first, whatever order they are given in", () => {
  it("sells the earliest lot first when the newer lot is listed first", () => {
    // Two opening lots of BONK: the newer one (Sep 2025, 10 for $200) is listed first,
    // the older one (Mar 2025, 10 for $50) second. Selling 10 must consume the older lot.
    const newer = { ...opening(MAIN, BONK, "10", "200"), acquiredAt: Date.parse("2025-09-01T00:00:00Z") / 1000 };
    const older = { ...opening(MAIN, BONK, "10", "50"), acquiredAt: Date.parse("2025-03-01T00:00:00Z") / 1000 };
    const r = readLedger({
      wallets: [{ address: MAIN, label: "Main", proof: "signed" }],
      events: [swap(MAIN, "2026-02-01T10:00:00Z", leg(BONK, "10", "100"), leg(USDC, "100", "100"))],
      opening: [newer, older],
    });

    const sale = r.disposals.find((d) => d.mint === BONK);
    expect(sale?.slices).toHaveLength(1);
    expect(sale?.slices[0]?.lotId).toBe("opening:0");
    expect(sale?.slices[0]?.costUsd?.toString()).toBe("50");
    expect(sale?.slices[0]?.acquiredAt).toBe(older.acquiredAt);
    expect(sale?.costUsd.toString()).toBe("50");
    expect(sale?.gainUsd?.toString()).toBe("50");

    // The newer lot is what remains, at its full $200 cost.
    const left = r.lotsLeft.find((l) => l.mint === BONK);
    expect(left?.id).toBe("opening:1");
    expect(left?.qty.toString()).toBe("10");
    expect(left?.costUsd?.toString()).toBe("200");
    expect(left?.acquiredAt).toBe(newer.acquiredAt);
  });
});
