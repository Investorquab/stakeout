import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import type { GroupWallet } from "../src/types";
import { BONK, leg, MAIN, swap, USDC } from "./build";

const signed = (address: string): GroupWallet => ({ address, label: address, proof: "signed" });

describe("event order when times tie", () => {
  // Both swaps share one timestamp; only their ids decide the order.
  const same = "2026-02-01T10:00:00Z";
  const a = { ...swap(MAIN, same, leg(USDC, "10", "10"), leg(BONK, "10", "10")), id: "ev-a" };
  const b = { ...swap(MAIN, same, leg(USDC, "20", "20"), leg(BONK, "20", "20")), id: "ev-b" };

  it("orders tied events by id ascending when the lower id is listed first", () => {
    const r = readLedger({ wallets: [signed(MAIN)], events: [a, b] });
    expect(r.disposals.map((d) => d.eventId)).toEqual(["ev-a", "ev-b"]);
  });

  it("gives the same order when the input is reversed", () => {
    const r = readLedger({ wallets: [signed(MAIN)], events: [b, a] });
    expect(r.disposals.map((d) => d.eventId)).toEqual(["ev-a", "ev-b"]);
  });
});
