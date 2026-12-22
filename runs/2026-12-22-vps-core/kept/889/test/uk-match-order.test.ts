// Disposals come back in time order across mints, then by trade id when two share a timestamp.
import { describe, expect, it } from "vitest";
import { D } from "../src/money";
import { matchUk, type UkTrade } from "../src/packs/uk-match";

function sell(id: string, mint: string, date: string, time: number): UkTrade {
  return { id, mint, symbol: "TOK", date, time, wallet: "W", side: "sell", qty: D("1"), gbp: D("10") };
}

describe("matchUk disposal order", () => {
  it("orders disposals by time even when trade ids sort the other way", () => {
    const MINT_A = "MintA11111111111111111111111111111111111111";
    const MINT_B = "MintB11111111111111111111111111111111111111";
    const r = matchUk([
      sell("t9", MINT_A, "2026-06-01", 1_000_000),
      sell("t1", MINT_A, "2026-06-02", 2_000_000),
      sell("t0", MINT_B, "2026-06-01", 1_500_000),
    ]);
    expect(r.disposals.map((d) => d.trade.id)).toEqual(["t9", "t0", "t1"]);
  });

  it("breaks identical timestamps by ascending trade id, not insertion order", () => {
    const MINT = "MintC11111111111111111111111111111111111111";
    const r = matchUk([sell("t2", MINT, "2026-06-01", 1_000_000), sell("t1", MINT, "2026-06-01", 1_000_000)]);
    expect(r.disposals.map((d) => d.trade.id)).toEqual(["t1", "t2"]);
  });
});
