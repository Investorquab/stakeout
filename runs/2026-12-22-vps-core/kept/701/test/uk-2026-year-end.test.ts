import { describe, expect, it } from "vitest";
import { D } from "../src/money";
import type { RateTable } from "../src/fx";
import { computeUk2026 } from "../src/packs/uk-2026";
import { hmrcUsdMonthly } from "../src/rates/hmrc-monthly";
import type { GroupWallet } from "../src/types";
import { BONK, leg, MAIN, opening, swap, USDC } from "./build";

const group: GroupWallet[] = [{ address: MAIN, label: "Main", proof: "signed" }];

// HMRC's table stops at December 2026. Extend it with April 2027 so the sales either side of
// the 5 April 2027 year end can be priced.
const base = hmrcUsdMonthly();
const rates: RateTable = {
  ...base,
  rows: [...base.rows, { date: "2027-04-01", rate: D("1.34") }],
};

describe("UK 2026 to 2027 year end", () => {
  it("counts a sale on 5 April 2027 and excludes one on 6 April 2027", () => {
    // 1000 BONK held from June 2025 at $1,341.20, which is £1,000 at 1.3412.
    const held = opening(MAIN, BONK, "1000", "1341.2");
    const events = [
      // 5 April 2027: last day of the tax year, inside it. $1,474 at 1.34 is £1,100 against a £100 cost.
      swap(MAIN, "2027-04-05T10:00:00Z", leg(BONK, "100", "1474"), leg(USDC, "1474", "1474")),
      // 6 April 2027: first day of the next tax year, outside it. Same size, so it would add another £1,000 gain.
      swap(MAIN, "2027-04-06T10:00:00Z", leg(BONK, "100", "1474"), leg(USDC, "1474", "1474")),
    ];
    const r = computeUk2026({ wallets: group, events, opening: [held] }, rates);

    expect(r.rows.map((x) => x.date)).toEqual(["2027-04-05"]);
    expect(r.rows[0]?.disposal.gainGbp?.toFixed(2)).toBe("1000.00");
    expect(r.counts.sales).toBe(1);
    expect(r.totals.gainsGbp.toFixed(2)).toBe("1000.00");
    expect(r.totals.netGbp.toFixed(2)).toBe("1000.00");
  });
});
