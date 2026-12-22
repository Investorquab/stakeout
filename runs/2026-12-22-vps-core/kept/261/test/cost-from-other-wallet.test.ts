import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import type { GroupWallet, OpeningLot } from "../src/types";
import { BONK, BOT, leg, MAIN, opening, swap, USDC } from "./build";

const signed = (address: string): GroupWallet => ({ address, label: address, proof: "signed" });

describe("costFromOtherWallet", () => {
  it("is false when the consumed known-cost lot has no wallet", () => {
    // A lot whose wallet is null (cast, since the type says string) with a known cost.
    // The null-address group member lets it through the opening filter.
    const nullWalletLot = { ...opening(MAIN, BONK, "10", "100"), wallet: null } as unknown as OpeningLot;
    const nullWallet = { address: null, label: "none", proof: "signed" } as unknown as GroupWallet;
    const r = readLedger({
      wallets: [nullWallet, signed(MAIN)],
      events: [swap(MAIN, "2026-03-01T10:00:00Z", leg(BONK, "10", "150"), leg(USDC, "150", "150"))],
      opening: [nullWalletLot],
    });
    const sale = r.disposals.find((d) => d.mint === BONK);
    expect(sale?.costStatus).toBe("known");
    expect(sale?.costUsd.toString()).toBe("100");
    expect(sale?.costFromOtherWallet).toBe(false);
  });

  it("is true when the consumed known-cost lot was bought in a different real wallet", () => {
    const r = readLedger({
      wallets: [signed(MAIN), signed(BOT)],
      events: [swap(MAIN, "2026-03-01T10:00:00Z", leg(BONK, "10", "150"), leg(USDC, "150", "150"))],
      opening: [opening(BOT, BONK, "10", "100")],
    });
    const sale = r.disposals.find((d) => d.mint === BONK);
    expect(sale?.costStatus).toBe("known");
    expect(sale?.slices[0]?.wallet).toBe(BOT);
    expect(sale?.costFromOtherWallet).toBe(true);
  });
});
