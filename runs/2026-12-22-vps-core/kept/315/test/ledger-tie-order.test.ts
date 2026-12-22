import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import type { GroupWallet } from "../src/types";
import { BONK, leg, MAIN, opening, swap, USDC } from "./build";

const signed = (address: string): GroupWallet => ({ address, label: address, proof: "signed" });

// Same-time swaps with ids out of order in the input: the ledger must process them by ascending id.
const at = "2026-02-01T10:00:00Z";
const withId = (id: string) => ({
  ...swap(MAIN, at, leg(USDC, "10", "10"), leg(BONK, "10", "10")),
  id,
  sig: `sig-${id}`,
});

describe("same-time events are ordered by ascending id", () => {
  it("puts 'a' before 'b' when 'b' comes first in the input", () => {
    const r = readLedger({
      wallets: [signed(MAIN)],
      events: [withId("b"), withId("a")],
      opening: [opening(MAIN, USDC, "100", "100")],
    });
    expect(r.disposals.map((d) => d.eventId)).toEqual(["a", "b"]);
  });

  it("pins the full tie-break for three same-time events in shuffled id order", () => {
    const r = readLedger({
      wallets: [signed(MAIN)],
      events: [withId("c"), withId("a"), withId("b")],
      opening: [opening(MAIN, USDC, "100", "100")],
    });
    expect(r.disposals.map((d) => d.eventId)).toEqual(["a", "b", "c"]);
  });
});
