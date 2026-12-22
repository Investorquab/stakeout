import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import { D } from "../src/money";
import { computeZa2027 } from "../src/packs/za-2027";
import { leg, MAIN, opening, swap, USDC } from "./build";

const TOK = "TokenMint1111111111111111111111111111111111";
const wallets = [{ address: MAIN, label: "Main", proof: "signed" as const }];

/** Buys 1,000 TOK for $1,000, then sells them with no USD value on either leg: the sale is unpriced. */
function unpricedYear(sellAt = "2026-06-01T10:00:00Z") {
  return readLedger({
    wallets,
    opening: [opening(MAIN, USDC, "1000", "1000")],
    events: [
      swap(MAIN, "2026-04-01T10:00:00Z", leg(USDC, "1000", "1000"), leg(TOK, "1000", "1000")),
      swap(MAIN, sellAt, leg(TOK, "1000", null), leg(USDC, "1000", null)),
    ],
  });
}

describe("South Africa 2027: an unpriced sale in the tax year", () => {
  it("is kept as an unpriced row, with no rand gain and no effect on gains or losses", () => {
    const r = computeZa2027(unpricedYear());
    const rows = r.rows.filter((row) => row.disposal.mint === TOK);
    expect(rows).toHaveLength(1);
    const row = rows[0];
    expect(row?.gainZar).toBeNull();
    expect(row?.status).toBe("unpriced");
    expect(r.counts.unpriced).toBe(1);
    expect(r.totals.gainsZar.toFixed(2)).toBe("0.00");
    expect(r.totals.lossesZar.toFixed(2)).toBe("0.00");
    expect(r.totals.netZar.toFixed(2)).toBe("0.00");
  });
});
