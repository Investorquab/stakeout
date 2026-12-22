import { describe, expect, it } from "vitest";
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

// Pool of 1000 BONK costing £10,000 (average £10 each). Both sales are in August 2026, at 1.3367 dollars per pound.
const heldLot = () => opening(MAIN, BONK, "1000", "13412");

describe("UK 2026 to 2027 totals", () => {
  it("sums a loss and a gain into losses, gains and net", () => {
    const events = [
      // Proceeds 2673.40 / 1.3367 = £2,000 against £5,000 of pool cost: loss of £3,000.
      swap(MAIN, "2026-08-20T10:00:00Z", leg(BONK, "500", "2673.4"), leg(USDC, "2673.4", "2673.4")),
      // Proceeds 13367 / 1.3367 = £10,000 against £5,000 of pool cost: gain of £5,000.
      swap(MAIN, "2026-08-21T10:00:00Z", leg(BONK, "500", "13367"), leg(USDC, "13367", "13367")),
    ];
    const r = computeUk2026({ wallets: group, events, opening: [heldLot()] }, rates);

    expect(r.totals.lossesGbp.toFixed(2)).toBe("-3000.00");
    expect(r.totals.gainsGbp.toFixed(2)).toBe("5000.00");
    expect(r.totals.netGbp.toFixed(2)).toBe("2000.00");
    expect(r.totals.lossesCarriedForwardGbp.toFixed(2)).toBe("0.00");
  });

  it("carries forward the loss when the net for the year is negative", () => {
    const events = [
      // Loss of £3,000 as above.
      swap(MAIN, "2026-08-20T10:00:00Z", leg(BONK, "500", "2673.4"), leg(USDC, "2673.4", "2673.4")),
      // Proceeds 8020.20 / 1.3367 = £6,000 against £5,000 of pool cost: gain of £1,000.
      swap(MAIN, "2026-08-21T10:00:00Z", leg(BONK, "500", "8020.2"), leg(USDC, "8020.2", "8020.2")),
    ];
    const r = computeUk2026({ wallets: group, events, opening: [heldLot()] }, rates);

    expect(r.totals.lossesGbp.toFixed(2)).toBe("-3000.00");
    expect(r.totals.gainsGbp.toFixed(2)).toBe("1000.00");
    expect(r.totals.netGbp.toFixed(2)).toBe("-2000.00");
    expect(r.totals.lossesCarriedForwardGbp.toFixed(2)).toBe("2000.00");
    expect(r.totals.chargeableGbp.toFixed(2)).toBe("0.00");
  });
});
