import { describe, expect, it } from "vitest";
import { hmrcUsdMonthly } from "../src/rates/hmrc-monthly";
import { computeUk2026 } from "../src/packs/uk-2026";
import type { GroupWallet } from "../src/types";
import { BONK, leg, MAIN, opening, swap, USDC } from "./build";

const group: GroupWallet[] = [{ address: MAIN, label: "Main", proof: "signed" }];
const rates = hmrcUsdMonthly();

describe("UK 2026 to 2027 unpriced sales", () => {
  it("counts unpriced sales separately from counted ones", () => {
    // 3000 BONK held from before the tax year, costing $4,000 in total.
    const held = opening(MAIN, BONK, "3000", "4000");
    const events = [
      // Two sales with a USD price: counted.
      swap(MAIN, "2026-05-10T10:00:00Z", leg(BONK, "1000", "1336.1"), leg(USDC, "1336.1", "1336.1")),
      swap(MAIN, "2026-06-10T10:00:00Z", leg(BONK, "1000", "1339.9"), leg(USDC, "1339.9", "1339.9")),
      // One sale with no price on either leg: unpriced, so no gain in pounds.
      swap(MAIN, "2026-08-20T10:00:00Z", leg(BONK, "1000", null), leg(USDC, "1000", null)),
    ];

    const report = computeUk2026({ wallets: group, events, opening: [held] }, rates);

    const unpricedRows = report.rows.filter((r) => r.status === "unpriced");
    const countedRows = report.rows.filter((r) => r.status === "counted");
    expect(report.rows).toHaveLength(3);
    expect(unpricedRows).toHaveLength(1);
    expect(countedRows).toHaveLength(2);
    expect(unpricedRows[0]?.disposal.gainGbp).toBeNull();

    expect(report.counts.sales).toBe(3);
    expect(report.counts.unpriced).toBe(unpricedRows.length);
    expect(report.counts.unpriced).toBe(1);
    expect(report.counts.unpriced).not.toBe(countedRows.length);
  });
});
