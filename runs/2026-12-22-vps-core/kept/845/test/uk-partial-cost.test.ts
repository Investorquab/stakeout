import { describe, expect, it } from "vitest";
import { computeUk2026 } from "../src/packs/uk-2026";
import { hmrcUsdMonthly } from "../src/rates/hmrc-monthly";
import type { GroupWallet } from "../src/types";
import { BONK, DEAD, leg, MAIN, opening, swap, USDC } from "./build";

const group: GroupWallet[] = [{ address: MAIN, label: "Main", proof: "signed" }];
const rates = hmrcUsdMonthly();

describe("UK 2026 to 2027 cost status counts", () => {
  it("counts a sale partly covered by unknown-cost tokens as partial, and a fully unknown sale as unknown", () => {
    // Pool of BONK before the tax year: 1000 with no cost, plus 500 costing $670.
    // Selling 1200 takes all 1500 from the pool, so 800 of the 1200 have no known cost.
    // Selling 100 DEAD, all from an opening lot with no cost, is fully unknown.
    const opened = [opening(MAIN, BONK, "1000", null), opening(MAIN, BONK, "500", "670"), opening(MAIN, DEAD, "100", null)];
    const events = [
      swap(MAIN, "2026-08-20T10:00:00Z", leg(BONK, "1200", "2673.4"), leg(USDC, "2673.4", "2673.4")),
      swap(MAIN, "2026-09-01T10:00:00Z", leg(DEAD, "100", "1000"), leg(USDC, "1000", "1000")),
    ];
    const r = computeUk2026({ wallets: group, events, opening: opened }, rates);

    expect(r.counts.sales).toBe(2);
    expect(r.counts.partialCost).toBe(1);
    expect(r.counts.unknownCost).toBe(1);
    expect(r.counts.unpriced).toBe(0);

    const partial = r.rows.find((x) => x.disposal.trade.mint === BONK);
    expect(partial?.costStatus).toBe("partial");
    expect(partial?.disposal.unknownQty.toFixed(2)).toBe("800.00");

    const unknown = r.rows.find((x) => x.disposal.trade.mint === DEAD);
    expect(unknown?.costStatus).toBe("unknown");
  });
});
