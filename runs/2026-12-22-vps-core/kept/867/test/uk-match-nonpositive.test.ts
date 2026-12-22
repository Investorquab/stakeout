// matchUk must ignore zero and negative quantity rows. Adding them to a valid trade set must not change any disposal or pool.
import { describe, expect, it } from "vitest";
import { D } from "../src/money";
import { matchUk, type UkMatchResult, type UkTrade } from "../src/packs/uk-match";

const M = "TokenMint2222222222222222222222222222222222";

// Explicit sequence numbers keep ids and times identical across the compared runs.
function tr(seq: number, date: string, side: "buy" | "sell", qty: string, gbp: string | null): UkTrade {
  return {
    id: `z${seq}`,
    mint: M,
    symbol: "ZED",
    date,
    time: Date.parse(`${date}T12:00:00Z`) / 1000 + seq,
    wallet: "W",
    side,
    qty: D(qty),
    gbp: gbp === null ? null : D(gbp),
  };
}

function snapshot(r: UkMatchResult) {
  return {
    disposals: r.disposals.map((d) => ({
      id: d.trade.id,
      costGbp: d.costGbp.toString(),
      unknownQty: d.unknownQty.toString(),
      gainGbp: d.gainGbp?.toString() ?? null,
      parts: d.parts.map((p) => [p.rule, p.qty.toString(), p.costGbp.toString(), p.unknownQty.toString()]),
    })),
    pools: r.pools.map((p) => ({
      mint: p.mint,
      qty: p.qty.toString(),
      costGbp: p.costGbp.toString(),
      unknownQty: p.unknownQty.toString(),
    })),
  };
}

// Valid trades use seq 1 to 4. Extra rows use seq 10 onward, so only their content differs.
function validTrades(): UkTrade[] {
  return [
    tr(1, "2026-01-10", "buy", "100", "1000"),
    tr(2, "2026-03-01", "buy", "50", "125000"),
    tr(3, "2026-06-01", "sell", "50", "300000"),
    tr(4, "2026-06-02", "sell", "10", "70000"),
  ];
}

describe("matchUk with zero and negative quantity rows", () => {
  it("ignores a zero-quantity sell, leaving disposals and pools unchanged", () => {
    const base = snapshot(matchUk(validTrades()));
    const withZero = [...validTrades(), tr(10, "2026-06-01", "sell", "0", "0")];
    expect(snapshot(matchUk(withZero))).toEqual(base);
  });

  it("ignores a zero-quantity buy, leaving disposals and pools unchanged", () => {
    const base = snapshot(matchUk(validTrades()));
    const withZero = [...validTrades(), tr(10, "2026-03-01", "buy", "0", "0")];
    expect(snapshot(matchUk(withZero))).toEqual(base);
  });

  it("ignores a negative-quantity sell, leaving disposals and pools unchanged", () => {
    const base = snapshot(matchUk(validTrades()));
    const withNeg = [...validTrades(), tr(10, "2026-06-01", "sell", "-5", "-500")];
    expect(snapshot(matchUk(withNeg))).toEqual(base);
  });

  it("ignores a negative-quantity buy, leaving disposals and pools unchanged", () => {
    const base = snapshot(matchUk(validTrades()));
    const withNeg = [...validTrades(), tr(10, "2026-03-01", "buy", "-20", "-2000")];
    expect(snapshot(matchUk(withNeg))).toEqual(base);
  });

  it("ignores zero and negative rows on a day with no other activity", () => {
    const base = snapshot(matchUk(validTrades()));
    const extra = [tr(10, "2026-09-09", "sell", "0", "0"), tr(11, "2026-09-09", "buy", "-1", "-1")];
    expect(snapshot(matchUk([...validTrades(), ...extra]))).toEqual(base);
  });
});
