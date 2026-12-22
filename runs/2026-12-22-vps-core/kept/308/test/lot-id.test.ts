import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import type { GroupWallet } from "../src/types";
import { BONK, leg, MAIN, opening, swap, USDC } from "./build";

const wallets: GroupWallet[] = [{ address: MAIN, label: MAIN, proof: "signed" }];

describe("lot ids", () => {
  it("names each lot after its event and mint, distinct per lot", () => {
    const r = readLedger({
      wallets,
      events: [
        swap(MAIN, "2026-02-01T10:00:00Z", leg(USDC, "100", "100"), leg(BONK, "10", "100")),
        swap(MAIN, "2026-03-01T10:00:00Z", leg(USDC, "200", "200"), leg(BONK, "10", "200")),
      ],
      opening: [opening(MAIN, USDC, "300", "300")],
    });
    const bonk = r.lotsLeft.filter((l) => l.mint === BONK);
    expect(bonk).toHaveLength(2);
    for (const lot of bonk) {
      expect(lot.eventId).not.toBeNull();
      expect(lot.id).toBe(`${lot.eventId}:${BONK}`);
    }
    expect(bonk[0]?.id).not.toBe(bonk[1]?.id);
  });

  it("carries the lot id into the slices a sale takes from each lot", () => {
    const r = readLedger({
      wallets,
      events: [
        swap(MAIN, "2026-02-01T10:00:00Z", leg(USDC, "100", "100"), leg(BONK, "10", "100")),
        swap(MAIN, "2026-03-01T10:00:00Z", leg(USDC, "200", "200"), leg(BONK, "10", "200")),
        swap(MAIN, "2026-04-01T10:00:00Z", leg(BONK, "15", "450"), leg(USDC, "450", "450")),
      ],
      opening: [opening(MAIN, USDC, "300", "300")],
    });
    const sale = r.disposals.find((d) => d.mint === BONK);
    const left = r.lotsLeft.find((l) => l.mint === BONK);
    expect(sale?.slices).toHaveLength(2);
    const [first, second] = sale?.slices ?? [];
    expect(left?.eventId).not.toBeNull();
    // The 5 BONK still held come from the second buy; its lot id must match the slice that took from it.
    expect(second?.lotId).toBe(`${left?.eventId}:${BONK}`);
    expect(first?.lotId).toBeTruthy();
    expect(first?.lotId).not.toBe(second?.lotId);
  });
});
