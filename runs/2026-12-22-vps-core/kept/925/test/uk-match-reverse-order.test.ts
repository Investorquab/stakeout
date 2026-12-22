// Buy trades supplied out of date order must still feed the 30-day rule earliest acquisition first.
import { describe, expect, it } from "vitest";
import { D } from "../src/money";
import { matchUk, type UkTrade } from "../src/packs/uk-match";

const M = "TokenMint2222222222222222222222222222222222";
let n = 0;
function tr(date: string, side: "buy" | "sell", qty: string, gbp: string): UkTrade {
  n += 1;
  return {
    id: `r${n}`,
    mint: M,
    symbol: "TOK",
    date,
    time: Date.parse(`${date}T12:00:00Z`) / 1000 + n,
    wallet: "W",
    side,
    qty: D(qty),
    gbp: D(gbp),
  };
}

describe("HMRC 30-day matching with buys supplied in reverse date order", () => {
  it("matches a sale to the earliest acquisition in the 30 days after, not the later one listed first", () => {
    const r = matchUk([
      // Later acquisition listed before the earlier one.
      tr("2026-04-25", "buy", "1000", "500"),
      tr("2026-04-10", "buy", "300", "90"),
      // Sale on 31 March: both acquisitions fall within 30 days after it.
      tr("2026-03-31", "sell", "300", "150"),
    ]);

    expect(r.disposals).toHaveLength(1);
    const d = r.disposals[0];
    expect(d?.parts).toHaveLength(1);
    expect(d?.parts[0]?.rule).toBe("thirty-day");
    expect(d?.parts[0]?.acquiredOn).toBe("2026-04-10");
    expect(d?.parts[0]?.qty.toString()).toBe("300");
    expect(d?.costGbp.toFixed(2)).toBe("90.00");
    expect(d?.gainGbp?.toFixed(2)).toBe("60.00");

    // The later acquisition is untouched and goes to the pool at its own cost.
    expect(r.pools[0]?.qty.toString()).toBe("1000");
    expect(r.pools[0]?.costGbp.toFixed(2)).toBe("500.00");
  });
});
