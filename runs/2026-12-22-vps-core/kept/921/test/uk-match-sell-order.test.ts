// Sells must be matched in date order, whatever order they are listed in.
import { describe, expect, it } from "vitest";
import { D } from "../src/money";
import { matchUk, type UkPart, type UkTrade } from "../src/packs/uk-match";

const M = "TokenMint2222222222222222222222222222222222";

function tr(id: string, date: string, side: "buy" | "sell", qty: string, gbp: string): UkTrade {
  return {
    id,
    mint: M,
    symbol: "TOK",
    date,
    time: Date.parse(`${date}T12:00:00Z`) / 1000,
    wallet: "W",
    side,
    qty: D(qty),
    gbp: D(gbp),
  };
}

function summary(p: UkPart) {
  return {
    rule: p.rule,
    qty: p.qty.toString(),
    cost: p.costGbp.toFixed(2),
    unknown: p.unknownQty.toString(),
    acquiredOn: p.acquiredOn,
  };
}

describe("UK matching of sells in date order", () => {
  it("matches the earlier sale to the 30-day buy first when the later sale is listed first", () => {
    const r = matchUk([
      // Pool: 100 shares at £1000 (£10 each).
      tr("pool-buy", "2026-01-10", "buy", "100", "1000"),
      // 50 shares at £750 (£15 each), inside the 30 days after both sales.
      tr("later-buy", "2026-03-15", "buy", "50", "750"),
      // Listed first, but dated later.
      tr("late", "2026-03-10", "sell", "60", "900"),
      tr("early", "2026-03-01", "sell", "40", "600"),
    ]);
    const early = r.disposals.find((d) => d.trade.id === "early");
    const late = r.disposals.find((d) => d.trade.id === "late");

    // The earlier sale takes all 40 shares of the 30-day buy at £600.
    expect(early?.parts.map(summary)).toEqual([
      { rule: "thirty-day", qty: "40", cost: "600.00", unknown: "0", acquiredOn: "2026-03-15" },
    ]);
    expect(early?.costGbp.toFixed(2)).toBe("600.00");
    expect(early?.gainGbp?.toFixed(2)).toBe("0.00");

    // The later sale gets the 10 shares left in the 30-day buy at £150, then 50 from the pool at £500.
    expect(late?.parts.map(summary)).toEqual([
      { rule: "thirty-day", qty: "10", cost: "150.00", unknown: "0", acquiredOn: "2026-03-15" },
      { rule: "pool", qty: "50", cost: "500.00", unknown: "0", acquiredOn: null },
    ]);
    expect(late?.costGbp.toFixed(2)).toBe("650.00");
    expect(late?.gainGbp?.toFixed(2)).toBe("250.00");

    // The pool keeps the 50 shares the later sale did not take from the 30-day buy.
    expect(r.pools[0]?.qty.toString()).toBe("50");
    expect(r.pools[0]?.costGbp.toFixed(2)).toBe("500.00");
  });
});
