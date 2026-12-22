import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import { computeZa2027 } from "../src/packs/za-2027";
import { BONK, leg, MAIN, opening, swap, USDC } from "./build";

const TOK = "TokenMint1111111111111111111111111111111111";
const wallets = [{ address: MAIN, label: "Main", proof: "signed" as const }];

describe("South Africa 2027: unpriced disposals", () => {
  it("leaves unpriced sales out of the USD total without failing", () => {
    const r = readLedger({
      wallets,
      opening: [opening(MAIN, USDC, "1000", "1000"), opening(MAIN, BONK, "500", "500")],
      events: [
        // Priced: buy 1,000 TOK for $1,000, then sell them for $1,250, a $250 gain.
        swap(MAIN, "2026-04-01T10:00:00Z", leg(USDC, "1000", "1000"), leg(TOK, "1000", "1000")),
        swap(MAIN, "2026-06-01T10:00:00Z", leg(TOK, "1000", "1250"), leg(USDC, "1250", "1250")),
        // Unpriced: sell 500 BONK with no market price on either leg.
        swap(MAIN, "2026-07-01T10:00:00Z", leg(BONK, "500", null), leg(USDC, "500", null)),
      ],
    });

    let report!: ReturnType<typeof computeZa2027>;
    expect(() => {
      report = computeZa2027(r);
    }).not.toThrow();

    // Only the priced $250 gain counts toward the USD total.
    expect(report.totals.gainUsd.toFixed(2)).toBe("250.00");
    expect(report.counts.unpriced).toBe(1);
    expect(report.counts.sales).toBe(3);
    expect(report.rows.filter((row) => row.status === "unpriced")).toHaveLength(1);
  });
});
