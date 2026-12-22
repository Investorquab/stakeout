import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import type { GroupWallet } from "../src/types";
import { BONK, BOT, leg, MAIN, opening, swap, t, USDC } from "./build";

const signed = (address: string): GroupWallet => ({ address, label: address, proof: "signed" });

describe("opening lots outside the group", () => {
  it("ignores an opening lot held by a wallet outside the group", () => {
    // The bot wallet holds an older lot of 10 BONK, but only MAIN is read.
    const botLot = { ...opening(BOT, BONK, "10", "50"), acquiredAt: t("2025-01-01T00:00:00Z") };
    const mainLot = { ...opening(MAIN, BONK, "5", "25"), acquiredAt: t("2025-06-01T00:00:00Z") };
    const r = readLedger({
      wallets: [signed(MAIN)],
      events: [swap(MAIN, "2026-02-01T10:00:00Z", leg(BONK, "12", "120"), leg(USDC, "120", "120"))],
      opening: [botLot, mainLot],
    });
    const sale = r.disposals.find((d) => d.mint === BONK);
    expect(sale?.slices.some((s) => s.wallet === BOT)).toBe(false);
    expect(sale?.costUsd.toString()).toBe("25");
    // Only MAIN's 5 BONK can be costed; the other 7 have no record in this group.
    expect(sale?.unknownQty.toString()).toBe("7");
    expect(sale?.costStatus).toBe("partial");
    expect(r.lotsLeft.some((l) => l.wallet === BOT)).toBe(false);
    expect(r.lotsLeft.filter((l) => l.mint === BONK)).toHaveLength(0);
  });

  it("consumes opening lots oldest-first even when given out of acquiredAt order", () => {
    const newer = { ...opening(MAIN, BONK, "10", "200"), acquiredAt: t("2025-09-01T00:00:00Z") };
    const older = { ...opening(MAIN, BONK, "10", "100"), acquiredAt: t("2025-03-01T00:00:00Z") };
    const r = readLedger({
      wallets: [signed(MAIN)],
      events: [swap(MAIN, "2026-02-01T10:00:00Z", leg(BONK, "4", "80"), leg(USDC, "80", "80"))],
      opening: [newer, older],
    });
    const sale = r.disposals.find((d) => d.mint === BONK);
    expect(sale?.slices).toHaveLength(1);
    expect(sale?.slices[0]?.acquiredAt).toBe(t("2025-03-01T00:00:00Z"));
    expect(sale?.costUsd.toString()).toBe("40");
    const left = r.lotsLeft.filter((l) => l.mint === BONK);
    expect(left.find((l) => l.acquiredAt === t("2025-03-01T00:00:00Z"))?.qty.toString()).toBe("6");
    expect(left.find((l) => l.acquiredAt === t("2025-09-01T00:00:00Z"))?.qty.toString()).toBe("10");
  });
});
