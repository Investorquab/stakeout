import { describe, expect, it } from "vitest";
import { type RateTable } from "../src/fx";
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
const rates: RateTable = hmrcUsdMonthly();

describe("UK 2026 to 2027 rule lists", () => {
  it("does not list no-holding on a sale with nothing to match it", () => {
    // BONK is sold with no BONK ever acquired, so the whole sale is 'no-holding'.
    const sale = swap(MAIN, "2026-06-01T10:00:00Z", leg(BONK, "1000", "1339.9"), leg(USDC, "1339.9", "1339.9"));
    const r = computeUk2026({ wallets: group, events: [sale] }, rates);
    const row = r.rows.find((x) => x.eventId === sale.id);

    expect(row?.disposal.parts.map((p) => p.rule)).toEqual(["no-holding"]);
    expect(row?.rules).toEqual(["uk-swap", "uk-pool", "gbp-rate"]);
    expect(row?.rules).not.toContain("no-holding");
  });

  it("keeps the matching rule for a sale backed by a holding", () => {
    // 1000 BONK held from before the tax year, then all 1000 sold: matched by the pool.
    const held = opening(MAIN, BONK, "1000", "13412");
    const sale = swap(MAIN, "2026-08-20T10:00:00Z", leg(BONK, "1000", "40101"), leg(USDC, "40101", "40101"));
    const r = computeUk2026({ wallets: group, events: [sale], opening: [held] }, rates, {
      taxableIncomeGbp: D(0),
    });
    const row = r.rows.find((x) => x.eventId === sale.id);

    expect(row?.disposal.parts.map((p) => p.rule)).toEqual(["pool"]);
    expect(row?.rules).toEqual(["uk-swap", "uk-pool", "pool", "gbp-rate"]);
    expect(row?.rules).not.toContain("no-holding");
  });

  it("lists the pool rule but not no-holding when a sale is only partly backed", () => {
    // 400 BONK held, 1000 sold: 400 from the pool, 600 with nothing to match.
    const held = opening(MAIN, BONK, "400", "5364.8");
    const sale = swap(MAIN, "2026-08-20T10:00:00Z", leg(BONK, "1000", "40101"), leg(USDC, "40101", "40101"));
    const r = computeUk2026({ wallets: group, events: [sale], opening: [held] }, rates);
    const row = r.rows.find((x) => x.eventId === sale.id);

    expect(row?.disposal.parts.map((p) => p.rule).sort()).toEqual(["no-holding", "pool"]);
    expect(row?.rules).toEqual(["uk-swap", "uk-pool", "pool", "gbp-rate"]);
  });
});
