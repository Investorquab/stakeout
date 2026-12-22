import { describe, expect, it } from "vitest";
import { D } from "../src/money";
import { computeUk2026 } from "../src/packs/uk-2026";
import { hmrcUsdMonthly } from "../src/rates/hmrc-monthly";
import type { GroupWallet } from "../src/types";
import { BONK, BOT, leg, MAIN, OLD, opening, swap, USDC } from "./build";

const group: GroupWallet[] = [
  { address: MAIN, label: "Main", proof: "signed" },
  { address: BOT, label: "Bot", proof: "signed" },
  { address: OLD, label: "Old", proof: "unproven" },
];
const rates = hmrcUsdMonthly();

describe("UK 2026 to 2027 sale leg of a swap", () => {
  it("matches a coin sold in a swap as a sell disposal with its gain", () => {
    // Bought before the events we read: 1000 at $13,412 in June 2025, £10,000 at 1.3412.
    const held = opening(MAIN, BONK, "1000", "13412");
    const events = [
      swap(MAIN, "2026-08-20T10:00:00Z", leg(BONK, "1000", "40101"), leg(USDC, "40101", "40101")),
    ];
    const r = computeUk2026({ wallets: group, events, opening: [held] }, rates, {
      taxableIncomeGbp: D(30000),
    });

    const row = r.rows.find((x) => x.disposal.trade.mint === BONK);
    expect(row, "the sold coin is matched as a disposal").toBeDefined();
    expect(row?.disposal.trade.side).toBe("sell");
    expect(row?.disposal.trade.id.endsWith(":sell")).toBe(true);
    expect(row?.disposal.trade.qty.toString()).toBe("1000");
    // Proceeds 40101 / 1.3367 = £30,000 less £10,000 cost = £20,000 gain.
    expect(row?.disposal.gainGbp?.toFixed(2)).toBe("20000.00");
    expect(r.counts.sales).toBe(1);
    expect(r.totals.netGbp.toFixed(2)).toBe("20000.00");
  });
});
