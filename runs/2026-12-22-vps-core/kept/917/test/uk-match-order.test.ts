// Sell days must be matched in date order, whatever order the trades arrive in.
import { describe, expect, it } from "vitest";
import { D } from "../src/money";
import { matchUk, type UkMatchResult, type UkTrade } from "../src/packs/uk-match";

const M = "TokenMint1111111111111111111111111111111111";
let n = 0;
function tr(date: string, side: "buy" | "sell", qty: string, gbp: string): UkTrade {
  n += 1;
  return {
    id: `o${n}`,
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

function summary(r: UkMatchResult) {
  return {
    disposals: r.disposals.map((d) => ({
      date: d.trade.date,
      cost: d.costGbp.toFixed(2),
      gain: d.gainGbp?.toFixed(2),
      rules: d.parts.map((p) => p.rule),
    })),
    pools: r.pools.map((p) => ({ qty: p.qty.toString(), cost: p.costGbp.toFixed(2) })),
  };
}

// Buy 1000 in January. Sell 100 on 1 March and 100 on 5 March. Buy 100 on 10 March, inside
// the 30 days after both sales. The 1 March sale takes that 100 under the 30-day rule, so the
// 5 March sale comes from the pool.
const trades = () => ({
  buyJan: tr("2026-01-10", "buy", "1000", "1000"),
  sellMar1: tr("2026-03-01", "sell", "100", "300"),
  sellMar5: tr("2026-03-05", "sell", "100", "300"),
  buyMar10: tr("2026-03-10", "buy", "100", "5000"),
});

describe("HMRC matching with trades out of date order", () => {
  it("gives the same disposals and pool when the later sale is listed first", () => {
    const t = trades();
    const ordered = matchUk([t.buyJan, t.sellMar1, t.sellMar5, t.buyMar10]);
    const u = trades();
    const shuffled = matchUk([u.buyJan, u.sellMar5, u.sellMar1, u.buyMar10]);
    expect(summary(shuffled)).toEqual(summary(ordered));
  });

  it("matches the 1 March sale to the 30-day acquisition, in date order", () => {
    const t = trades();
    const r = matchUk([t.buyJan, t.sellMar5, t.sellMar1, t.buyMar10]);
    expect(r.disposals.map((d) => d.trade.date)).toEqual(["2026-03-01", "2026-03-05"]);
    const [first, second] = r.disposals;
    expect(first?.parts.map((p) => p.rule)).toEqual(["thirty-day"]);
    expect(first?.costGbp.toFixed(2)).toBe("5000.00");
    expect(first?.gainGbp?.toFixed(2)).toBe("-4700.00");
    expect(second?.parts.map((p) => p.rule)).toEqual(["pool"]);
    expect(second?.costGbp.toFixed(2)).toBe("100.00");
    expect(second?.gainGbp?.toFixed(2)).toBe("200.00");
    expect(r.pools[0]?.qty.toString()).toBe("900");
    expect(r.pools[0]?.costGbp.toFixed(2)).toBe("900.00");
  });
});
