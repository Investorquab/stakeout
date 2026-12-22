import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import { computeZa2027 } from "../src/packs/za-2027";
import { leg, MAIN, opening, swap, USDC } from "./build";

const TOK = "TokenMint1111111111111111111111111111111111";
const wallets = [{ address: MAIN, label: "Main", proof: "signed" as const }];

describe("South Africa 2027: unpriced disposals", () => {
  it("counts unpriced sales as the rows with no USD gain, and the rest as priced", () => {
    const reading = readLedger({
      wallets,
      opening: [opening(MAIN, TOK, "1500", "1500")],
      events: [
        // Priced sale: 500 TOK sold for $600 against $500 of cost.
        swap(MAIN, "2026-06-01T10:00:00Z", leg(TOK, "500", "600"), leg(USDC, "600", "600")),
        // Unpriced sales: neither leg has a market value, so gainUsd is null.
        swap(MAIN, "2026-06-02T10:00:00Z", leg(TOK, "500", null), leg(USDC, "500", null)),
        swap(MAIN, "2026-06-03T10:00:00Z", leg(TOK, "500", null), leg(USDC, "500", null)),
      ],
    });
    const r = computeZa2027(reading);
    const unpricedRows = r.rows.filter((row) => row.disposal.gainUsd === null);
    const pricedRows = r.rows.filter((row) => row.disposal.gainUsd !== null);

    expect(unpricedRows).toHaveLength(2);
    expect(pricedRows).toHaveLength(1);
    expect(r.counts.sales).toBe(3);
    expect(r.counts.unpriced).toBe(unpricedRows.length);
    expect(r.counts.sales - r.counts.unpriced).toBe(pricedRows.length);
  });

  it("reports no unpriced sales when every disposal is priced", () => {
    const reading = readLedger({
      wallets,
      opening: [opening(MAIN, TOK, "1000", "1000")],
      events: [
        swap(MAIN, "2026-06-01T10:00:00Z", leg(TOK, "500", "600"), leg(USDC, "600", "600")),
        swap(MAIN, "2026-06-02T10:00:00Z", leg(TOK, "500", "700"), leg(USDC, "700", "700")),
      ],
    });
    const r = computeZa2027(reading);

    expect(r.counts.sales).toBe(2);
    expect(r.counts.unpriced).toBe(0);
  });
});
