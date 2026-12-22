import { describe, expect, it } from "vitest";
import { computeUk2026 } from "../src/packs/uk-2026";
import { hmrcUsdMonthly } from "../src/rates/hmrc-monthly";
import type { GroupWallet } from "../src/types";
import { BONK, leg, MAIN, opening, swap, USDC } from "./build";

const group: GroupWallet[] = [{ address: MAIN, label: "Main", proof: "signed" }];
const rates = hmrcUsdMonthly();

describe("UK 2026 to 2027 sale status", () => {
  it("marks a priced sale counted and a sale with no USD price unpriced", () => {
    // 2000 BONK held at a known cost; one sale is priced, the other has no USD value on either leg.
    const held = opening(MAIN, BONK, "2000", "26824");
    const events = [
      swap(MAIN, "2026-08-20T10:00:00Z", leg(BONK, "1000", "40101"), leg(USDC, "40101", "40101")),
      swap(MAIN, "2026-09-10T10:00:00Z", leg(BONK, "1000", null), leg(USDC, "1000", null)),
    ];
    const r = computeUk2026({ wallets: group, events, opening: [held] }, rates);

    const priced = r.rows.find((x) => x.eventId === events[0]?.id);
    const unpriced = r.rows.find((x) => x.eventId === events[1]?.id);
    expect(priced?.disposal.gainGbp).not.toBeNull();
    expect(priced?.status).toBe("counted");
    expect(unpriced?.disposal.gainGbp).toBeNull();
    expect(unpriced?.status).toBe("unpriced");
    expect(r.counts.unpriced).toBe(1);
    expect(r.counts.sales).toBe(2);
  });

  it("reports no unpriced sales when every sale is priced", () => {
    const held = opening(MAIN, BONK, "2000", "26824");
    const events = [
      swap(MAIN, "2026-08-20T10:00:00Z", leg(BONK, "1000", "40101"), leg(USDC, "40101", "40101")),
      swap(MAIN, "2026-09-10T10:00:00Z", leg(BONK, "1000", "40101"), leg(USDC, "40101", "40101")),
    ];
    const r = computeUk2026({ wallets: group, events, opening: [held] }, rates);

    expect(r.rows.every((x) => x.status === "counted")).toBe(true);
    expect(r.counts.unpriced).toBe(0);
  });
});
