import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import { computeZa2027 } from "../src/packs/za-2027";
import { BONK, leg, MAIN, opening, swap, USDC } from "./build";

const wallets = [{ address: MAIN, label: "Main", proof: "signed" as const }];

describe("South Africa 2027: sale counts by cost status", () => {
  it("counts partial-cost sales on their own, not every sale", () => {
    const reading = readLedger({
      wallets,
      // 100 USDC at a known cost; 5 BONK bought with no recorded cost.
      opening: [opening(MAIN, USDC, "100", "100"), opening(MAIN, BONK, "5", null)],
      events: [
        // Sells the 5 BONK of unknown cost: unknown.
        swap(MAIN, "2026-05-01T10:00:00Z", leg(BONK, "5", "50"), leg(USDC, "50", "50")),
        // Sells 40 USDC of known cost for 4 BONK: known.
        swap(MAIN, "2026-06-01T10:00:00Z", leg(USDC, "40", "40"), leg(BONK, "4", "40")),
        // Sells 10 BONK: 4 at a known cost, 6 with none recorded: partial.
        swap(MAIN, "2026-07-01T10:00:00Z", leg(BONK, "10", "200"), leg(USDC, "200", "200")),
      ],
    });

    const statuses = reading.disposals.map((d) => d.costStatus).sort();
    expect(statuses).toEqual(["known", "partial", "unknown"]);

    const r = computeZa2027(reading);
    expect(r.counts.sales).toBe(3);
    expect(r.counts.unknownCost).toBe(1);
    expect(r.counts.partialCost).toBe(1);
    expect(r.counts.partialCost).not.toBe(r.counts.sales);
  });
});
