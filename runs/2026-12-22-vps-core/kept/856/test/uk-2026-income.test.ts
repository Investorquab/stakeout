import { describe, expect, it } from "vitest";
import { D } from "../src/money";
import { computeUk2026 } from "../src/packs/uk-2026";
import { hmrcUsdMonthly } from "../src/rates/hmrc-monthly";
import type { GroupWallet } from "../src/types";
import { airdrop, BONK, BOT, leg, MAIN, OLD, USDC } from "./build";

const group: GroupWallet[] = [
  { address: MAIN, label: "Main", proof: "signed" },
  { address: BOT, label: "Bot", proof: "signed" },
  { address: OLD, label: "Old", proof: "unproven" },
];
const rates = hmrcUsdMonthly();

describe("UK 2026 to 2027 income", () => {
  it("totals in-year income in pounds, leaving out rows with no GBP value", () => {
    const events = [
      // May 2026 rate 1.3502: 675.10 / 1.3502 = £500.00.
      airdrop(MAIN, "2026-05-10T10:00:00Z", leg(BONK, "500", "675.1")),
      // August 2026 rate 1.3367: 267.34 / 1.3367 = £200.00.
      airdrop(BOT, "2026-08-20T10:00:00Z", leg(USDC, "267.34", "267.34")),
      // No price, so no GBP value; it must not count toward the total.
      airdrop(MAIN, "2026-09-01T10:00:00Z", leg(BONK, "10", null)),
    ];
    const r = computeUk2026({ wallets: group, events }, rates);

    // The income rows must be present, so the sum is not trivially zero.
    expect(r.income).toHaveLength(3);
    expect(r.income.filter((i) => i.valueGbp !== null)).toHaveLength(2);
    expect(r.income.filter((i) => i.valueGbp === null)).toHaveLength(1);

    const expected = r.income
      .filter((i) => i.valueGbp !== null)
      .reduce((acc, i) => acc.plus(i.valueGbp ?? D(0)), D(0));
    expect(expected.toFixed(2)).toBe("700.00");
    expect(r.totals.incomeGbp.toFixed(2)).toBe("700.00");
    expect(r.totals.incomeGbp.gt(0)).toBe(true);
  });
});
