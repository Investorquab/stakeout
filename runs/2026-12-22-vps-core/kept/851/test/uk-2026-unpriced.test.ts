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

describe("UK 2026 to 2027 unpriced counts", () => {
  it("counts a sale with no USD value as unpriced, and not a priced sale", () => {
    // 1000 BONK held from before the events we read, at a known cost.
    const held = opening(MAIN, BONK, "1000", "1341.2");
    const events = [
      // Unpriced: neither leg has a USD value, so the gain cannot be priced.
      swap(MAIN, "2026-07-10T10:00:00Z", leg(BONK, "400", null), leg(USDC, "100", null)),
      // Priced: 300 BONK sold for $2,003.5 in August.
      swap(MAIN, "2026-08-20T10:00:00Z", leg(BONK, "300", "2003.5"), leg(USDC, "2003.5", "2003.5")),
    ];
    const r = computeUk2026({ wallets: group, events, opening: [held] }, rates);

    expect(r.rows).toHaveLength(2);
    const unpriced = r.rows.filter((x) => x.disposal.gainGbp === null);
    const priced = r.rows.filter((x) => x.disposal.gainGbp !== null);
    expect(unpriced).toHaveLength(1);
    expect(priced).toHaveLength(1);

    expect(r.counts.unpriced).toBe(unpriced.length);
    expect(r.counts.unpriced).toBe(1);
    expect(r.counts.sales).toBe(2);

    const pricedRow = r.rows.find((x) => x.disposal.gainGbp !== null);
    expect(pricedRow?.status).toBe("counted");
    expect(r.rows.find((x) => x.disposal.gainGbp === null)?.status).toBe("unpriced");
  });
});
