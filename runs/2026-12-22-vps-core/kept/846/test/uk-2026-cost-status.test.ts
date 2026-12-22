import { describe, expect, it } from "vitest";
import { hmrcUsdMonthly } from "../src/rates/hmrc-monthly";
import { computeUk2026 } from "../src/packs/uk-2026";
import type { GroupWallet } from "../src/types";
import { BONK, BOT, leg, MAIN, OLD, opening, STRANGER, swap, USDC } from "./build";

const group: GroupWallet[] = [
  { address: MAIN, label: "Main", proof: "signed" },
  { address: BOT, label: "Bot", proof: "signed" },
  { address: OLD, label: "Old", proof: "unproven" },
];
const rates = hmrcUsdMonthly();

describe("UK 2026 cost status counts", () => {
  it("counts only the partly matched sale as partialCost and the cost-less sale as unknownCost", () => {
    // USDC is held at a known cost, so the USDC legs of these swaps are not unknown-cost sales.
    const usdcHeld = opening(MAIN, USDC, "5000", "5000");
    const events = [
      // Known cost: 1000 BONK bought for $1350.20, then sold alone from the pool on 20 May.
      swap(MAIN, "2026-05-10T10:00:00Z", leg(USDC, "1350.2", "1350.2"), leg(BONK, "1000", "1350.2")),
      swap(MAIN, "2026-05-20T10:00:00Z", leg(BONK, "1000", "1339.9"), leg(USDC, "1339.9", "1339.9")),
      // Unknown cost: 1000 BONK arrives from outside the group with no value, and is sold the same day.
      {
        kind: "transfer" as const,
        id: "gift-in",
        sig: "gift-in",
        wallet: MAIN,
        time: Date.parse("2026-07-01T09:00:00Z") / 1000,
        direction: "in" as const,
        counterparty: STRANGER,
        leg: leg(BONK, "1000", null),
      },
      swap(MAIN, "2026-07-01T10:00:00Z", leg(BONK, "1000", "1300"), leg(USDC, "1300", "1300")),
      // Partial cost: 500 BONK bought for $669.50 the same day, sell 1000. The other 500 has no holding.
      swap(MAIN, "2026-09-01T10:00:00Z", leg(USDC, "669.5", "669.5"), leg(BONK, "500", "669.5")),
      swap(MAIN, "2026-09-01T12:00:00Z", leg(BONK, "1000", "2600"), leg(USDC, "2600", "2600")),
    ];

    const r = computeUk2026({ wallets: group, events, opening: [usdcHeld] }, rates);

    const bonk = r.rows.filter((x) => x.disposal.trade.mint === BONK);
    expect(bonk.map((x) => x.costStatus)).toEqual(["known", "unknown", "partial"]);
    expect(r.counts.partialCost).toBe(1);
    expect(r.counts.unknownCost).toBe(1);
  });
});
