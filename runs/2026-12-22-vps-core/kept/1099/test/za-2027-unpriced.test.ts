import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import { D } from "../src/money";
import { computeZa2027 } from "../src/packs/za-2027";
import { BONK, leg, MAIN, opening, swap, USDC } from "./build";

const TOK = "TokenMint1111111111111111111111111111111111";
const wallets = [{ address: MAIN, label: "Main", proof: "signed" as const }];

describe("South Africa 2027: priced and unpriced disposals", () => {
  it("marks a priced sale counted and an unpriced sale unpriced, counting only the latter", () => {
    const reading = readLedger({
      wallets,
      opening: [
        opening(MAIN, TOK, "1000", "1000"),
        opening(MAIN, BONK, "500", "100"),
      ],
      events: [
        // Priced: 1,000 TOK sold for $1,500 of USDC, so a gain of $500.
        swap(MAIN, "2026-06-01T10:00:00Z", leg(TOK, "1000", "1500"), leg(USDC, "1500", "1500")),
        // Unpriced: neither leg has a market price, so the proceeds and gain are unknown.
        swap(MAIN, "2026-07-01T10:00:00Z", leg(BONK, "500", null), leg(USDC, "300", null)),
      ],
    });

    const report = computeZa2027(reading);

    const priced = report.rows.find((r) => r.disposal.mint === TOK);
    const unpriced = report.rows.find((r) => r.disposal.mint === BONK);
    expect(priced).toBeDefined();
    expect(unpriced).toBeDefined();
    expect(priced?.disposal.gainUsd).not.toBeNull();
    expect(unpriced?.disposal.gainUsd).toBeNull();

    expect(priced?.status).toBe("counted");
    expect(priced?.gainZar).not.toBeNull();
    expect(unpriced?.status).toBe("unpriced");
    expect(unpriced?.gainZar).toBeNull();

    expect(report.counts.sales).toBe(2);
    expect(report.counts.unpriced).toBe(1);
    expect(D(report.totals.gainUsd).toFixed(2)).toBe("500.00");
  });
});
