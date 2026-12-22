import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import type { GroupWallet } from "../src/types";
import { BONK, leg, MAIN, opening, swap, t, USDC } from "./build";

const signed = (address: string): GroupWallet => ({ address, label: address, proof: "signed" });

describe("opening lots are ordered by acquisition time", () => {
  // Two opening BONK lots for one wallet, listed newest first.
  // Old: 10 BONK bought 2025-06-01 for $100. New: 10 BONK bought 2025-09-01 for $200.
  const newer = { ...opening(MAIN, BONK, "10", "200"), acquiredAt: t("2025-09-01T00:00:00Z") };
  const older = { ...opening(MAIN, BONK, "10", "100"), acquiredAt: t("2025-06-01T00:00:00Z") };
  const sell = swap(MAIN, "2026-01-01T10:00:00Z", leg(BONK, "5", "250"), leg(USDC, "250", "250"));

  it("consumes the oldest opening lot first even when it is listed last", () => {
    const r = readLedger({ wallets: [signed(MAIN)], events: [sell], opening: [newer, older] });

    // FIFO: the 5 sold come from the older lot at $10 each, so cost $50 and gain $200.
    const sale = r.disposals[0];
    expect(sale?.costUsd.toString()).toBe("50");
    expect(sale?.gainUsd?.toString()).toBe("200");
    expect(sale?.slices).toHaveLength(1);
    expect(sale?.slices[0]?.lotId).toBe("opening:0");
    expect(sale?.slices[0]?.acquiredAt).toBe(t("2025-06-01T00:00:00Z"));
    expect(sale?.slices[0]?.qty.toString()).toBe("5");
  });

  it("lists the remaining lots in acquisition order, oldest as opening:0", () => {
    const r = readLedger({ wallets: [signed(MAIN)], events: [sell], opening: [newer, older] });

    const bonk = r.lotsLeft.filter((l) => l.mint === BONK);
    expect(bonk.map((l) => l.id)).toEqual(["opening:0", "opening:1"]);
    expect(bonk.map((l) => l.acquiredAt)).toEqual([t("2025-06-01T00:00:00Z"), t("2025-09-01T00:00:00Z")]);
    expect(bonk.map((l) => l.qty.toString())).toEqual(["5", "10"]);
    expect(bonk.map((l) => l.costUsd?.toString())).toEqual(["50", "200"]);
  });
});
