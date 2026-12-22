import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import { D } from "../src/money";
import { computeZa2027, ZA_USD_RATE } from "../src/packs/za-2027";
import { leg, MAIN, opening, swap, USDC } from "./build";

const TOK = "TokenMint1111111111111111111111111111111111";
const wallets = [{ address: MAIN, label: "Main", proof: "signed" as const }];

describe("South Africa 2027: an unpriced disposal in the year", () => {
  // Buys 2,000 TOK for $2,000, then sells 1,000 for $1,500 (priced) and 1,000 with no price at all.
  const reading = readLedger({
    wallets,
    opening: [opening(MAIN, USDC, "2000", "2000")],
    events: [
      swap(MAIN, "2026-04-01T10:00:00Z", leg(USDC, "2000", "2000"), leg(TOK, "2000", "2000")),
      swap(MAIN, "2026-06-01T10:00:00Z", leg(TOK, "1000", "1500"), leg(USDC, "1500", "1500")),
      swap(MAIN, "2026-06-02T10:00:00Z", leg(TOK, "1000", null), leg(USDC, "1000", null)),
    ],
  });

  it("does not throw, and totals cover only the priced sale", () => {
    const r = computeZa2027(reading);
    // Priced gain: $1,500 proceeds less $1,000 cost = $500, at the pack's rate.
    const priced = D(500).times(ZA_USD_RATE.rate);
    expect(r.totals.gainsZar.toFixed(2)).toBe(priced.toFixed(2));
    expect(r.totals.lossesZar.toFixed(2)).toBe("0.00");
    expect(r.totals.netZar.toFixed(2)).toBe(priced.toFixed(2));
    expect(r.counts.unpriced).toBe(1);
  });
});
