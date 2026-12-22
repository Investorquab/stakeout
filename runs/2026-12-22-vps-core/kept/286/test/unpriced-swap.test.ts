import { describe, expect, it } from "vitest";
import { readLedger, swapProceeds } from "../src/ledger";
import type { SwapEvent } from "../src/types";
import { BONK, DEAD, leg, MAIN, swap } from "./build";

describe("swap with no market price on either leg", () => {
  const unpriced = (): SwapEvent =>
    swap(
      MAIN,
      "2026-02-01T00:00:00Z",
      leg(DEAD, "5", null, { kind: "missing" }),
      leg(BONK, "1", null, { kind: "missing" }),
    ) as SwapEvent;

  it("reports exactly a missing price with no USD value from swapProceeds", () => {
    expect(swapProceeds(unpriced())).toEqual({ usd: null, price: { kind: "missing" } });
  });

  it("carries the missing price kind onto the disposal", () => {
    const r = readLedger({
      wallets: [{ address: MAIN, label: MAIN, proof: "signed" }],
      events: [unpriced()],
      opening: [],
    });
    expect(r.disposals).toHaveLength(1);
    expect(r.disposals[0]?.proceedsUsd).toBeNull();
    expect(r.disposals[0]?.price).toEqual({ kind: "missing" });
  });
});
