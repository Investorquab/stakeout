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

describe("UK 2026 to 2027 cost status counts", () => {
  it("counts only the sale with part of its quantity uncosted as partial", () => {
    const held = [
      // Fully costed: 1000 DEAD held with a known cost.
      opening(MAIN, DEAD, "1000", "1350.2"),
      // Partly costed: 500 BONK with no known cost and 500 BONK with a known cost.
      opening(MAIN, BONK, "500", null),
      opening(MAIN, BONK, "500", "675.1"),
    ];
    const events = [
      swap(MAIN, "2026-08-20T10:00:00Z", leg(DEAD, "1000", "2673.4"), leg(USDC, "2673.4", "2673.4")),
      swap(MAIN, "2026-08-21T10:00:00Z", leg(BONK, "1000", "2673.4"), leg(USDC, "2673.4", "2673.4")),
    ];
    const r = computeUk2026({ wallets: group, events, opening: held }, rates);

    expect(r.counts.sales).toBe(2);
    expect(r.counts.partialCost).toBe(1);
    expect(r.counts.unknownCost).toBe(0);

    expect(r.rows.find((x) => x.disposal.trade.mint === BONK)?.costStatus).toBe("partial");
    expect(r.rows.find((x) => x.disposal.trade.mint === DEAD)?.costStatus).toBe("known");
  });
});
