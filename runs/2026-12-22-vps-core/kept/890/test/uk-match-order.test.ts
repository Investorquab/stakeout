// Disposal ordering across mints: sorted by trade time ascending, ties broken by trade id.
import { describe, expect, it } from "vitest";
import { D } from "../src/money";
import { matchUk, type UkTrade } from "../src/packs/uk-match";

const MINT_A = "MintA1111111111111111111111111111111111111";
const MINT_B = "MintB1111111111111111111111111111111111111";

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

describe("matchUk disposal ordering", () => {
  it("sorts disposals by time ascending even when an earlier-inserted mint sells later", () => {
    // MINT_A is inserted into the per-mint Map first, but its sale is later than MINT_B's sale.
    const r = matchUk([
      trade("a-buy", MINT_A, "buy", "2026-01-10", 1_000, "10", "100"),
      trade("a-sell", MINT_A, "sell", "2026-06-01", 2_000, "5", "80"),
      trade("b-buy", MINT_B, "buy", "2026-01-10", 1_100, "10", "100"),
      trade("b-sell", MINT_B, "sell", "2026-03-01", 1_500, "5", "80"),
    ]);
    const times = r.disposals.map((d) => d.trade.time);
    expect(times).toEqual([1_500, 2_000]);
    expect(r.disposals.map((d) => d.trade.id)).toEqual(["b-sell", "a-sell"]);
  });

  it("breaks a same-time tie by trade id ascending across mints", () => {
    // Same timestamp; MINT_A's trade has the larger id and is inserted first.
    const r = matchUk([
      trade("t-b", MINT_A, "buy", "2026-01-10", 900, "10", "100"),
      trade("t-b-sell", MINT_A, "sell", "2026-06-01", 5_000, "5", "80"),
      trade("t-a", MINT_B, "buy", "2026-01-10", 900, "10", "100"),
      trade("t-a-sell", MINT_B, "sell", "2026-06-01", 5_000, "5", "80"),
    ]);
    expect(r.disposals.map((d) => d.trade.time)).toEqual([5_000, 5_000]);
    expect(r.disposals.map((d) => d.trade.id)).toEqual(["t-a-sell", "t-b-sell"]);
  });
});
