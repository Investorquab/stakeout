import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import { computeZa2027 } from "../src/packs/za-2027";
import { leg, MAIN, opening, swap, USDC } from "./build";

const KNOWN = "KnownMint11111111111111111111111111111111111";
const UNKNOWN = "UnknownMint1111111111111111111111111111111111";
const PARTIAL = "PartialMint1111111111111111111111111111111111";
const wallets = [{ address: MAIN, label: "Main", proof: "signed" as const }];

/**
 * Three sales in the 2027 tax year, one per cost status:
 * - KNOWN: bought 1,000 for $1,000, sold all of them (known cost).
 * - UNKNOWN: sold 500 with no purchase or opening lot (unknown cost).
 * - PARTIAL: bought 100 for $100, sold 300 (partial cost, 200 unknown).
 */
function fixture() {
  return readLedger({
    wallets,
    opening: [opening(MAIN, USDC, "1100", "1100")],
    events: [
      swap(MAIN, "2026-04-01T10:00:00Z", leg(USDC, "1000", "1000"), leg(KNOWN, "1000", "1000")),
      swap(MAIN, "2026-05-01T10:00:00Z", leg(KNOWN, "1000", "1200"), leg(USDC, "1200", "1200")),
      swap(MAIN, "2026-05-02T10:00:00Z", leg(UNKNOWN, "500", "600"), leg(USDC, "600", "600")),
      swap(MAIN, "2026-04-03T10:00:00Z", leg(USDC, "100", "100"), leg(PARTIAL, "100", "100")),
      swap(MAIN, "2026-05-03T10:00:00Z", leg(PARTIAL, "300", "360"), leg(USDC, "360", "360")),
    ],
  });
}

describe("South Africa 2027: sales counted by cost status", () => {
  it("counts one unknown-cost sale and one partial-cost sale, not the known one", () => {
    const ledger = fixture();
    expect(ledger.disposals.find((d) => d.mint === KNOWN)?.costStatus).toBe("known");
    expect(ledger.disposals.find((d) => d.mint === UNKNOWN)?.costStatus).toBe("unknown");
    expect(ledger.disposals.find((d) => d.mint === PARTIAL)?.costStatus).toBe("partial");

    const r = computeZa2027(ledger);
    expect(r.counts.unknownCost).toBe(1);
    expect(r.counts.partialCost).toBe(1);
  });
});
