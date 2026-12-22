import { describe, expect, it } from "vitest";
import { parseRateCsv } from "../src/fx";
import { readLedger } from "../src/ledger";
import { computeNg2026 } from "../src/packs/ng-2026";
import type { GroupWallet } from "../src/types";
import { BONK, leg, MAIN, opening, swap, USDC } from "./build";

const nfem = parseRateCsv(
  ["date,rate", "2025-12-31,1450", "2026-01-02,1500", "2026-02-01,1500", "2026-03-01,1500"].join("\n"),
  { id: "cbn-nfem-usdngn", pair: "NGN per USD", source: "CBN NFEM", retrieved: "2026-12-13" },
);

const me: GroupWallet[] = [{ address: MAIN, label: "Main", proof: "signed" }];

describe("Nigeria 2026 pack, partial-cost counts", () => {
  it("counts only the sales at partial cost, and fewer than all sales", () => {
    // USDC sale of 40 has a known cost (the opening lot covers it).
    // BONK sale of 10 has only 4 BONK on record at cost, so 6 is at unknown cost: partial.
    const r = readLedger({
      wallets: me,
      events: [
        swap(MAIN, "2026-02-01T10:00:00Z", leg(USDC, "40", "40"), leg(BONK, "4", "40")),
        swap(MAIN, "2026-03-01T10:00:00Z", leg(BONK, "10", "200"), leg(USDC, "200", "200")),
      ],
      opening: [opening(MAIN, USDC, "40", "40")],
    });
    expect(r.disposals.map((d) => d.costStatus).sort()).toEqual(["known", "partial"]);

    const ng = computeNg2026(r, nfem);
    const partialSales = r.disposals.filter((d) => d.costStatus === "partial").length;

    expect(ng.counts.sales).toBe(2);
    expect(ng.counts.partialCost).toBe(partialSales);
    expect(ng.counts.partialCost).toBe(1);
    expect(ng.counts.partialCost).toBeLessThan(ng.counts.sales);
    expect(ng.counts.unknownCost).toBe(0);
  });
});
