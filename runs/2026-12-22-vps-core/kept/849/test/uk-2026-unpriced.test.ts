import { describe, expect, it } from "vitest";
import { hmrcUsdMonthly } from "../src/rates/hmrc-monthly";
import { computeUk2026 } from "../src/packs/uk-2026";
import type { GroupWallet } from "../src/types";
import { BONK, BOT, leg, MAIN, OLD, opening, USDC, swap } from "./build";

const group: GroupWallet[] = [
  { address: MAIN, label: "Main", proof: "signed" },
  { address: BOT, label: "Bot", proof: "signed" },
  { address: OLD, label: "Old", proof: "unproven" },
];
const rates = hmrcUsdMonthly();

describe("UK 2026 to 2027 unpriced sales", () => {
  it("counts one unpriced sale and leaves its gain null", () => {
    const events = [
      swap(MAIN, "2026-08-20T10:00:00Z", leg(BONK, "1000", null), leg(USDC, "5000", null)),
    ];
    const r = computeUk2026({ wallets: group, events, opening: [opening(MAIN, BONK, "1000", "1341.2")] }, rates);
    expect(r.rows).toHaveLength(1);
    expect(r.rows[0]?.status).toBe("unpriced");
    expect(r.rows[0]?.disposal.gainGbp).toBeNull();
    expect(r.counts.unpriced).toBe(1);
    expect(r.counts.sales).toBe(1);
  });

  it("counts only the unpriced sales when priced and unpriced sales coexist", () => {
    const events = [
      swap(MAIN, "2026-08-20T10:00:00Z", leg(BONK, "1000", "1336.7"), leg(USDC, "1336.7", "1336.7")),
      swap(MAIN, "2026-09-10T10:00:00Z", leg(BONK, "1000", null), leg(USDC, "1000", null)),
      swap(MAIN, "2026-09-15T10:00:00Z", leg(BONK, "500", "668.35"), leg(USDC, "668.35", "668.35")),
    ];
    const r = computeUk2026({ wallets: group, events, opening: [opening(MAIN, BONK, "2500", "3353")] }, rates);
    expect(r.counts.sales).toBe(3);
    expect(r.rows.filter((x) => x.status === "counted")).toHaveLength(2);
    expect(r.counts.unpriced).toBe(1);
    expect(r.counts.unpriced).not.toBe(0);
    expect(r.counts.unpriced).not.toBe(r.counts.sales);
  });
});
