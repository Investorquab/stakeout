import { describe, expect, it } from "vitest";
import { computeUk2026 } from "../src/packs/uk-2026";
import { hmrcUsdMonthly } from "../src/rates/hmrc-monthly";
import type { GroupWallet } from "../src/types";
import { BONK, DEAD, leg, MAIN, opening, swap, USDC } from "./build";

const group: GroupWallet[] = [{ address: MAIN, label: "Main", proof: "signed" }];
const rates = hmrcUsdMonthly();

describe("UK 2026 to 2027 unknown-cost count", () => {
  it("counts only sales with no acquisition record as unknown cost", () => {
    const events = [
      // BONK is sold with no prior buy in the pool: every sold unit is unknown-cost.
      swap(MAIN, "2026-05-10T10:00:00Z", leg(BONK, "1000", "2000"), leg(USDC, "2000", "2000")),
      // DEAD is held from an opening lot with a known cost: fully known sale.
      swap(MAIN, "2026-06-01T10:00:00Z", leg(DEAD, "1000", "1336.1"), leg(USDC, "1336.1", "1336.1")),
    ];
    const r = computeUk2026(
      { wallets: group, events, opening: [opening(MAIN, DEAD, "1000", "1350.2")] },
      rates,
    );

    expect(r.counts.sales).toBe(2);
    expect(r.counts.unknownCost).toBe(1);

    const bonk = r.rows.find((x) => x.disposal.trade.mint === BONK);
    const dead = r.rows.find((x) => x.disposal.trade.mint === DEAD);
    expect(bonk?.costStatus).toBe("unknown");
    expect(dead?.costStatus).toBe("known");
  });
});
