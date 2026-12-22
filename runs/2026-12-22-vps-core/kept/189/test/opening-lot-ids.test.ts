import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import type { GroupWallet } from "../src/types";
import { leg, MAIN, opening, swap, t, USDC, BONK } from "./build";

const signed: GroupWallet = { address: MAIN, label: MAIN, proof: "signed" };

/** Two opening lots of the same coin, the older one listed second to show the sort by date. */
function twoOpeningLots() {
  return [
    { ...opening(MAIN, USDC, "20", "40"), acquiredAt: t("2025-06-01T00:00:00Z") },
    { ...opening(MAIN, USDC, "10", "10"), acquiredAt: t("2025-01-01T00:00:00Z") },
  ];
}

describe("opening lot ids", () => {
  it("gives each opening lot a distinct id of opening:<index> in date order", () => {
    const r = readLedger({ wallets: [signed], events: [], opening: twoOpeningLots() });
    const ids = r.lotsLeft.map((l) => l.id);
    expect(ids).toEqual(["opening:0", "opening:1"]);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.every((id) => id.length > 0)).toBe(true);
  });

  it("keeps both opening lots in the book, each with its own quantity and cost", () => {
    const r = readLedger({ wallets: [signed], events: [], opening: twoOpeningLots() });
    expect(r.lotsLeft).toHaveLength(2);
    expect(r.lotsLeft.map((l) => l.qty.toString())).toEqual(["10", "20"]);
    expect(r.lotsLeft.map((l) => l.costUsd?.toString())).toEqual(["10", "40"]);
  });

  it("reports the opening lot id on the slice it supplies to a sale", () => {
    const r = readLedger({
      wallets: [signed],
      events: [swap(MAIN, "2026-02-01T00:00:00Z", leg(USDC, "15", "30"), leg(BONK, "1", "30"))],
      opening: twoOpeningLots(),
    });
    const sale = r.disposals.find((d) => d.mint === USDC);
    expect(sale?.slices.map((s) => s.lotId)).toEqual(["opening:0", "opening:1"]);
    expect(sale?.slices.map((s) => s.qty.toString())).toEqual(["10", "5"]);
  });
});
