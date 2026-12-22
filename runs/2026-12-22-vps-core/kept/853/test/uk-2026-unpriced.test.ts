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

describe("UK 2026 to 2027 unpriced sales", () => {
  it("counts a sale with no USD value as unpriced, and still counts it as a sale", () => {
    const held = opening(MAIN, BONK, "2000", "13412");
    const events = [
      // Neither leg has a USD value, so the proceeds are unknown and the gain is null.
      swap(MAIN, "2026-08-20T10:00:00Z", leg(BONK, "1000", null), leg(USDC, "1000", null)),
      // A priced sale for contrast: it is counted and not unpriced.
      swap(MAIN, "2026-09-01T10:00:00Z", leg(BONK, "500", "668.35"), leg(USDC, "668.35", "668.35")),
    ];
    const r = computeUk2026({ wallets: group, events, opening: [held] }, rates);

    const unpriced = r.rows.filter((x) => x.status === "unpriced");
    expect(unpriced).toHaveLength(1);
    expect(unpriced[0]?.disposal.gainGbp).toBeNull();
    expect(unpriced[0]?.proceedsUsd).toBeNull();

    expect(r.counts.unpriced).toBe(1);
    expect(r.counts.sales).toBe(2);
    expect(r.rows.filter((x) => x.status === "counted")).toHaveLength(1);
  });
});
