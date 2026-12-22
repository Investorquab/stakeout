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
  it("counts a sale with no known cost basis as unknownCost, and leaves partialCost alone", () => {
    // BONK is sold with no acquisition and no opening lot: entirely unknown cost.
    const unknownSale = swap(
      MAIN,
      "2026-05-10T10:00:00Z",
      leg(BONK, "1000", "1350.2"),
      leg(USDC, "1350.2", "1350.2"),
    );
    // DEAD: an opening lot of 100 with known cost, then 200 sold. 100 are covered, 100 have no cost.
    const partialSale = swap(
      MAIN,
      "2026-06-01T10:00:00Z",
      leg(DEAD, "200", "270.04"),
      leg(USDC, "270.04", "270.04"),
    );
    const held = opening(MAIN, DEAD, "100", "135.02");

    const r = computeUk2026({ wallets: group, events: [unknownSale, partialSale], opening: [held] }, rates);

    const unknownRow = r.rows.find((x) => x.disposal.trade.mint === BONK);
    const partialRow = r.rows.find((x) => x.disposal.trade.mint === DEAD);
    expect(unknownRow?.costStatus).toBe("unknown");
    expect(partialRow?.costStatus).toBe("partial");

    expect(r.counts.sales).toBe(2);
    expect(r.counts.unknownCost).toBe(1);
    expect(r.counts.partialCost).toBe(1);
  });
});
