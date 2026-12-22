import { describe, expect, it } from "vitest";
import { hmrcUsdMonthly } from "../src/rates/hmrc-monthly";
import { computeUk2026 } from "../src/packs/uk-2026";
import type { GroupWallet } from "../src/types";
import { BONK, MAIN, OLD, swap, leg, USDC } from "./build";

const group: GroupWallet[] = [
  { address: MAIN, label: "Main", proof: "signed" },
  { address: OLD, label: "Old", proof: "unproven" },
];
const rates = hmrcUsdMonthly();

describe("UK 2026 to 2027, tokens received from outside the group", () => {
  it("pools tokens sent in from outside the group at unknown cost, and matches a later sale to them", () => {
    const events = [
      {
        kind: "transfer" as const,
        id: "in-1",
        sig: "in-1",
        wallet: MAIN,
        time: Date.parse("2026-05-01T10:00:00Z") / 1000,
        direction: "in" as const,
        counterparty: OLD,
        leg: leg(BONK, "1000", "1350.2"),
      },
      swap(MAIN, "2026-08-20T10:00:00Z", leg(BONK, "400", "600"), leg(USDC, "600", "600")),
    ];
    const r = computeUk2026({ wallets: group, events }, rates);

    const sale = r.rows.find((x) => x.disposal.trade.mint === BONK);
    expect(sale).toBeDefined();
    expect(sale?.costStatus).toBe("unknown");
    expect(sale?.disposal.unknownQty.toFixed(2)).toBe("400.00");
    expect(sale?.disposal.costGbp.toFixed(2)).toBe("0.00");
    expect(sale?.rules).toContain("pool");
    expect(sale?.rules).not.toContain("no-holding");
    expect(r.counts.unknownCost).toBe(1);

    // The 600 left over stay in the pool, all at unknown cost.
    const pool = r.pools.find((p) => p.mint === BONK);
    expect(pool?.qty.toFixed(2)).toBe("600.00");
    expect(pool?.unknownQty.toFixed(2)).toBe("600.00");
    expect(pool?.costGbp.toFixed(2)).toBe("0.00");
  });
});
