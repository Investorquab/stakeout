// matchUk labels each leftover pool with the token's own symbol.
import { describe, expect, it } from "vitest";
import { D } from "../src/money";
import { matchUk, type UkTrade } from "../src/packs/uk-match";

const MINT = "BtcMint11111111111111111111111111111111111";

function trade(id: string, side: "buy" | "sell", date: string, qty: string, gbp: string): UkTrade {
  return {
    id,
    mint: MINT,
    symbol: "BTC",
    date,
    time: Date.parse(`${date}T12:00:00Z`) / 1000,
    wallet: "W",
    side,
    qty: D(qty),
    gbp: D(gbp),
  };
}

describe("matchUk pool symbol", () => {
  it("labels a leftover pool with the token's symbol", () => {
    const r = matchUk([trade("b1", "buy", "2026-01-10", "2", "1000")]);
    expect(r.pools).toHaveLength(1);
    expect(r.pools[0]?.mint).toBe(MINT);
    expect(r.pools[0]?.symbol).toBe("BTC");
  });

  it("keeps the token's symbol when part of the holding is sold", () => {
    const r = matchUk([
      trade("b1", "buy", "2026-01-10", "2", "1000"),
      trade("s1", "sell", "2026-02-01", "1", "800"),
    ]);
    expect(r.pools).toHaveLength(1);
    expect(r.pools[0]?.qty.toString()).toBe("1");
    expect(r.pools[0]?.symbol).toBe("BTC");
  });
});
