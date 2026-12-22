import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import type { GroupWallet } from "../src/types";
import { BONK, leg, MAIN, opening, swap, USDC } from "./build";

const me: GroupWallet[] = [{ address: MAIN, label: "Main", proof: "signed" }];

describe("lot origin of a swap purchase", () => {
  it("marks the lot created by a swap with origin 'swap' in the slices of a later sale", () => {
    const r = readLedger({
      wallets: me,
      events: [
        // Buy 10 BONK for $100 with USDC.
        swap(MAIN, "2026-02-01T10:00:00Z", leg(USDC, "100", "100"), leg(BONK, "10", "100")),
        // Sell those 10 BONK later for $150.
        swap(MAIN, "2026-03-01T10:00:00Z", leg(BONK, "10", "150"), leg(USDC, "150", "150")),
      ],
      opening: [opening(MAIN, USDC, "100", "100")],
    });
    const sale = r.disposals.find((d) => d.mint === BONK);
    expect(sale?.slices).toHaveLength(1);
    expect(sale?.slices[0]?.origin).toBe("swap");
    expect(sale?.slices[0]?.costUsd?.toString()).toBe("100");
  });
});
