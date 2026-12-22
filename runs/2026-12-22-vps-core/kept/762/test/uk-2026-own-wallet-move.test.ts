import { describe, expect, it } from "vitest";
import { computeUk2026 } from "../src/packs/uk-2026";
import { hmrcUsdMonthly } from "../src/rates/hmrc-monthly";
import type { GroupWallet } from "../src/types";
import { BONK, BOT, leg, MAIN, move, swap, USDC } from "./build";

const group: GroupWallet[] = [
  { address: MAIN, label: "Main", proof: "signed" },
  { address: BOT, label: "Bot", proof: "signed" },
];
const rates = hmrcUsdMonthly();

describe("UK 2026 to 2027: a non-swap move between two proven wallets", () => {
  it("leaves the pool unchanged: no outflow, no sale, no null-cost buy", () => {
    const events = [
      swap(MAIN, "2026-05-10T10:00:00Z", leg(USDC, "1350.2", "1350.2"), leg(BONK, "1000", "1350.2")),
      ...move(MAIN, BOT, "2026-05-12T10:00:00Z", leg(BONK, "1000", "1400")),
    ];
    const r = computeUk2026({ wallets: group, events }, rates);

    expect(r.outflows).toHaveLength(0);
    expect(r.rows.filter((x) => x.disposal.trade.mint === BONK)).toHaveLength(0);

    const pools = r.pools.filter((p) => p.mint === BONK);
    expect(pools).toHaveLength(1);
    expect(pools[0]?.qty.toString()).toBe("1000");
    // Cost 1350.20 / 1.3502 (May) = 1000.00, carried over unchanged.
    expect(pools[0]?.costGbp.toFixed(2)).toBe("1000.00");
  });

  it("uses the original cost when the receiving wallet later sells", () => {
    const events = [
      swap(MAIN, "2026-05-10T10:00:00Z", leg(USDC, "1350.2", "1350.2"), leg(BONK, "1000", "1350.2")),
      ...move(MAIN, BOT, "2026-05-12T10:00:00Z", leg(BONK, "1000", "1400")),
      swap(BOT, "2026-08-20T10:00:00Z", leg(BONK, "1000", "2673.4"), leg(USDC, "2673.4", "2673.4")),
    ];
    const r = computeUk2026({ wallets: group, events }, rates);

    expect(r.outflows).toHaveLength(0);
    const bonk = r.rows.filter((x) => x.disposal.trade.mint === BONK);
    expect(bonk).toHaveLength(1);
    expect(bonk[0]?.costStatus).toBe("known");
    // Proceeds 2673.40 / 1.3367 (Aug) = 2000.00, original cost 1000.00.
    expect(bonk[0]?.disposal.costGbp.toFixed(2)).toBe("1000.00");
    expect(bonk[0]?.disposal.gainGbp?.toFixed(2)).toBe("1000.00");
  });

  it("adds no null-cost buy for the incoming leg of a move between proven wallets", () => {
    const events = [
      swap(MAIN, "2026-05-10T10:00:00Z", leg(USDC, "1350.2", "1350.2"), leg(BONK, "1000", "1350.2")),
      ...move(MAIN, BOT, "2026-05-12T10:00:00Z", leg(BONK, "1000", "1400")),
    ];
    const incoming = events.find((e) => e.kind === "transfer" && e.direction === "in");
    expect(incoming).toBeDefined();
    const r = computeUk2026({ wallets: group, events }, rates);

    expect(r.outflows).toHaveLength(0);
    expect(r.rows.filter((x) => x.disposal.trade.mint === BONK)).toHaveLength(0);
    const pools = r.pools.filter((p) => p.mint === BONK);
    expect(pools).toHaveLength(1);
    expect(pools[0]?.qty.toString()).toBe("1000");
    expect(pools[0]?.costGbp.toFixed(2)).toBe("1000.00");
  });
});
