import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import type { GroupWallet } from "../src/types";
import { BONK, leg, MAIN, swap, USDC } from "./build";

const signed = (address: string): GroupWallet => ({ address, label: address, proof: "signed" });

// Two events at the same second. The buy has the lower id and the sell the higher id.
// Ties must break by id, so the buy is read first and the sale has its cost.
const T = "2026-06-01T10:00:00Z";
const buy = { ...swap(MAIN, T, leg(USDC, "100", "100"), leg(BONK, "10", "100")), id: "a-buy" };
const sell = { ...swap(MAIN, T, leg(BONK, "10", "150"), leg(USDC, "150", "150")), id: "z-sell" };

describe("event order at equal times", () => {
  it("reads the lower id first when the higher id is given first", () => {
    const r = readLedger({ wallets: [signed(MAIN)], events: [sell, buy] });
    const sale = r.disposals.find((d) => d.mint === BONK);
    expect(sale?.eventId).toBe("z-sell");
    expect(sale?.costStatus).toBe("known");
    expect(sale?.costUsd.toString()).toBe("100");
    expect(sale?.gainUsd?.toString()).toBe("50");
  });

  it("gives the same result whichever order the events arrive in", () => {
    const forward = readLedger({ wallets: [signed(MAIN)], events: [buy, sell] });
    const reverse = readLedger({ wallets: [signed(MAIN)], events: [sell, buy] });
    expect(reverse.disposals).toEqual(forward.disposals);
  });
});
