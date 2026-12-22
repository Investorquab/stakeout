// The 30-day rule (HMRC CRYPTO22200): an acquisition more than 30 days after a disposal is not matched to it.
import { describe, expect, it } from "vitest";
import { D } from "../src/money";
import { matchUk, type UkTrade } from "../src/packs/uk-match";

const M = "TokenMint1111111111111111111111111111111111";
let n = 0;
function tr(date: string, side: "buy" | "sell", qty: string, gbp: string | null): UkTrade {
  n += 1;
  return {
    id: `w${n}`,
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

describe("HMRC 30-day window", () => {
  it("does not match a buy 40 days after the sale to that sale", () => {
    const r = matchUk([
      tr("2026-01-01", "sell", "1", "100"),
      tr("2026-02-10", "buy", "1", "150"),
    ]);
    const d = r.disposals[0];
    expect(d?.parts.map((p) => p.rule)).toEqual(["no-holding"]);
    expect(d?.parts.some((p) => p.rule === "thirty-day")).toBe(false);
    expect(d?.parts.some((p) => p.acquiredOn === "2026-02-10")).toBe(false);
    expect(d?.costGbp.toFixed(2)).toBe("0.00");
    expect(d?.unknownQty.toString()).toBe("1");
    // The later buy is not used by the sale, so it goes into the pool untouched.
    expect(r.pools[0]?.qty.toString()).toBe("1");
    expect(r.pools[0]?.costGbp.toFixed(2)).toBe("150.00");
  });
});
