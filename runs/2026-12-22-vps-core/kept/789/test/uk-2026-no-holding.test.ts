import { describe, expect, it } from "vitest";
import { hmrcUsdMonthly } from "../src/rates/hmrc-monthly";
import type { GroupWallet } from "../src/types";
import { computeUk2026 } from "../src/packs/uk-2026";
import { BONK, leg, MAIN, swap, USDC } from "./build";

const group: GroupWallet[] = [{ address: MAIN, label: "Main", proof: "signed" }];
const rates = hmrcUsdMonthly();

describe("UK 2026 rule list for a sale larger than the holding", () => {
  it("leaves out the no-holding rule and keeps gbp-rate last", () => {
    const events = [
      // Buy 400 BONK in May, so the pool holds 400 when the July sale happens.
      swap(MAIN, "2026-05-10T10:00:00Z", leg(USDC, "540.08", "540.08"), leg(BONK, "400", "540.08")),
      // Sell 1000 BONK in July: 400 come from the pool, 600 are not held.
      swap(MAIN, "2026-07-01T10:00:00Z", leg(BONK, "1000", "1336.1"), leg(USDC, "1336.1", "1336.1")),
    ];
    const r = computeUk2026({ wallets: group, events }, rates);
    const row = r.rows.find((x) => x.disposal.trade.mint === BONK);

    expect(row).toBeDefined();
    // The disposal really has a part the matcher marked no-holding.
    expect(row?.disposal.parts.map((p) => p.rule)).toContain("no-holding");
    // The row's rules list keeps the real rules only.
    expect(row?.rules).toEqual(["uk-swap", "uk-pool", "pool", "gbp-rate"]);
    expect(row?.rules).not.toContain("no-holding");
    expect(row?.rules.at(-1)).toBe("gbp-rate");
  });
});
