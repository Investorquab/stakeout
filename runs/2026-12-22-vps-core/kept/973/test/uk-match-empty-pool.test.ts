// A sale with no prior holding and an empty pool must record only a 'no-holding' part.
import { describe, expect, it } from "vitest";
import { D } from "../src/money";
import { matchUk, type UkTrade } from "../src/packs/uk-match";

const M = "TokenMint1111111111111111111111111111111111";

const sale: UkTrade = {
  id: "s1",
  mint: M,
  symbol: "TOK",
  date: "2026-05-02",
  time: Date.parse("2026-05-02T12:00:00Z") / 1000,
  wallet: "W",
  side: "sell",
  qty: D("15"),
  gbp: D("300"),
};

describe("sale with no holding and an empty pool", () => {
  it("records only the no-holding part, with finite costs", () => {
    const r = matchUk([sale]);
    const d = r.disposals[0];
    expect(d).toBeDefined();
    expect(d?.parts.map((p) => p.rule)).toEqual(["no-holding"]);
    for (const p of d?.parts ?? []) {
      expect(Number.isFinite(Number(p.costGbp.toString()))).toBe(true);
      expect(Number.isFinite(Number(p.unknownQty.toString()))).toBe(true);
    }
    expect(d?.parts[0]?.unknownQty.toString()).toBe("15");
    expect(d?.costGbp.toString()).toBe("0");
    expect(d?.unknownQty.toString()).toBe("15");
    expect(d?.gainGbp?.toString()).toBe("300");
  });
});
