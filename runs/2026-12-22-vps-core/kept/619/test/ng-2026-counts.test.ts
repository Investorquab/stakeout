import { describe, expect, it } from "vitest";
import { parseRateCsv } from "../src/fx";
import { readLedger } from "../src/ledger";
import { computeNg2026 } from "../src/packs/ng-2026";
import type { GroupWallet } from "../src/types";
import { BONK, DEAD, leg, MAIN, opening, swap, USDC } from "./build";

// A rate table covering 6 Mar 2026, the only date these sales fall on.
const nfem = parseRateCsv(["date,rate", "2025-12-31,1450", "2026-03-06,1500"].join("\n"), {
  id: "cbn-nfem-usdngn",
  pair: "NGN per USD",
  source: "CBN NFEM",
  retrieved: "2026-12-13",
});

const me: GroupWallet[] = [{ address: MAIN, label: "Main", proof: "signed" }];

describe("Nigeria 2026 cost-status counts", () => {
  it("counts partial-cost and unknown-cost sales separately from known-cost ones", () => {
    const r = readLedger({
      wallets: me,
      events: [
        // Buys 4 BONK for $40 from the opening USDC lot: a known cost lot of 4 BONK.
        swap(MAIN, "2026-03-06T10:00:00Z", leg(USDC, "40", "40"), leg(BONK, "4", "40")),
        // Sells 10 BONK: 4 come from the known lot, 6 have no purchase on record. Partial cost.
        swap(MAIN, "2026-03-06T11:00:00Z", leg(BONK, "10", "200"), leg(USDC, "200", "200")),
        // Spends 10 USDC from the opening lot to buy BONK: known cost.
        swap(MAIN, "2026-03-06T12:00:00Z", leg(USDC, "10", "10"), leg(BONK, "1", "10")),
        // Sells 5 DEAD with no DEAD purchase on record: unknown cost.
        swap(MAIN, "2026-03-06T13:00:00Z", leg(DEAD, "5", "50"), leg(USDC, "50", "50")),
      ],
      opening: [opening(MAIN, USDC, "100", "100")],
    });

    const ng = computeNg2026(r, nfem);

    const partial = ng.rows.filter((x) => x.disposal.costStatus === "partial");
    const unknown = ng.rows.filter((x) => x.disposal.costStatus === "unknown");
    const known = ng.rows.filter((x) => x.disposal.costStatus === "known");
    expect(partial).toHaveLength(1);
    expect(partial[0]?.disposal.mint).toBe(BONK);
    expect(unknown).toHaveLength(1);
    expect(unknown[0]?.disposal.mint).toBe(DEAD);
    expect(known.length).toBeGreaterThan(0);

    expect(ng.counts.sales).toBe(ng.rows.length);
    expect(ng.counts.partialCost).toBe(partial.length);
    expect(ng.counts.partialCost).toBe(1);
    expect(ng.counts.unknownCost).toBe(unknown.length);
    expect(ng.counts.unknownCost).toBe(1);
  });
});
