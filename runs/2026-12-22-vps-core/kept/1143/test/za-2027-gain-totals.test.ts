import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import { D } from "../src/money";
import { computeZa2027 } from "../src/packs/za-2027";
import { BONK, DEAD, leg, MAIN, opening, swap, USDC } from "./build";

const TOK = "TokenMint1111111111111111111111111111111111";
const wallets = [{ address: MAIN, label: "Main", proof: "signed" as const }];

describe("South Africa 2027: USD gain totals skip unpriced disposals", () => {
  it("sums only the priced gainUsd values and counts the unpriced sale", () => {
    const reading = readLedger({
      wallets,
      opening: [opening(MAIN, USDC, "1000", "500"), opening(MAIN, DEAD, "5", "10")],
      events: [
        // Priced: sells 1,000 TOK (cost 500) for 1,500 USD, a gain of 1,000 USD.
        swap(MAIN, "2026-04-01T10:00:00Z", leg(USDC, "1000", "500"), leg(TOK, "1000", "500")),
        swap(MAIN, "2026-06-01T10:00:00Z", leg(TOK, "1000", "1500"), leg(USDC, "1500", "1500")),
        // Unpriced: sells 5 DEAD for 1 BONK with no price on either leg.
        swap(MAIN, "2026-07-01T10:00:00Z", leg(DEAD, "5", null), leg(BONK, "1", null)),
      ],
    });

    const report = computeZa2027(reading);

    // Three disposals: the USDC spent for TOK (gain 0), the TOK sale (gain 1,000), and the unpriced DEAD sale.
    expect(report.counts.sales).toBe(3);
    expect(report.counts.unpriced).toBe(1);
    expect(report.totals.gainUsd.toFixed(2)).toBe("1000.00");
    expect(report.totals.gainUsd.eq(D(1000))).toBe(true);
  });
});
