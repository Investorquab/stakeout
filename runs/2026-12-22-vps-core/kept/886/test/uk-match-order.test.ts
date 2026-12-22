// Pins the order of disposals returned by matchUk: by trade time ascending, then by trade id.
import { describe, expect, it } from "vitest";
import { D } from "../src/money";
import { matchUk, type UkTrade } from "../src/packs/uk-match";

const MINT_A = "MintAAAA1111111111111111111111111111111111";
const MINT_B = "MintBBBB1111111111111111111111111111111111";

function trade(
  id: string,
  mint: string,
  side: "buy" | "sell",
  date: string,
  time: number,
  qty: string,
  gbp: string,
): UkTrade {
  return { id, mint, symbol: "TOK", date, time, wallet: "W", side, qty: D(qty), gbp: D(gbp) };
}

describe("matchUk disposal order", () => {
  it("orders disposals by trade time, not by the first-seen mint", () => {
    // Mint A is seen first, but its sale happens later (t=3) than mint B's sale (t=1).
    const r = matchUk([
      trade("a-buy", MINT_A, "buy", "2026-01-10", 0, "10", "100"),
      trade("b-buy", MINT_B, "buy", "2026-01-10", 0, "10", "100"),
      trade("a-sell", MINT_A, "sell", "2026-06-01", 3, "5", "200"),
      trade("b-sell", MINT_B, "sell", "2026-06-01", 1, "5", "200"),
    ]);
    expect(r.disposals.map((d) => d.trade.id)).toEqual(["b-sell", "a-sell"]);
    expect(r.disposals.map((d) => d.trade.time)).toEqual([1, 3]);
  });

  it("breaks equal trade times by trade id", () => {
    // Same time on both mints; the higher id is seen first, so only the tiebreak can order them.
    const r = matchUk([
      trade("a-buy", MINT_A, "buy", "2026-01-10", 0, "10", "100"),
      trade("b-buy", MINT_B, "buy", "2026-01-10", 0, "10", "100"),
      trade("t-2", MINT_A, "sell", "2026-06-01", 5, "5", "200"),
      trade("t-1", MINT_B, "sell", "2026-06-01", 5, "5", "200"),
    ]);
    expect(r.disposals.map((d) => d.trade.id)).toEqual(["t-1", "t-2"]);
  });
});
