import { describe, expect, it } from "vitest";
import { computeUk2026 } from "../src/packs/uk-2026";
import { hmrcUsdMonthly } from "../src/rates/hmrc-monthly";
import type { GroupWallet } from "../src/types";
import { BONK, leg, MAIN, opening, swap, USDC } from "./build";

const group: GroupWallet[] = [{ address: MAIN, label: "Main", proof: "signed" }];
const rates = hmrcUsdMonthly();

describe("UK 2026 to 2027 unpriced sales", () => {
  it("counts an unpriced sale as unpriced while priced sales are not", () => {
    const held = opening(MAIN, BONK, "1000", "1341.2");
    const events = [
      // Priced sale: USD proceeds present.
      swap(MAIN, "2026-06-01T10:00:00Z", leg(BONK, "500", "1339.9"), leg(USDC, "1339.9", "1339.9")),
      // Unpriced sale: neither leg has a USD value, so proceeds and gainGbp are null.
      swap(MAIN, "2026-07-01T10:00:00Z", leg(BONK, "300", null), leg(USDC, "1", null)),
    ];
    const r = computeUk2026({ wallets: group, events, opening: [held] }, rates);
    expect(r.counts.sales).toBe(2);
    expect(r.counts.unpriced).toBe(1);
  });

  it("reports zero unpriced sales when every sale is priced", () => {
    const held = opening(MAIN, BONK, "1000", "1341.2");
    const events = [
      swap(MAIN, "2026-06-01T10:00:00Z", leg(BONK, "500", "1339.9"), leg(USDC, "1339.9", "1339.9")),
      swap(MAIN, "2026-07-01T10:00:00Z", leg(BONK, "300", "1000"), leg(USDC, "1000", "1000")),
    ];
    const r = computeUk2026({ wallets: group, events, opening: [held] }, rates);
    expect(r.counts.sales).toBe(2);
    expect(r.counts.unpriced).toBe(0);
  });
});
