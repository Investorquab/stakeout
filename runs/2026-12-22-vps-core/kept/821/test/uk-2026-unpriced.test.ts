import { describe, expect, it } from "vitest";
import { computeUk2026 } from "../src/packs/uk-2026";
import { hmrcUsdMonthly } from "../src/rates/hmrc-monthly";
import type { GroupWallet } from "../src/types";
import { BONK, BOT, DEAD, leg, MAIN, OLD, opening, swap, USDC } from "./build";

const group: GroupWallet[] = [
  { address: MAIN, label: "Main", proof: "signed" },
  { address: BOT, label: "Bot", proof: "signed" },
  { address: OLD, label: "Old", proof: "unproven" },
];
const rates = hmrcUsdMonthly();

describe("UK 2026 to 2027 unpriced disposals", () => {
  it("leaves an unpriced in-year sale out of the gains, losses and net totals without throwing", () => {
    // BONK: 1000 bought for $13,412 (£10,000), sold for $40,101 (£30,000) in August, gain £20,000.
    // DEAD: 500 held with a $1,000 cost, sold in August with no USD price at all.
    const events = [
      swap(MAIN, "2026-08-20T10:00:00Z", leg(BONK, "1000", "40101"), leg(USDC, "40101", "40101")),
      swap(MAIN, "2026-08-21T10:00:00Z", leg(DEAD, "500", null), leg(USDC, "100", null)),
    ];
    const opened = [
      opening(MAIN, BONK, "1000", "13412"),
      opening(MAIN, DEAD, "500", "1000"),
    ];

    const r = computeUk2026({ wallets: group, events, opening: opened }, rates);

    expect(r.counts.sales).toBe(2);
    expect(r.counts.unpriced).toBe(1);

    const dead = r.rows.find((x) => x.disposal.trade.mint === DEAD);
    expect(dead?.status).toBe("unpriced");
    expect(dead?.disposal.gainGbp).toBeNull();

    const bonk = r.rows.find((x) => x.disposal.trade.mint === BONK);
    expect(bonk?.status).toBe("counted");
    expect(bonk?.disposal.gainGbp?.toFixed(2)).toBe("20000.00");

    expect(r.totals.gainsGbp.toFixed(2)).toBe("20000.00");
    expect(r.totals.lossesGbp.toFixed(2)).toBe("0.00");
    expect(r.totals.netGbp.toFixed(2)).toBe("20000.00");
  });
});
