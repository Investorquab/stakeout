import { describe, expect, it } from "vitest";
import { computeUk2026 } from "../src/packs/uk-2026";
import { hmrcUsdMonthly } from "../src/rates/hmrc-monthly";
import type { GroupWallet } from "../src/types";
import { BONK, DEAD, leg, MAIN, move, OLD, opening, swap, USDC } from "./build";

const group: GroupWallet[] = [
  { address: MAIN, label: "Main", proof: "signed" },
  { address: OLD, label: "Old", proof: "unproven" },
];
const rates = hmrcUsdMonthly();

describe("UK 2026 to 2027 sale counts", () => {
  it("counts only the unknown-cost sale as unknownCost, not every sale", () => {
    // Known cost: 1000 BONK held from before the tax year, cost $1341.20.
    const held = opening(MAIN, BONK, "1000", "1341.2");
    const events = [
      // Sale 1: fully known cost, sold in the tax year.
      swap(MAIN, "2026-08-20T10:00:00Z", leg(BONK, "1000", "6683.5"), leg(USDC, "6683.5", "6683.5")),
      // Unknown cost: DEAD arrives from an unproven wallet with no cost, then is sold.
      ...move(OLD, MAIN, "2026-05-01T10:00:00Z", leg(DEAD, "1000", "500")),
      swap(MAIN, "2026-06-01T10:00:00Z", leg(DEAD, "1000", "1339.9"), leg(USDC, "1339.9", "1339.9")),
    ];
    const r = computeUk2026({ wallets: group, events, opening: [held] }, rates);

    expect(r.rows).toHaveLength(2);
    expect(r.rows.find((x) => x.disposal.trade.mint === BONK)?.costStatus).toBe("known");
    expect(r.rows.find((x) => x.disposal.trade.mint === DEAD)?.costStatus).toBe("unknown");

    expect(r.counts.sales).toBe(2);
    expect(r.counts.unknownCost).toBe(1);
    expect(r.counts.partialCost).toBe(0);
    expect(r.counts.unpriced).toBe(0);
  });
});
