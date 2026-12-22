import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import { computeZa2027 } from "../src/packs/za-2027";
import { leg, MAIN, opening, swap, USDC } from "./build";

const TOK = "TokenMint1111111111111111111111111111111111";
const TOK2 = "TokenMint2222222222222222222222222222222222";
const TOK3 = "TokenMint3333333333333333333333333333333333";
const wallets = [{ address: MAIN, label: "Main", proof: "signed" as const }];

describe("South Africa 2027: totals.gainUsd", () => {
  it("sums only the priced disposals, excluding an unpriced sale", () => {
    const reading = readLedger({
      wallets,
      opening: [
        opening(MAIN, TOK, "1000", "400"),
        opening(MAIN, TOK2, "500", "800"),
        opening(MAIN, TOK3, "200", "100"),
      ],
      events: [
        // Priced gain: 1,000 TOK (cost $400) sold for $1,000 => +$600.
        swap(MAIN, "2026-06-01T10:00:00Z", leg(TOK, "1000", "1000"), leg(USDC, "1000", "1000")),
        // Priced loss: 500 TOK2 (cost $800) sold for $300 => -$500.
        swap(MAIN, "2026-06-02T10:00:00Z", leg(TOK2, "500", "300"), leg(USDC, "300", "300")),
        // Unpriced: neither leg has a market value, so gainUsd is null.
        swap(
          MAIN,
          "2026-06-03T10:00:00Z",
          leg(TOK3, "200", null),
          leg(USDC, "50", null),
        ),
      ],
    });

    const r = computeZa2027(reading);

    expect(r.rows).toHaveLength(3);
    expect(r.counts.unpriced).toBe(1);
    expect(r.rows.filter((row) => row.status === "unpriced")).toHaveLength(1);
    // Exact sum of the two priced gainUsd values: 600 + (-500) = 100. Nonzero, so a zeroed total fails.
    expect(r.totals.gainUsd.toFixed(2)).toBe("100.00");
  });
});
