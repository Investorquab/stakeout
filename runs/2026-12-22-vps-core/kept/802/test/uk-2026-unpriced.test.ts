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

describe("UK 2026 to 2027 unpriced sales", () => {
  it("marks a sale with no USD proceeds as unpriced and keeps a priced sale counted", () => {
    // Sale with no USD value on either leg: its proceeds, and so its gain in pounds, are unknown.
    const unpricedSale = swap(MAIN, "2026-08-20T10:00:00Z", leg(BONK, "100", null), leg(USDC, "134", null));
    // Ordinary sale in the same run with a USD value, so it has a gain in pounds.
    const pricedSale = swap(
      MAIN,
      "2026-09-10T10:00:00Z",
      leg(BONK, "100", "133.67"),
      leg(USDC, "133.67", "133.67"),
    );
    const held = opening(MAIN, BONK, "1000", "13412");
    const r = computeUk2026({ wallets: group, events: [unpricedSale, pricedSale], opening: [held] }, rates);

    const unpriced = r.rows.find((x) => x.eventId === unpricedSale.id);
    const priced = r.rows.find((x) => x.eventId === pricedSale.id);

    expect(unpriced?.disposal.gainGbp).toBeNull();
    expect(unpriced?.proceedsUsd).toBeNull();
    expect(unpriced?.status).toBe("unpriced");

    expect(priced?.disposal.gainGbp).not.toBeNull();
    expect(priced?.status).toBe("counted");

    expect(r.counts.sales).toBe(2);
    expect(r.counts.unpriced).toBe(1);
  });
});
