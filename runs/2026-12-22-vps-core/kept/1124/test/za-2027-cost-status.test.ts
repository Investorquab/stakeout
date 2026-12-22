import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import { computeZa2027 } from "../src/packs/za-2027";
import { leg, MAIN, opening, swap, USDC } from "./build";

const TOK = "TokenMint1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const DEAD = "Dead111111111111111111111111111111111111pump";
const wallets = [{ address: MAIN, label: "Main", proof: "signed" as const }];

describe("South Africa 2027: sales counted by cost status", () => {
  // Three sales in the 2026-27 tax year, one per cost status. Each sells a coin
  // for USDC, so the only disposals are these three:
  //  - DEAD: no purchase on record, so its cost is unknown.
  //  - TOK: held from an opening lot with a known cost, so its cost is known.
  //  - BONK: 4 with a known cost and 6 with none, so the cost is partial.
  const r = readLedger({
    wallets,
    opening: [
      opening(MAIN, TOK, "10", "100"),
      opening(MAIN, BONK, "4", "40"),
      opening(MAIN, BONK, "6", null),
    ],
    events: [
      swap(MAIN, "2027-01-10T10:00:00Z", leg(DEAD, "10", "200"), leg(USDC, "200", "200")),
      swap(MAIN, "2027-01-20T10:00:00Z", leg(TOK, "10", "150"), leg(USDC, "150", "150")),
      swap(MAIN, "2027-02-01T10:00:00Z", leg(BONK, "10", "200"), leg(USDC, "200", "200")),
    ],
  });
  const report = computeZa2027(r);

  it("counts three sales, one unknown-cost and one partial-cost", () => {
    expect(report.counts.sales).toBe(3);
    expect(report.counts.unknownCost).toBe(1);
    expect(report.counts.partialCost).toBe(1);
    expect(report.counts.unpriced).toBe(0);
  });

  it("flags only the unknown-status row as unknown, not the rest", () => {
    const unknownRows = report.rows.filter((row) => row.disposal.costStatus === "unknown");
    expect(unknownRows.map((row) => row.disposal.mint)).toEqual([DEAD]);
    expect(report.counts.unknownCost).not.toBe(report.counts.sales - report.counts.unknownCost);
  });

  it("keeps the known-cost sale out of both the unknown and partial counts", () => {
    const known = report.rows.filter((row) => row.disposal.costStatus === "known");
    expect(known.map((row) => row.disposal.mint)).toEqual([TOK]);
    expect(report.counts.sales - report.counts.unknownCost - report.counts.partialCost).toBe(1);
  });
});
