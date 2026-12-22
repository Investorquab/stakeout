import { describe, expect, it } from "vitest";
import type { RateTable } from "../src/fx";
import { D } from "../src/money";
import { computeUk2026 } from "../src/packs/uk-2026";
import { hmrcUsdMonthly } from "../src/rates/hmrc-monthly";
import type { GroupWallet } from "../src/types";
import { BONK, leg, MAIN, opening, swap, USDC } from "./build";

const group: GroupWallet[] = [{ address: MAIN, label: "Main", proof: "signed" }];

// The shipped HMRC table stops at December 2026. Add April 2027 so the disposals
// after the tax year end can be priced and then excluded by the year filter.
const rates: RateTable = {
  ...hmrcUsdMonthly(),
  rows: [...hmrcUsdMonthly().rows, { date: "2027-04-01", rate: D("1.34") }],
};

describe("UK 2026 to 2027 year end boundary", () => {
  it("includes a disposal on 5 April 2027 and excludes one on 6 April 2027", () => {
    // 2000 BONK held from June 2025 at £2,000 in total (cost $2,682.40 at 1.3412).
    const held = opening(MAIN, BONK, "2000", "2682.4");
    const events = [
      // Last day of the tax year: 1000 BONK sold for $2,680 = £2,000, cost £1,000, gain £1,000.
      swap(MAIN, "2027-04-05T10:00:00Z", leg(BONK, "1000", "2680"), leg(USDC, "2680", "2680")),
      // First day after the tax year: 500 BONK sold for $1,340 = £1,000, cost £500, gain £500.
      swap(MAIN, "2027-04-06T10:00:00Z", leg(BONK, "500", "1340"), leg(USDC, "1340", "1340")),
    ];
    const r = computeUk2026({ wallets: group, events, opening: [held] }, rates);

    expect(r.rows.map((x) => x.date)).toEqual(["2027-04-05"]);
    expect(r.rows[0]?.disposal.gainGbp?.toFixed(2)).toBe("1000.00");
    expect(r.counts.sales).toBe(1);
    expect(r.totals.gainsGbp.toFixed(2)).toBe("1000.00");
    expect(r.totals.netGbp.toFixed(2)).toBe("1000.00");
  });
});
