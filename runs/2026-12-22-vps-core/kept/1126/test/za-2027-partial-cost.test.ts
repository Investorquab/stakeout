import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import { D } from "../src/money";
import { computeZa2027 } from "../src/packs/za-2027";
import { leg, MAIN, opening, swap, USDC } from "./build";

const TOK = "TokenMint1111111111111111111111111111111111";
const wallets = [{ address: MAIN, label: "Main", proof: "signed" as const }];

describe("South Africa 2027: partial-cost sales are counted separately", () => {
  it("counts only the sales whose cost is partly unknown as partial", () => {
    // 500 TOK held from before the history starts, with no known cost; FIFO takes them first.
    const reading = readLedger({
      wallets,
      opening: [opening(MAIN, USDC, "1000", "1000"), opening(MAIN, TOK, "500", null)],
      events: [
        // Buys 500 TOK at a known cost of 500 USDC (sells 500 USDC held at known cost).
        swap(MAIN, "2026-04-01T10:00:00Z", leg(USDC, "500", "500"), leg(TOK, "500", "500")),
        // Sells 1,000 TOK: 500 unknown-cost lots plus 500 known-cost lots, so partial.
        swap(MAIN, "2026-06-01T10:00:00Z", leg(TOK, "1000", "1100"), leg(USDC, "1100", "1100")),
        // Sells 100 USDC held at known cost: fully known.
        swap(MAIN, "2026-07-01T10:00:00Z", leg(USDC, "100", "100"), leg(TOK, "100", "100")),
      ],
    });

    const report = computeZa2027(reading);
    const partial = reading.disposals.filter((d) => d.costStatus === "partial");
    const known = reading.disposals.filter((d) => d.costStatus === "known");

    expect(partial).toHaveLength(1);
    expect(known.length).toBeGreaterThan(0);
    expect(partial[0].mint).toBe(TOK);
    expect(report.counts.partialCost).toBe(partial.length);
    expect(report.counts.partialCost).toBeLessThan(report.counts.sales);
    expect(report.counts.sales).toBe(reading.disposals.length);
    expect(D(report.counts.unknownCost).isZero()).toBe(true);
  });
});
