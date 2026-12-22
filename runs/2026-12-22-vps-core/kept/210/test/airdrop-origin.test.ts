import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import type { GroupWallet } from "../src/types";
import { airdrop, BONK, leg, MAIN, swap, USDC } from "./build";

const me: GroupWallet[] = [{ address: MAIN, label: "Main", proof: "signed" }];

describe("airdrop lots keep their origin", () => {
  it("marks an airdropped lot left in the book with origin income", () => {
    // Airdrop 100 BONK worth $20: a lot with cost $20 and origin "income".
    const r = readLedger({
      wallets: me,
      events: [airdrop(MAIN, "2026-03-06T10:00:00Z", leg(BONK, "100", "20"))],
    });
    const lot = r.lotsLeft.find((l) => l.mint === BONK);
    expect(lot?.origin).toBe("income");
    expect(lot?.costUsd?.toString()).toBe("20");
  });

  it("marks the slice of a later sale that consumes an airdropped lot with origin income", () => {
    // Airdrop 100 BONK for $20, then sell all 100 for $50.
    const r = readLedger({
      wallets: me,
      events: [
        airdrop(MAIN, "2026-03-06T10:00:00Z", leg(BONK, "100", "20")),
        swap(MAIN, "2026-03-07T10:00:00Z", leg(BONK, "100", "50"), leg(USDC, "50", "50")),
      ],
    });
    const sale = r.disposals.find((d) => d.mint === BONK);
    expect(sale?.slices).toHaveLength(1);
    expect(sale?.slices[0]?.origin).toBe("income");
    expect(sale?.costUsd.toString()).toBe("20");
    expect(sale?.gainUsd?.toString()).toBe("30");
  });
});
