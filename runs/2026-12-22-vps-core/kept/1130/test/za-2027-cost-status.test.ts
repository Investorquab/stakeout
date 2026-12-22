import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import { computeZa2027 } from "../src/packs/za-2027";
import { BONK, DEAD, leg, MAIN, opening, swap, USDC } from "./build";

const TOK = "TokenMint1111111111111111111111111111111111";
const wallets = [{ address: MAIN, label: "Main", proof: "signed" as const }];

describe("South Africa 2027: counts of disposals by cost status", () => {
  it("counts only the partial-cost disposals as partial, not the others", () => {
    const r = readLedger({
      wallets,
      opening: [opening(MAIN, USDC, "1000", "1000"), opening(MAIN, BONK, "4", "40")],
      events: [
        // Known: sells 4 BONK held at a cost of $40.
        swap(MAIN, "2026-06-01T10:00:00Z", leg(BONK, "4", "80"), leg(USDC, "80", "80")),
        // Buys 4 TOK for $40 of USDC; the USDC spent is itself a known-cost disposal.
        swap(MAIN, "2026-06-02T10:00:00Z", leg(USDC, "40", "40"), leg(TOK, "4", "40")),
        // Partial: sells 10 TOK, of which 4 have a known cost and 6 have no record.
        swap(MAIN, "2026-06-03T10:00:00Z", leg(TOK, "10", "200"), leg(USDC, "200", "200")),
        // Unknown: sells 5 DEAD with no purchase on record at all.
        swap(MAIN, "2026-06-04T10:00:00Z", leg(DEAD, "5", "50"), leg(USDC, "50", "50")),
      ],
    });
    const report = computeZa2027(r);

    const partial = report.rows.filter((row) => row.disposal.costStatus === "partial");
    const nonPartial = report.rows.filter((row) => row.disposal.costStatus !== "partial");
    expect(partial).toHaveLength(1);
    expect(partial[0]?.disposal.mint).toBe(TOK);
    expect(nonPartial.length).toBeGreaterThan(0);

    expect(report.counts.partialCost).toBe(partial.length);
    expect(report.counts.partialCost).toBe(1);
    expect(report.counts.partialCost).not.toBe(nonPartial.length);
    expect(report.counts.unknownCost).toBe(1);
    expect(report.counts.sales).toBe(report.rows.length);
  });
});
