import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import { computeZa2027 } from "../src/packs/za-2027";
import { leg, MAIN, opening, swap, USDC, DEAD } from "./build";

const TOK = "TokenMint1111111111111111111111111111111111";
const wallets = [{ address: MAIN, label: "Main", proof: "signed" as const }];

describe("South Africa 2027: unpriced disposals are left out of USD totals", () => {
  it("sums only priced gains and counts the unpriced sale", () => {
    const reading = readLedger({
      wallets,
      opening: [opening(MAIN, TOK, "1000", "1000"), opening(MAIN, DEAD, "5", "10")],
      events: [
        // Priced: sells 1,000 TOK at cost $1,000 for $1,100, a gain of $100.
        swap(MAIN, "2026-06-01T10:00:00Z", leg(TOK, "1000", "1100"), leg(USDC, "1100", "1100")),
        // Unpriced: sells 5 DEAD with no USD value, inside the 2026/27 year.
        swap(MAIN, "2026-07-01T10:00:00Z", leg(DEAD, "5", null), leg(USDC, "5", null)),
      ],
    });
    const r = computeZa2027(reading);
    expect(r.counts.unpriced).toBe(1);
    expect(r.rows).toHaveLength(2);
    expect(r.totals.gainUsd.toFixed(2)).toBe("100.00");
  });
});
