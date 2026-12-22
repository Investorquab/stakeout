import { describe, expect, it } from "vitest";
import { D } from "../src/money";
import { computeUk2026 } from "../src/packs/uk-2026";
import { hmrcUsdMonthly } from "../src/rates/hmrc-monthly";
import type { GroupWallet } from "../src/types";
import { airdrop, BONK, BOT, leg, MAIN, OLD, swap, USDC } from "./build";

const group: GroupWallet[] = [
  { address: MAIN, label: "Main", proof: "signed" },
  { address: BOT, label: "Bot", proof: "signed" },
  { address: OLD, label: "Old", proof: "unproven" },
];
const rates = hmrcUsdMonthly();

describe("UK 2026 to 2027: in-year income", () => {
  it("lists an in-year reward with its GBP value and enters the pool at that value", () => {
    // 100 BONK received as a reward in May 2026: $1,350.20 at 1.3502 dollars per pound (May) = £1,000.
    const reward = airdrop(MAIN, "2026-05-10T10:00:00Z", leg(BONK, "100", "1350.2"));
    // Later sale of the same 100 BONK for $267.34 at 1.3367 (Aug) = £200, so the pool cost of £1,000 gives a £800 loss.
    const events = [
      reward,
      swap(MAIN, "2026-08-20T10:00:00Z", leg(BONK, "100", "267.34"), leg(USDC, "267.34", "267.34")),
    ];
    const r = computeUk2026({ wallets: group, events }, rates, { lossesBroughtForwardGbp: D(0) });

    expect(r.income).toHaveLength(1);
    const row = r.income[0];
    expect(row?.eventId).toBe(reward.id);
    expect(row?.wallet).toBe(MAIN);
    expect(row?.date).toBe("2026-05-10");
    expect(row?.valueUsd?.toFixed(2)).toBe("1350.20");
    expect(row?.valueGbp?.toFixed(2)).toBe("1000.00");
    expect(row?.rate.rate.toString()).toBe("1.3502");
    expect(r.totals.incomeGbp.toFixed(2)).toBe("1000.00");

    const sale = r.rows.find((x) => x.disposal.trade.mint === BONK);
    expect(sale?.disposal.costGbp.toFixed(2)).toBe("1000.00");
    expect(sale?.disposal.gainGbp?.toFixed(2)).toBe("-800.00");
    expect(sale?.costStatus).toBe("known");
    expect(r.outflows).toHaveLength(0);
  });
});
