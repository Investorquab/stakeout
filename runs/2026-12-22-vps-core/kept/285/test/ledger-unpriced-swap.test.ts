import { describe, expect, it } from "vitest";
import { readLedger, swapProceeds } from "../src/ledger";
import type { GroupWallet } from "../src/types";
import { BONK, DEAD, leg, MAIN, swap } from "./build";

const signed = (address: string): GroupWallet => ({ address, label: address, proof: "signed" });

describe("unpriced swaps", () => {
  it("gives a swap with no price on either leg a missing price and no USD value", () => {
    const e = swap(MAIN, "2026-02-01T00:00:00Z", leg(DEAD, "5", null), leg(BONK, "1", null));
    const proceeds = swapProceeds(e);
    expect(proceeds.price).toStrictEqual({ kind: "missing" });
    expect(proceeds.usd).toBeNull();
  });

  it("carries the missing price through to the disposal", () => {
    const r = readLedger({
      wallets: [signed(MAIN)],
      events: [swap(MAIN, "2026-02-01T00:00:00Z", leg(DEAD, "5", null), leg(BONK, "1", null))],
    });
    expect(r.disposals[0]?.price).toStrictEqual({ kind: "missing" });
    expect(r.disposals[0]?.proceedsUsd).toBeNull();
  });
});
