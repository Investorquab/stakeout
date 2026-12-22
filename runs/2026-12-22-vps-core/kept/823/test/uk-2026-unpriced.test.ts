import { describe, expect, it } from "vitest";
import { hmrcUsdMonthly } from "../src/rates/hmrc-monthly";
import { computeUk2026 } from "../src/packs/uk-2026";
import type { GroupWallet } from "../src/types";
import { BONK, leg, MAIN, opening, swap, USDC } from "./build";

const group: GroupWallet[] = [{ address: MAIN, label: "Main", proof: "signed" }];
const rates = hmrcUsdMonthly();

describe("UK 2026 to 2027 unpriced sales", () => {
  it("marks an in-year sale with no USD price as unpriced and leaves it out of the totals", () => {
    const held = opening(MAIN, BONK, "1000", "1341");
    const pricedSale = swap(
      MAIN,
      "2026-08-20T10:00:00Z",
      leg(BONK, "500", "1336.7"),
      leg(USDC, "1336.7", "1336.7"),
    );
    const unpricedSale = swap(MAIN, "2026-08-21T10:00:00Z", leg(BONK, "500", null), leg(USDC, "1", null));

    const pricedOnly = computeUk2026({ wallets: group, events: [pricedSale], opening: [held] }, rates);
    const withUnpriced = computeUk2026(
      { wallets: group, events: [pricedSale, unpricedSale], opening: [held] },
      rates,
    );

    expect(pricedOnly.totals.gainsGbp.gt(0)).toBe(true);
    expect(withUnpriced.rows).toHaveLength(2);
    const unpriced = withUnpriced.rows.filter((r) => r.status === "unpriced");
    expect(unpriced).toHaveLength(1);
    expect(unpriced[0]?.disposal.gainGbp).toBeNull();
    expect(withUnpriced.counts.unpriced).toBe(1);
    expect(withUnpriced.counts.sales).toBe(2);

    expect(withUnpriced.totals.gainsGbp.toFixed(2)).toBe(pricedOnly.totals.gainsGbp.toFixed(2));
    expect(withUnpriced.totals.lossesGbp.toFixed(2)).toBe(pricedOnly.totals.lossesGbp.toFixed(2));
    expect(withUnpriced.totals.netGbp.toFixed(2)).toBe(pricedOnly.totals.netGbp.toFixed(2));
  });
});
