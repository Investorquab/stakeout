import { describe, expect, it } from "vitest";
import { monthlyRateOn } from "../src/fx";
import { D } from "../src/money";
import { computeUk2026 } from "../src/packs/uk-2026";
import { hmrcUsdMonthly } from "../src/rates/hmrc-monthly";
import type { GroupWallet } from "../src/types";
import { airdrop, BONK, leg, MAIN, OLD, BOT } from "./build";

const group: GroupWallet[] = [
  { address: MAIN, label: "Main", proof: "signed" },
  { address: BOT, label: "Bot", proof: "signed" },
  { address: OLD, label: "Old", proof: "unproven" },
];
const rates = hmrcUsdMonthly();

describe("UK 2026 to 2027 income", () => {
  it("totals only the priced in-year income and does not throw on an unpriced one", () => {
    const priced = airdrop(MAIN, "2026-06-10T10:00:00Z", leg(BONK, "1000", "1339.9"));
    const unpriced = airdrop(MAIN, "2026-07-10T10:00:00Z", leg(BONK, "500", null));

    let report: ReturnType<typeof computeUk2026> | undefined;
    expect(() => {
      report = computeUk2026({ wallets: group, events: [priced, unpriced] }, rates);
    }).not.toThrow();

    expect(report?.income).toHaveLength(2);
    const unpricedRow = report?.income.find((i) => i.eventId === unpriced.id);
    expect(unpricedRow?.valueGbp).toBeNull();

    // Only the priced airdrop counts: $1,339.90 at HMRC's June 2026 rate, converted to pounds.
    const juneRate = monthlyRateOn(rates, "2026-06-01").rate;
    expect(report?.totals.incomeGbp.toFixed(2)).toBe(D("1339.9").div(juneRate).toFixed(2));
  });
});
