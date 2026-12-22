import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import type { GroupWallet } from "../src/types";
import { BONK, DEAD, leg, MAIN, opening, swap, USDC } from "./build";

const wallets: GroupWallet[] = [{ address: MAIN, label: "Main", proof: "signed" }];
const nil = { kind: "nil" as const, evidence: "pool had no trades for 30 days" };
const candle = { kind: "candle" as const, pool: "P", minute: 1 };

describe("market pricing only counts trade and candle prices", () => {
  it("does not value a sale from a nil-priced leg that carries a USD figure", () => {
    // The sold leg is nil-priced but has a USD figure of 100. Only the candle-priced
    // bought leg is market priced, so proceeds must be 3, not 100.
    const r = readLedger({
      wallets,
      events: [
        swap(MAIN, "2026-02-01T00:00:00Z", leg(DEAD, "5", "100", nil), leg(USDC, "3", "3", candle)),
      ],
    });
    expect(r.disposals[0]?.proceedsUsd?.toString()).toBe("3");
    expect(r.disposals[0]?.price.kind).toBe("candle");
  });

  it("does not cost a purchase from a nil-priced leg that carries a USD figure", () => {
    // The bought leg is nil-priced with a USD figure of 50. Its cost must come from the
    // candle-priced sold leg (10), not from the nil leg's 50.
    const r = readLedger({
      wallets,
      events: [
        swap(MAIN, "2026-02-01T00:00:00Z", leg(USDC, "10", "10", candle), leg(BONK, "10", "50", nil)),
      ],
      opening: [opening(MAIN, USDC, "10", "10")],
    });
    expect(r.lotsLeft.find((l) => l.mint === BONK)?.costUsd?.toString()).toBe("10");
  });
});
