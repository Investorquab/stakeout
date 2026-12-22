import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import type { GroupWallet } from "../src/types";
import { BONK, BOT, DEAD, leg, MAIN, opening, swap, USDC } from "./build";

const signed = (address: string): GroupWallet => ({ address, label: address, proof: "signed" });

describe("costFromOtherWallet", () => {
  it("is false when the sale is covered only by a lot with no cost", () => {
    // BOT acquires BONK with no price on either leg, so the lot's cost is null.
    // MAIN then sells that BONK: no known lot, so no cost came from another wallet.
    const r = readLedger({
      wallets: [signed(MAIN), signed(BOT)],
      events: [
        swap(BOT, "2026-01-10T00:00:00Z", leg(DEAD, "5", null), leg(BONK, "10", null)),
        swap(MAIN, "2026-02-01T00:00:00Z", leg(BONK, "10", "150"), leg(USDC, "150", "150")),
      ],
    });
    const sale = r.disposals.find((d) => d.mint === BONK && d.wallet === MAIN);
    expect(sale?.costStatus).toBe("unknown");
    expect(sale?.costFromOtherWallet).toBe(false);
  });

  it("is false when every known lot belongs to the sale's own wallet", () => {
    const r = readLedger({
      wallets: [signed(MAIN), signed(BOT)],
      events: [
        swap(MAIN, "2026-01-10T00:00:00Z", leg(USDC, "100", "100"), leg(BONK, "10", "100")),
        swap(MAIN, "2026-02-01T00:00:00Z", leg(BONK, "10", "150"), leg(USDC, "150", "150")),
      ],
      opening: [opening(MAIN, USDC, "100", "100")],
    });
    const sale = r.disposals.find((d) => d.mint === BONK && d.wallet === MAIN);
    expect(sale?.costStatus).toBe("known");
    expect(sale?.costFromOtherWallet).toBe(false);
  });

  it("is true when known lots come from both the sale's wallet and another wallet", () => {
    // BOT buys 5 BONK first, MAIN buys 5 BONK later. Selling 10 in MAIN takes both lots FIFO.
    const r = readLedger({
      wallets: [signed(MAIN), signed(BOT)],
      events: [
        swap(BOT, "2026-01-10T00:00:00Z", leg(USDC, "50", "50"), leg(BONK, "5", "50")),
        swap(MAIN, "2026-01-20T00:00:00Z", leg(USDC, "50", "50"), leg(BONK, "5", "50")),
        swap(MAIN, "2026-02-01T00:00:00Z", leg(BONK, "10", "150"), leg(USDC, "150", "150")),
      ],
      opening: [opening(BOT, USDC, "50", "50"), opening(MAIN, USDC, "50", "50")],
    });
    const sale = r.disposals.find((d) => d.mint === BONK && d.wallet === MAIN);
    expect(sale?.costStatus).toBe("known");
    expect(sale?.slices.map((s) => s.wallet)).toEqual([BOT, MAIN]);
    expect(sale?.costFromOtherWallet).toBe(true);
  });
});
