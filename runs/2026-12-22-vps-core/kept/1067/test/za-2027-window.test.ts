import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import { computeZa2027 } from "../src/packs/za-2027";
import { leg, MAIN, opening, swap, USDC } from "./build";

const TOK = "TokenMint1111111111111111111111111111111111";
const wallets = [{ address: MAIN, label: "Main", proof: "signed" as const }];

/** Holds 4,000 TOK at cost since 1 Jun 2025, then sells 1,000 TOK at each of the given times for $1,100. */
function salesAt(...times: string[]) {
  return readLedger({
    wallets,
    opening: [opening(MAIN, TOK, "4000", "4000")],
    events: times.map((at) => swap(MAIN, at, leg(TOK, "1000", "1100"), leg(USDC, "1100", "1100"))),
  });
}

describe("South Africa 2027: the tax-year window", () => {
  it("excludes sales before 1 Mar 2026 and keeps the 1 Mar 2026 and 28 Feb 2027 boundaries", () => {
    const sales = [
      "2025-06-01T10:00:00Z", // well before the year
      "2026-02-28T10:00:00Z", // the day before the year starts (28 Feb 2026, South Africa)
      "2026-02-28T22:30:00Z", // 00:30 on 1 Mar 2026 in South Africa: first day of the year
      "2027-02-28T21:30:00Z", // 23:30 on 28 Feb 2027 in South Africa: last day of the year
    ];
    const r = computeZa2027(salesAt(...sales));
    expect(r.rows.map((row) => row.date).sort()).toEqual(["2026-03-01", "2027-02-28"]);
    expect(r.counts.sales).toBe(2);
    expect(r.totals.gainUsd.toFixed(2)).toBe("200.00");
  });

  it("excludes a sale well before the year on its own", () => {
    const r = computeZa2027(salesAt("2025-06-01T10:00:00Z"));
    expect(r.rows).toHaveLength(0);
    expect(r.counts.sales).toBe(0);
  });
});
