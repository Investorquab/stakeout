import { describe, expect, it } from "vitest";
import { computeUk2026 } from "../src/packs/uk-2026";
import { hmrcUsdMonthly } from "../src/rates/hmrc-monthly";
import type { GroupWallet } from "../src/types";
import { BONK, leg, MAIN, opening, swap, USDC } from "./build";

const group: GroupWallet[] = [{ address: MAIN, label: "Main", proof: "signed" }];
const rates = hmrcUsdMonthly();

describe("UK 2026 to 2027 sale counts", () => {
  it("counts a known-cost sale and a no-holding sale separately", () => {
    // Opening holding of 1000 BONK with a known cost, sold in full in the tax year: known cost.
    const held = opening(MAIN, BONK, "1000", "1341.2");
    const events = [
      swap(MAIN, "2026-05-10T10:00:00Z", leg(BONK, "1000", "1341.2"), leg(USDC, "1341.2", "1341.2")),
      // Nothing left in the pool and no buy within 30 days: cost is unknown.
      swap(MAIN, "2026-06-10T10:00:00Z", leg(BONK, "500", "670.6"), leg(USDC, "670.6", "670.6")),
    ];
    const r = computeUk2026({ wallets: group, events, opening: [held] }, rates);

    expect(r.counts.sales).toBe(2);
    expect(r.counts.unknownCost).toBe(1);
    expect(r.counts.partialCost).toBe(0);
    expect(r.counts.unpriced).toBe(0);

    const known = r.rows.find((x) => x.disposal.trade.date === "2026-05-10");
    const unknown = r.rows.find((x) => x.disposal.trade.date === "2026-06-10");
    expect(known?.costStatus).toBe("known");
    expect(unknown?.costStatus).toBe("unknown");
  });
});
