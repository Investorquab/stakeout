// The 30-day rule must take the earliest later acquisition first, whatever order the buys arrive in.
import { describe, expect, it } from "vitest";
import { D } from "../src/money";
import { matchUk, type UkTrade } from "../src/packs/uk-match";

const M = "TokenMint1111111111111111111111111111111111";

function trade(id: string, date: string, side: "buy" | "sell", qty: string, gbp: string): UkTrade {
  return {
    id,
    mint: M,
    symbol: "TOK",
    date,
    time: Date.parse(`${date}T12:00:00Z`) / 1000,
    wallet: "W",
    side,
    qty: D(qty),
    gbp: D(gbp),
  };
}

// One sale on 20 April with two later buys, 21 April (300 for £90) and 28 April (1000 for £400).
const chronological: UkTrade[] = [
  trade("b1", "2026-04-21", "buy", "300", "90"),
  trade("b2", "2026-04-28", "buy", "1000", "400"),
  trade("s1", "2026-04-20", "sell", "500", "500"),
];
const reversed: UkTrade[] = [...chronological].reverse();

describe("30-day rule ordering", () => {
  it("takes the earliest later acquisition first, in chronological order", () => {
    const d = matchUk(chronological).disposals[0];
    expect(d?.parts.map((p) => [p.rule, p.acquiredOn, p.qty.toString()])).toEqual([
      ["thirty-day", "2026-04-21", "300"],
      ["thirty-day", "2026-04-28", "200"],
    ]);
    expect(d?.costGbp.toFixed(2)).toBe("170.00");
    expect(d?.gainGbp?.toFixed(2)).toBe("330.00");
  });

  it("gives the same result when the buys arrive in reverse date order", () => {
    const d = matchUk(reversed).disposals[0];
    expect(d?.parts.map((p) => [p.rule, p.acquiredOn, p.qty.toString()])).toEqual([
      ["thirty-day", "2026-04-21", "300"],
      ["thirty-day", "2026-04-28", "200"],
    ]);
    expect(d?.costGbp.toFixed(2)).toBe("170.00");
    expect(d?.gainGbp?.toFixed(2)).toBe("330.00");
  });

  it("matches the chronological result for the same trades in any input order", () => {
    const a = matchUk(chronological).disposals.map((d) => ({
      parts: d.parts.map((p) => [p.rule, p.acquiredOn, p.qty.toString(), p.costGbp.toFixed(2)]),
      cost: d.costGbp.toFixed(2),
    }));
    const b = matchUk(reversed).disposals.map((d) => ({
      parts: d.parts.map((p) => [p.rule, p.acquiredOn, p.qty.toString(), p.costGbp.toFixed(2)]),
      cost: d.costGbp.toFixed(2),
    }));
    expect(b).toEqual(a);
  });
});
