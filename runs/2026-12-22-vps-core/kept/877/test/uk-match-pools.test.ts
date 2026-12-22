// Which tokens appear in the section 104 pool after matching: only those still held.
import { describe, expect, it } from "vitest";
import { D } from "../src/money";
import { matchUk, type UkTrade } from "../src/packs/uk-match";

const SOLD = "SoldMint11111111111111111111111111111111111";
const HELD = "HeldMint11111111111111111111111111111111111";
let n = 0;
function tr(mint: string, date: string, side: "buy" | "sell", qty: string, gbp: string): UkTrade {
  n += 1;
  return {
    id: `p${n}`,
    mint,
    symbol: mint === SOLD ? "SOLD" : "HELD",
    date,
    time: Date.parse(`${date}T12:00:00Z`) / 1000 + n,
    wallet: "W",
    side,
    qty: D(qty),
    gbp: D(gbp),
  };
}

describe("matchUk pools", () => {
  it("leaves a fully sold token out of pools while keeping a held token", () => {
    const r = matchUk([
      tr(SOLD, "2026-01-10", "buy", "10", "100"),
      tr(SOLD, "2026-02-01", "sell", "10", "150"),
      tr(HELD, "2026-01-10", "buy", "20", "400"),
    ]);

    expect(r.pools.find((p) => p.mint === SOLD)).toBeUndefined();
    expect(r.pools.map((p) => p.mint)).not.toContain(SOLD);

    const held = r.pools.find((p) => p.mint === HELD);
    expect(held?.qty.toString()).toBe("20");
    expect(held?.costGbp.toFixed(2)).toBe("400.00");
    expect(r.pools).toHaveLength(1);
  });
});
