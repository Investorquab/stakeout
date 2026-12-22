import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import { D } from "../src/money";
import type { GroupWallet, OpeningLot } from "../src/types";
import { BONK, BOT, leg, MAIN, swap, t, USDC } from "./build";

const signed = (address: string): GroupWallet => ({ address, label: address, proof: "signed" });

const lot = (wallet: string, acquiredAt: string, qty: string, costUsd: string): OpeningLot => ({
  wallet,
  mint: BONK,
  symbol: "BONK",
  qty: D(qty),
  costUsd: D(costUsd),
  acquiredAt: t(acquiredAt),
});

describe("opening lots are ordered oldest first", () => {
  it("draws the first sale from the oldest opening lot when the input is newest first", () => {
    // Two BONK lots in one wallet, given newest first. The oldest costs $50, the newest $200.
    const newer = lot(MAIN, "2025-09-01T00:00:00Z", "10", "200");
    const older = lot(MAIN, "2025-01-01T00:00:00Z", "10", "50");
    const r = readLedger({
      wallets: [signed(MAIN)],
      events: [swap(MAIN, "2026-01-10T00:00:00Z", leg(BONK, "10", "300"), leg(USDC, "300", "300"))],
      opening: [newer, older],
    });

    const sale = r.disposals.find((d) => d.mint === BONK);
    expect(sale?.slices).toHaveLength(1);
    expect(sale?.slices[0]?.lotId).toBe("opening:0");
    expect(sale?.slices[0]?.acquiredAt).toBe(t("2025-01-01T00:00:00Z"));
    expect(sale?.costUsd.toString()).toBe("50");
    expect(sale?.gainUsd?.toString()).toBe("250");

    // The newer lot is what is left, still at its own $200 cost.
    const left = r.lotsLeft.find((l) => l.mint === BONK);
    expect(left?.id).toBe("opening:1");
    expect(left?.acquiredAt).toBe(t("2025-09-01T00:00:00Z"));
    expect(left?.costUsd?.toString()).toBe("200");
  });

  it("orders opening lots across two wallets of the same person by acquisition time", () => {
    // The bot wallet holds the older lot, the main wallet the newer one; both are listed newest first.
    const newer = lot(MAIN, "2025-09-01T00:00:00Z", "10", "200");
    const older = lot(BOT, "2025-01-01T00:00:00Z", "10", "50");
    const r = readLedger({
      wallets: [signed(MAIN), signed(BOT)],
      events: [swap(MAIN, "2026-01-10T00:00:00Z", leg(BONK, "10", "300"), leg(USDC, "300", "300"))],
      opening: [newer, older],
    });

    const sale = r.disposals.find((d) => d.mint === BONK);
    expect(sale?.slices[0]?.wallet).toBe(BOT);
    expect(sale?.slices[0]?.lotId).toBe("opening:0");
    expect(sale?.costUsd.toString()).toBe("50");
    expect(sale?.gainUsd?.toString()).toBe("250");
  });
});
