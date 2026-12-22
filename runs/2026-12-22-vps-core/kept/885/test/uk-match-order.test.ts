// matchUk must order disposals by trade.time, then trade.id, across mints.
import { describe, expect, it } from "vitest";
import { D } from "../src/money";
import { matchUk, type UkTrade } from "../src/packs/uk-match";

const MINT_A = "MintAAAA1111111111111111111111111111111111";
const MINT_B = "MintBBBB2222222222222222222222222222222222";

function tr(
  id: string,
  mint: string,
  date: string,
  side: "buy" | "sell",
  qty: string,
  gbp: string,
  time: number,
): UkTrade {
  return { id, mint, symbol: "TOK", date, time, wallet: "W", side, qty: D(qty), gbp: D(gbp) };
}

describe("matchUk disposal order", () => {
  it("orders disposals by time then id across interleaved mints", () => {
    // Input is grouped by mint (A first) and is not in time order.
    // The two sales at time 2000 tie and are ordered by id: "a-s2" (mint B) before "c-s2" (mint A).
    const r = matchUk([
      tr("a-buy", MINT_A, "2026-01-10", "buy", "100", "100", 100),
      tr("b-buy", MINT_B, "2026-01-10", "buy", "100", "100", 101),
      tr("a-s1", MINT_A, "2026-03-01", "sell", "10", "50", 1000),
      tr("b-s1", MINT_B, "2026-02-01", "sell", "10", "50", 500),
      tr("c-s2", MINT_A, "2026-04-01", "sell", "10", "50", 2000),
      tr("a-s2", MINT_B, "2026-04-01", "sell", "10", "50", 2000),
    ]);
    expect(r.disposals.map((d) => d.trade.id)).toEqual(["b-s1", "a-s1", "a-s2", "c-s2"]);
  });
});
