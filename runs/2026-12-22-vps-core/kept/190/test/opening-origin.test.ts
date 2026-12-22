import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import type { GroupWallet } from "../src/types";
import { BONK, leg, MAIN, opening, swap, USDC } from "./build";

const me: GroupWallet[] = [{ address: MAIN, label: MAIN, proof: "signed" }];

describe("opening lots carry their origin", () => {
  it("marks each lot read back from the book as opening, with its opening id", () => {
    const r = readLedger({
      wallets: me,
      events: [],
      opening: [opening(MAIN, USDC, "100", "100"), opening(MAIN, BONK, "10", "50")],
    });
    const lots = r.lotsLeft;
    expect(lots.map((l) => l.id).sort()).toEqual(["opening:0", "opening:1"]);
    for (const lot of lots) {
      expect(lot.origin, lot.id).toBe("opening");
      expect(lot.eventId, lot.id).toBeNull();
      expect(lot.wallet, lot.id).toBe(MAIN);
    }
  });

  it("reports opening origin on the slice when a sale draws from an opening lot", () => {
    const r = readLedger({
      wallets: me,
      events: [swap(MAIN, "2026-02-01T10:00:00Z", leg(USDC, "10", "10"), leg(BONK, "1", "10"))],
      opening: [opening(MAIN, USDC, "100", "100")],
    });
    const sale = r.disposals.find((d) => d.mint === USDC);
    expect(sale?.slices).toHaveLength(1);
    expect(sale?.slices[0]?.origin).toBe("opening");
    expect(sale?.slices[0]?.lotId).toMatch(/^opening:\d+$/);
  });
});
