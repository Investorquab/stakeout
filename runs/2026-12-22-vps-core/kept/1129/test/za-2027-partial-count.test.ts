import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import { computeZa2027 } from "../src/packs/za-2027";
import { BONK, leg, MAIN, opening, swap, USDC } from "./build";

const wallets = [{ address: MAIN, label: "Main", proof: "signed" as const }];

describe("South Africa 2027: sales with partly known cost", () => {
  it("counts a partial-cost sale apart from a known-cost one", () => {
    const r = readLedger({
      wallets,
      events: [
        // Known cost: 40 USDC held at $40 is spent for 4 BONK, so the USDC sale has a known cost.
        swap(MAIN, "2026-04-01T10:00:00Z", leg(USDC, "40", "40"), leg(BONK, "4", "40")),
        // Partial cost: 10 BONK sold, only 4 of them bought, so 6 have unknown cost.
        swap(MAIN, "2026-05-01T10:00:00Z", leg(BONK, "10", "200"), leg(USDC, "200", "200")),
      ],
      opening: [opening(MAIN, USDC, "40", "40")],
    });
    expect(r.disposals.find((d) => d.mint === BONK)?.costStatus).toBe("partial");
    expect(r.disposals.find((d) => d.mint === USDC)?.costStatus).toBe("known");

    const report = computeZa2027(r);
    expect(report.counts.sales).toBe(2);
    expect(report.counts.partialCost).toBe(1);
    expect(report.counts.unknownCost).toBe(0);
  });
});
