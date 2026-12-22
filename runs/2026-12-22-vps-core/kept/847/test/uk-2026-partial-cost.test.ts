import { describe, expect, it } from "vitest";
import { hmrcUsdMonthly } from "../src/rates/hmrc-monthly";
import { computeUk2026 } from "../src/packs/uk-2026";
import type { GroupWallet } from "../src/types";
import { BONK, BOT, leg, MAIN, OLD, opening, swap, USDC } from "./build";

const group: GroupWallet[] = [
  { address: MAIN, label: "Main", proof: "signed" },
  { address: BOT, label: "Bot", proof: "signed" },
  { address: OLD, label: "Old", proof: "unproven" },
];
const rates = hmrcUsdMonthly();

describe("UK 2026 to 2027 partially known cost", () => {
  it("marks a sale partly covered by an unknown-cost holding as partial", () => {
    // Opening lot of 1000 BONK with no cost, then a priced purchase of 1000 BONK in May 2026.
    const held = opening(MAIN, BONK, "1000", null);
    const events = [
      swap(MAIN, "2026-05-10T10:00:00Z", leg(USDC, "1350.2", "1350.2"), leg(BONK, "1000", "1350.2")),
      // Sell 1500 BONK in August 2026: half the pool cost is unknown, so 750 units have unknown cost.
      swap(MAIN, "2026-08-20T10:00:00Z", leg(BONK, "1500", "2005.05"), leg(USDC, "2005.05", "2005.05")),
    ];
    const r = computeUk2026({ wallets: group, events, opening: [held] }, rates);

    const bonkRows = r.rows.filter((x) => x.disposal.trade.mint === BONK);
    expect(bonkRows).toHaveLength(1);
    const row = bonkRows[0];
    expect(row?.disposal.unknownQty.toFixed(2)).toBe("750.00");
    expect(row?.costStatus).toBe("partial");
    expect(r.counts.partialCost).toBe(1);
  });
});
