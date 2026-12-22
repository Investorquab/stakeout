// A later disposal must not record a zero-quantity part from an acquisition an earlier disposal already used up.
import { describe, expect, it } from "vitest";
import { D } from "../src/money";
import { matchUk, type UkTrade } from "../src/packs/uk-match";

const M = "TokenMint2222222222222222222222222222222222";
let n = 0;
function tr(date: string, side: "buy" | "sell", qty: string, gbp: string): UkTrade {
  n += 1;
  return {
    id: `z${n}`,
    mint: M,
    symbol: "ZED",
    date,
    time: Date.parse(`${date}T12:00:00Z`) / 1000 + n,
    wallet: "W",
    side,
    qty: D(qty),
    gbp: D(gbp),
  };
}

describe("thirty-day matching skips used-up acquisitions", () => {
  it("emits no zero-quantity parts when an earlier disposal exhausted an acquisition", () => {
    const r = matchUk([
      tr("2026-03-01", "sell", "50", "700"), // A: fully covered by X
      tr("2026-03-05", "sell", "30", "480"), // B: X is used up, so Y must be the only source
      tr("2026-03-10", "buy", "50", "500"), // X
      tr("2026-03-20", "buy", "100", "1200"), // Y, still available for B
    ]);

    // Every part of every disposal must have a positive quantity.
    for (const d of r.disposals) {
      for (const p of d.parts) {
        expect(p.qty.gt(0)).toBe(true);
      }
    }

    const [a, b] = r.disposals;
    expect(a?.trade.date).toBe("2026-03-01");
    expect(b?.trade.date).toBe("2026-03-05");

    const summary = (d: typeof a) =>
      d?.parts.map((p) => ({
        rule: p.rule,
        qty: p.qty.toString(),
        cost: p.costGbp.toFixed(2),
        acquiredOn: p.acquiredOn,
      }));

    expect(summary(a)).toEqual([{ rule: "thirty-day", qty: "50", cost: "500.00", acquiredOn: "2026-03-10" }]);
    expect(summary(b)).toEqual([{ rule: "thirty-day", qty: "30", cost: "360.00", acquiredOn: "2026-03-20" }]);
    expect(a?.parts.length).toBe(1);
    expect(b?.parts.length).toBe(1);
  });
});
