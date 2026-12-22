import { describe, expect, it } from "vitest";
import { D } from "../src/money";
import { computeUk2026 } from "../src/packs/uk-2026";
import { hmrcUsdMonthly } from "../src/rates/hmrc-monthly";
import type { GroupWallet } from "../src/types";
import { BONK, BOT, leg, MAIN, OLD, opening, swap, USDC } from "./build";

const group: GroupWallet[] = [
  { address: MAIN, label: "Main", proof: "signed" },
  { address: BOT, label: "Bot", proof: "signed" },
  { address: OLD, label: "Old", proof: "unproven" },
];
const rates = hmrcUsdMonthly();

describe("UK 2026 to 2027 disposal rule labels", () => {
  it("labels a sale matched against the pool with uk-swap first and uk-pool, with no empty labels", () => {
    // Bought before the year, sold in August 2026: matched from the pool at average cost.
    const held = opening(MAIN, BONK, "1000", "1341.2");
    const events = [
      swap(MAIN, "2026-08-20T10:00:00Z", leg(BONK, "1000", "6683.5"), leg(USDC, "6683.5", "6683.5")),
    ];
    const r = computeUk2026({ wallets: group, events, opening: [held] }, rates, {
      lossesBroughtForwardGbp: D(0),
    });
    const row = r.rows.find((x) => x.disposal.trade.mint === BONK);
    expect(row).toBeDefined();
    expect(row?.rules[0]).toBe("uk-swap");
    expect(row?.rules).toContain("uk-pool");
    expect(row?.rules).toContain("pool");
    expect(row?.rules).toContain("gbp-rate");
    expect(row?.rules.filter((rule) => rule === "")).toHaveLength(0);
    expect(row?.rules.every((rule) => rule.length > 0)).toBe(true);
  });
});
