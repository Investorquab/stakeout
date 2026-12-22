// The section 104 pool must be walked in date order, whatever order the trades arrive in.
import { describe, expect, it } from "vitest";
import { D } from "../src/money";
import { matchUk, type UkTrade } from "../src/packs/uk-match";

const M = "TokenMint1111111111111111111111111111111111";
let n = 0;
function tr(date: string, side: "buy" | "sell", qty: string, gbp: string | null): UkTrade {
  n += 1;
  return {
    id: `p${n}`,
    mint: M,
    symbol: "TOK",
    date,
    time: Date.parse(`${date}T12:00:00Z`) / 1000 + n,
    wallet: "W",
    side,
    qty: D(qty),
    gbp: gbp === null ? null : D(gbp),
  };
}

const gbp = (v: { toFixed: (dp: number) => string }) => v.toFixed(2);

describe("pool walk order", () => {
  it("sells from the pool at the average of earlier buys only, even when a later buy is listed first", () => {
    // Day 1: buy 100 for £1,000. Day 2 (more than 30 days before the next buy): sell 50.
    // Day 3 (after the 30-day window): buy 50 for £125,000. Listed out of date order on purpose.
    const r = matchUk([
      tr("2026-06-01", "buy", "50", "125000"),
      tr("2026-01-10", "buy", "100", "1000"),
      tr("2026-02-01", "sell", "50", "1000"),
    ]);
    const sale = r.disposals[0];
    // Average cost of the day-1 acquisition only: £10 a coin, so 50 coins cost £500.
    expect(sale?.parts.map((p) => p.rule)).toEqual(["pool"]);
    expect(gbp(sale?.costGbp ?? D(0))).toBe("500.00");
    expect(gbp(sale?.gainGbp ?? D(0))).toBe("500.00");
    // After day 3: 50 left from day 1 at £500, plus 50 bought on day 3 for £125,000.
    expect(r.pools).toHaveLength(1);
    expect(r.pools[0]?.qty.toString()).toBe("100");
    expect(gbp(r.pools[0]?.costGbp ?? D(0))).toBe("125500.00");
  });
});
