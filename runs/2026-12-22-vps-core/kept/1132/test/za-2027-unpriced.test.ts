import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import { D } from "../src/money";
import { computeZa2027 } from "../src/packs/za-2027";
import { leg, MAIN, opening, swap, USDC } from "./build";

const TOK = "TokenMint1111111111111111111111111111111111";
const wallets = [{ address: MAIN, label: "Main", proof: "signed" as const }];

describe("South Africa 2027: unpriced sales are counted separately", () => {
  it("counts only the unpriced in-year sales as unpriced, not every sale", () => {
    const report = computeZa2027(
      readLedger({
        wallets,
        opening: [opening(MAIN, USDC, "1000", "1000")],
        events: [
          // Buy 1,000 TOK for $1,000 in the tax year.
          swap(MAIN, "2026-04-01T10:00:00Z", leg(USDC, "1000", "1000"), leg(TOK, "1000", "1000")),
          // Priced sale of 500 TOK at $600: a counted disposal.
          swap(MAIN, "2026-05-01T10:00:00Z", leg(TOK, "500", "600"), leg(USDC, "600", "600")),
          // Unpriced sale of 500 TOK: neither leg has a USD value, so the gain is null.
          swap(MAIN, "2026-06-01T10:00:00Z", leg(TOK, "500", null), leg(USDC, "500", null)),
        ],
      }),
    );

    const unpricedRows = report.rows.filter((r) => r.status === "unpriced");
    const pricedRows = report.rows.filter((r) => r.status === "counted");
    // The opening USDC spent in the first swap is also a priced disposal, so there are three rows.
    expect(unpricedRows).toHaveLength(1);
    expect(pricedRows).toHaveLength(2);

    expect(report.counts.sales).toBe(report.rows.length);
    expect(report.counts.sales).toBe(3);
    expect(report.counts.unpriced).toBe(unpricedRows.length);
    expect(report.counts.unpriced).toBe(1);
    expect(report.counts.unpriced).not.toBe(report.counts.sales);
    expect(D(report.totals.gainUsd).toFixed(2)).toBe("100.00");
  });
});
