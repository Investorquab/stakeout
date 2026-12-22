import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import { D } from "../src/money";
import { computeZa2027, ZA_USD_RATE } from "../src/packs/za-2027";
import { BONK, DEAD, leg, MAIN, opening, swap, USDC } from "./build";

const TOK = "TokenMint1111111111111111111111111111111111";
const wallets = [{ address: MAIN, label: "Main", proof: "signed" as const }];

/** Proceeds in dollars for a sale that realises `zar` rand against a $1,000 cost lot. */
const proceedsFor = (zar: number) => D(1000).plus(D(zar).div(ZA_USD_RATE.rate)).toString();

describe("South Africa 2027: unpriced disposals stay out of the rand totals", () => {
  it("skips an unpriced in-year sale in gains and losses and counts it once", () => {
    const reading = readLedger({
      wallets,
      opening: [opening(MAIN, USDC, "2000", "2000")],
      events: [
        swap(MAIN, "2026-04-01T10:00:00Z", leg(USDC, "2000", "2000"), leg(TOK, "2000", "2000")),
        // Priced gain of R100,000.
        swap(MAIN, "2026-06-01T10:00:00Z", leg(TOK, "1000", proceedsFor(100_000)), leg(USDC, proceedsFor(100_000), proceedsFor(100_000))),
        // Priced loss of R5,000.
        swap(MAIN, "2026-07-01T10:00:00Z", leg(TOK, "1000", proceedsFor(-5_000)), leg(USDC, proceedsFor(-5_000), proceedsFor(-5_000))),
        // In-year sale with no price on either leg: gainUsd is null.
        swap(MAIN, "2026-08-01T10:00:00Z", leg(DEAD, "5", null), leg(BONK, "1", null)),
      ],
    });

    let r!: ReturnType<typeof computeZa2027>;
    expect(() => {
      r = computeZa2027(reading, {});
    }).not.toThrow();

    // Four in-year sales: the opening USDC-for-TOK swap (zero gain) plus the three below.
    expect(r.rows).toHaveLength(4);
    expect(r.counts.sales).toBe(4);
    expect(r.counts.unpriced).toBe(1);

    const unpriced = r.rows.filter((row) => row.status === "unpriced");
    expect(unpriced).toHaveLength(1);
    expect(unpriced[0]?.gainZar).toBeNull();

    expect(r.totals.gainsZar.toFixed(0)).toBe("100000");
    expect(r.totals.lossesZar.toFixed(0)).toBe("-5000");
    expect(r.totals.netZar.toFixed(0)).toBe("95000");
  });
});
