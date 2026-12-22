import { describe, expect, it } from "vitest";
import { computeUk2026 } from "../src/packs/uk-2026";
import { hmrcUsdMonthly } from "../src/rates/hmrc-monthly";
import type { ChainEvent, GroupWallet } from "../src/types";
import { airdrop, BONK, leg, MAIN, OLD, opening, STRANGER, swap, t, USDC } from "./build";

const group: GroupWallet[] = [
  { address: MAIN, label: "Main", proof: "signed" },
  { address: OLD, label: "Old", proof: "unproven" },
];
const rates = hmrcUsdMonthly();

const provenSale = swap(
  MAIN,
  "2026-05-10T10:00:00Z",
  leg(BONK, "500", "1000"),
  leg(USDC, "1000", "1000"),
);
const provenIncome = airdrop(MAIN, "2026-05-20T10:00:00Z", leg(BONK, "50", "100"));

const unprovenSwap = swap(
  OLD,
  "2026-06-01T10:00:00Z",
  leg(BONK, "1000", "2000"),
  leg(USDC, "2000", "2000"),
);
const unprovenIncome = airdrop(OLD, "2026-06-02T10:00:00Z", leg(BONK, "300", "600"));
const unprovenOutflow: ChainEvent = {
  kind: "transfer",
  id: "old-out-1",
  sig: "old-out-1",
  wallet: OLD,
  time: t("2026-06-03T10:00:00Z"),
  direction: "out",
  counterparty: STRANGER,
  leg: leg(BONK, "200", "400"),
};

const lots = [opening(MAIN, BONK, "1000", "1341")];

describe("UK 2026 to 2027: wallets outside the proven set", () => {
  it("ignores unproven swaps, income and outflows while counting proven events", () => {
    const provenOnly = computeUk2026(
      { wallets: group, events: [provenSale, provenIncome], opening: lots },
      rates,
    );
    const withUnproven = computeUk2026(
      {
        wallets: group,
        events: [provenSale, unprovenSwap, provenIncome, unprovenIncome, unprovenOutflow],
        opening: lots,
      },
      rates,
    );

    // The proven events are still counted.
    expect(provenOnly.rows.map((r) => r.eventId)).toEqual([provenSale.id]);
    expect(provenOnly.income.map((i) => i.eventId)).toEqual([provenIncome.id]);
    expect(provenOnly.totals.gainsGbp.gt(0)).toBe(true);

    // The unproven events leave no trace.
    expect(withUnproven.rows.map((r) => r.eventId)).toEqual([provenSale.id]);
    expect(withUnproven.outflows).toHaveLength(0);
    expect(withUnproven.income.map((i) => i.eventId)).toEqual([provenIncome.id]);
    expect(withUnproven.income.some((i) => i.wallet === OLD)).toBe(false);

    // Totals match the proven-only run exactly.
    expect(withUnproven.totals.gainsGbp.toString()).toBe(provenOnly.totals.gainsGbp.toString());
    expect(withUnproven.totals.lossesGbp.toString()).toBe(provenOnly.totals.lossesGbp.toString());
    expect(withUnproven.totals.netGbp.toString()).toBe(provenOnly.totals.netGbp.toString());
    expect(withUnproven.totals.incomeGbp.toString()).toBe(provenOnly.totals.incomeGbp.toString());
    expect(withUnproven.counts.sales).toBe(1);
  });
});
