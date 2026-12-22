import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import { D } from "../src/money";
import { computeZa2027 } from "../src/packs/za-2027";
import { leg, MAIN, opening, swap, USDC } from "./build";

const TOK = "TokenMint1111111111111111111111111111111111";
const wallets = [{ address: MAIN, label: "Main", proof: "signed" as const }];

describe("South Africa 2027: priced and unpriced disposals", () => {
  it("marks a priced sale counted and a sale with no USD value unpriced", () => {
    const r = computeZa2027(
      readLedger({
        wallets,
        // 2,000 TOK held at a cost of $2,000: the first sale takes 1,000 of them at $1,000.
        opening: [opening(MAIN, TOK, "2000", "2000")],
        events: [
          // Priced: sells 1,000 TOK for $1,500, gain $500.
          swap(MAIN, "2026-05-01T10:00:00Z", leg(TOK, "1000", "1500"), leg(USDC, "1500", "1500")),
          // Unpriced: neither leg has a market value, so the gain is unknown.
          swap(MAIN, "2026-06-01T10:00:00Z", leg(TOK, "1000", null), leg(USDC, "1000", null)),
        ],
      }),
    );

    const tokenRows = r.rows.filter((row) => row.disposal.mint === TOK);
    expect(tokenRows).toHaveLength(2);

    const priced = tokenRows.find((row) => row.date === "2026-05-01");
    const unpricedRow = tokenRows.find((row) => row.date === "2026-06-01");
    expect(priced?.status).toBe("counted");
    expect(priced?.gainZar).not.toBeNull();
    expect(unpricedRow?.status).toBe("unpriced");
    expect(unpricedRow?.gainZar).toBeNull();

    // One sale has no USD value, so exactly one is counted as unpriced.
    expect(r.counts.unpriced).toBe(1);
    expect(r.counts.unpriced).toBe(r.rows.filter((row) => row.disposal.gainUsd === null).length);
    expect(r.totals.gainUsd.toFixed(2)).toBe(D(500).toFixed(2));
  });

  it("reports no unpriced disposals when every sale is priced", () => {
    const r = computeZa2027(
      readLedger({
        wallets,
        opening: [opening(MAIN, TOK, "2000", "2000")],
        events: [
          swap(MAIN, "2026-05-01T10:00:00Z", leg(TOK, "1000", "1500"), leg(USDC, "1500", "1500")),
          swap(MAIN, "2026-06-01T10:00:00Z", leg(TOK, "1000", "1200"), leg(USDC, "1200", "1200")),
        ],
      }),
    );

    const tokenRows = r.rows.filter((row) => row.disposal.mint === TOK);
    expect(tokenRows).toHaveLength(2);
    for (const row of tokenRows) {
      expect(row.status).toBe("counted");
      expect(row.gainZar).not.toBeNull();
    }
    expect(r.counts.unpriced).toBe(0);
  });
});
