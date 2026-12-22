// matchUk returns disposals ordered by trade.time, with equal times broken by trade.id.
import { describe, expect, it } from "vitest";
import { D } from "../src/money";
import { matchUk, type UkTrade } from "../src/packs/uk-match";

const MINT_A = "MintA11111111111111111111111111111111111111";
const MINT_B = "MintB22222222222222222222222222222222222222";

function tr(
  id: string,
  mint: string,
  date: string,
  side: "buy" | "sell",
  time: number,
  qty: string,
  gbp: string,
): UkTrade {
  return { id, mint, symbol: mint === MINT_A ? "AAA" : "BBB", date, time, wallet: "W", side, qty: D(qty), gbp: D(gbp) };
}

describe("matchUk disposal order", () => {
  it("sorts interleaved disposals of two mints by time, whatever the mint insertion order", () => {
    // Mint B is inserted first and its sales are dated later than mint A's.
    const r = matchUk([
      tr("b-buy", MINT_B, "2026-01-01", "buy", 1, "10", "10"),
      tr("b-sell-400", MINT_B, "2026-06-02", "sell", 400, "1", "2"),
      tr("b-sell-200", MINT_B, "2026-03-02", "sell", 200, "1", "2"),
      tr("a-buy", MINT_A, "2026-01-01", "buy", 1, "10", "10"),
      tr("a-sell-300", MINT_A, "2026-04-01", "sell", 300, "1", "2"),
      tr("a-sell-100", MINT_A, "2026-02-01", "sell", 100, "1", "2"),
    ]);
    expect(r.disposals.map((d) => d.trade.id)).toEqual(["a-sell-100", "b-sell-200", "a-sell-300", "b-sell-400"]);
    const times = r.disposals.map((d) => d.trade.time);
    expect(times).toEqual([...times].sort((x, y) => x - y));
  });

  it("breaks a same-time tie by the lower trade.id, even when it is inserted later", () => {
    // Both sales share one timestamp. The higher id comes first in the input.
    const r = matchUk([
      tr("a-buy", MINT_A, "2026-01-01", "buy", 1, "10", "10"),
      tr("b-buy", MINT_B, "2026-01-01", "buy", 1, "10", "10"),
      tr("x-2", MINT_A, "2026-05-01", "sell", 500, "1", "2"),
      tr("x-1", MINT_B, "2026-05-01", "sell", 500, "1", "2"),
    ]);
    expect(r.disposals.map((d) => d.trade.id)).toEqual(["x-1", "x-2"]);
  });
});
