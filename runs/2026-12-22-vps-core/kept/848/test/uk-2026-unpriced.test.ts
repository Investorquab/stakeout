import { describe, expect, it } from "vitest";
import { computeUk2026 } from "../src/packs/uk-2026";
import { hmrcUsdMonthly } from "../src/rates/hmrc-monthly";
import type { GroupWallet } from "../src/types";
import { BONK, BOT, leg, MAIN, OLD, opening, swap, USDC } from "./build";

const group: GroupWallet[] = [
  { address: MAIN, label: "Main", proof: "signed" },
  { address: BOT, label: "Bot", proof: "signed" },
  { address: OLD, label: "Old", proof: "unproven" },
];
const rates = hmrcUsdMonthly();

describe("UK 2026 to 2027 unpriced sales", () => {
  it("counts a sale with no dollar price as unpriced, apart from the priced sales", () => {
    // 1000 BONK held from before the year, cost $13,412.
    const held = opening(MAIN, BONK, "1000", "13412");
    const events = [
      // Priced sale in the tax year: 400 BONK for $16,040.40.
      swap(MAIN, "2026-08-20T10:00:00Z", leg(BONK, "400", "16040.4"), leg(USDC, "16040.4", "16040.4")),
      // Unpriced sale in the tax year: 300 BONK, neither leg has a dollar value.
      swap(MAIN, "2026-09-10T10:00:00Z", leg(BONK, "300", null), leg(USDC, "500", null)),
    ];
    const r = computeUk2026({ wallets: group, events, opening: [held] }, rates);

    expect(r.counts.sales).toBe(2);
    expect(r.counts.unpriced).toBe(1);

    const priced = r.rows.find((x) => x.disposal.trade.mint === BONK && x.status === "counted");
    const unpriced = r.rows.find((x) => x.status === "unpriced");
    expect(priced?.disposal.gainGbp).not.toBeNull();
    expect(unpriced?.disposal.gainGbp).toBeNull();
    // Unpriced sales are left out of the totals.
    expect(r.totals.gainsGbp.toFixed(2)).toBe(priced?.disposal.gainGbp?.toFixed(2));
  });

  it("reports no unpriced sales when every sale in the year has a dollar price", () => {
    const held = opening(MAIN, BONK, "1000", "13412");
    const events = [
      swap(MAIN, "2026-08-20T10:00:00Z", leg(BONK, "400", "16040.4"), leg(USDC, "16040.4", "16040.4")),
      swap(MAIN, "2026-09-10T10:00:00Z", leg(BONK, "300", "12030.3"), leg(USDC, "12030.3", "12030.3")),
    ];
    const r = computeUk2026({ wallets: group, events, opening: [held] }, rates);

    expect(r.counts.sales).toBe(2);
    expect(r.counts.unpriced).toBe(0);
    expect(r.rows.every((x) => x.status === "counted")).toBe(true);
  });
});
