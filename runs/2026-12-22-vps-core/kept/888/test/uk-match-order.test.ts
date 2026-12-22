// Ordering of matched disposals across mints: by trade time, then by trade id.
import { describe, expect, it } from "vitest";
import { D } from "../src/money";
import { matchUk, type UkTrade } from "../src/packs/uk-match";

const MINT_A = "MintA1111111111111111111111111111111111111";
const MINT_B = "MintB2222222222222222222222222222222222222";

function tr(
  mint: string,
  id: string,
  date: string,
  side: "buy" | "sell",
  qty: string,
  gbp: string,
  time: number = Date.parse(`${date}T12:00:00Z`) / 1000,
): UkTrade {
  return { id, mint, symbol: "TOK", date, time, wallet: "W", side, qty: D(qty), gbp: D(gbp) };
}

describe("matchUk disposal order", () => {
  it("orders disposals by trade time across interleaved mints, not by mint", () => {
    // Mint A is seen first in the input, but mint B's sale happens first in time.
    const r = matchUk([
      tr(MINT_A, "a-buy", "2026-01-01", "buy", "10", "100"),
      tr(MINT_B, "b-buy", "2026-01-01", "buy", "10", "100"),
      tr(MINT_A, "a-sell-3", "2026-01-03", "sell", "1", "50"),
      tr(MINT_A, "a-sell-2", "2026-01-02", "sell", "1", "50"),
      tr(MINT_B, "b-sell-1", "2026-01-01", "sell", "1", "50"),
    ]);
    expect(r.disposals.map((d) => d.trade.id)).toEqual(["b-sell-1", "a-sell-2", "a-sell-3"]);
    const times = r.disposals.map((d) => d.trade.time);
    expect(times).toEqual([...times].sort((x, y) => x - y));
  });

  it("breaks equal trade times by trade id, not by input or mint order", () => {
    const t = Date.parse("2026-02-10T12:00:00Z") / 1000;
    // Mint A is seen first, and its sale has the larger id; both sales share one time.
    const r = matchUk([
      tr(MINT_A, "a-buy", "2026-02-01", "buy", "10", "100"),
      tr(MINT_B, "b-buy", "2026-02-01", "buy", "10", "100"),
      tr(MINT_A, "z-sell", "2026-02-10", "sell", "1", "50", t),
      tr(MINT_B, "a-sell", "2026-02-10", "sell", "1", "50", t),
    ]);
    expect(r.disposals.map((d) => d.trade.id)).toEqual(["a-sell", "z-sell"]);
  });
});
