import { describe, expect, it } from "vitest";
import { computeUk2026 } from "../src/packs/uk-2026";
import { hmrcUsdMonthly } from "../src/rates/hmrc-monthly";
import { D } from "../src/money";
import type { GroupWallet } from "../src/types";
import { airdrop, BONK, leg, MAIN, OLD, BOT } from "./build";

const group: GroupWallet[] = [
  { address: MAIN, label: "Main", proof: "signed" },
  { address: BOT, label: "Bot", proof: "signed" },
  { address: OLD, label: "Old", proof: "unproven" },
];
const rates = hmrcUsdMonthly();

describe("UK 2026 to 2027 income totals", () => {
  it("sums only priced in-year income, in pounds, and excludes unpriced rows", () => {
    const events = [
      // April 2026 rate 1.3361: 1336.10 / 1.3361 = 1000.
      airdrop(MAIN, "2026-04-17T10:00:00Z", leg(BONK, "1000", "1336.10")),
      // May 2026 rate 1.3502: 1350.20 / 1.3502 = 1000.
      airdrop(MAIN, "2026-05-10T10:00:00Z", leg(BONK, "1000", "1350.20")),
      // Unpriced income: no USD value, so no GBP value and it must not count.
      airdrop(MAIN, "2026-06-10T10:00:00Z", leg(BONK, "500", null)),
    ];
    const r = computeUk2026({ wallets: group, events }, rates);

    expect(r.income).toHaveLength(3);
    const [april, may, unpriced] = r.income;
    expect(april?.valueGbp?.eq(D(1000))).toBe(true);
    expect(may?.valueGbp?.eq(D(1000))).toBe(true);
    expect(unpriced?.valueGbp).toBeNull();

    expect(r.totals.incomeGbp.eq(D(2000))).toBe(true);
    expect(r.totals.incomeGbp.toFixed(2)).toBe("2000.00");
  });

  it("excludes income received outside the tax year from the totals", () => {
    const events = [
      airdrop(MAIN, "2026-04-17T10:00:00Z", leg(BONK, "1000", "1336.10")),
      // Before 6 April 2026: not listed and not counted.
      airdrop(MAIN, "2026-03-01T10:00:00Z", leg(BONK, "1000", "1336.10")),
    ];
    const r = computeUk2026({ wallets: group, events }, rates);

    expect(r.income).toHaveLength(1);
    expect(r.totals.incomeGbp.toFixed(2)).toBe("1000.00");
  });
});
