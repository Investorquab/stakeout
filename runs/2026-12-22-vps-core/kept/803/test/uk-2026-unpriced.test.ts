import { describe, expect, it } from "vitest";
import { hmrcUsdMonthly } from "../src/rates/hmrc-monthly";
import { computeUk2026 } from "../src/packs/uk-2026";
import type { GroupWallet } from "../src/types";
import { BONK, BOT, DEAD, leg, MAIN, OLD, opening, swap, USDC } from "./build";

const group: GroupWallet[] = [
  { address: MAIN, label: "Main", proof: "signed" },
  { address: BOT, label: "Bot", proof: "signed" },
  { address: OLD, label: "Old", proof: "unproven" },
];
const rates = hmrcUsdMonthly();

describe("UK 2026 to 2027 sale status", () => {
  it("marks a sale with no USD price as unpriced and a priced sale as counted", () => {
    const held = opening(MAIN, BONK, "1000", "1341.2");
    const heldDead = opening(MAIN, DEAD, "10", "100");
    const events = [
      // Priced sale: proceeds come from the sold leg's own trade price.
      swap(MAIN, "2026-08-20T10:00:00Z", leg(BONK, "1000", "2673.4"), leg(USDC, "2673.4", "2673.4")),
      // Unpriced sale: neither leg has a USD price, so proceeds and gain are null.
      swap(MAIN, "2026-09-01T10:00:00Z", leg(DEAD, "10", null), leg(USDC, "5", null)),
    ];
    const r = computeUk2026({ wallets: group, events, opening: [held, heldDead] }, rates);

    const priced = r.rows.find((x) => x.disposal.trade.mint === BONK);
    const unpriced = r.rows.find((x) => x.disposal.trade.mint === DEAD);

    expect(priced).toBeDefined();
    expect(priced?.disposal.gainGbp).not.toBeNull();
    expect(priced?.status).toBe("counted");

    expect(unpriced).toBeDefined();
    expect(unpriced?.disposal.gainGbp).toBeNull();
    expect(unpriced?.status).toBe("unpriced");

    expect(r.counts.sales).toBe(2);
    expect(r.counts.unpriced).toBe(1);
  });
});
