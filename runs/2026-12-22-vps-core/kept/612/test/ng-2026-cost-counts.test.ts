import { describe, expect, it } from "vitest";
import { parseRateCsv } from "../src/fx";
import { readLedger } from "../src/ledger";
import { computeNg2026 } from "../src/packs/ng-2026";
import type { GroupWallet } from "../src/types";
import { airdrop, BONK, DEAD, leg, MAIN, opening, swap, USDC } from "./build";

const nfem = parseRateCsv(["date,rate", "2026-01-02,1500", "2026-03-01,1500", "2026-03-06,1500"].join("\n"), {
  id: "cbn-nfem-usdngn",
  pair: "NGN per USD",
  source: "CBN NFEM",
  retrieved: "2026-12-13",
});

const me: GroupWallet[] = [{ address: MAIN, label: "Main", proof: "signed" }];

describe("Nigeria 2026 cost-status counts", () => {
  it("counts only unknown-cost sales as unknownCost, and partial ones separately", () => {
    const r = readLedger({
      wallets: me,
      events: [
        // Sale 1: BONK from an opening lot with no cost. Fully unknown.
        swap(MAIN, "2026-03-06T10:00:00Z", leg(BONK, "10", "100"), leg(USDC, "100", "100")),
        // Sale 2: USDC from an opening lot with a known cost. Known.
        swap(MAIN, "2026-03-06T11:00:00Z", leg(USDC, "10", "10"), leg(BONK, "10", "10")),
        // Sale 3: DEAD with 5 units of no-cost opening lot (earliest) and 5 units
        // from an airdrop with a known value. Partial.
        airdrop(MAIN, "2026-03-01T10:00:00Z", leg(DEAD, "5", "50")),
        swap(MAIN, "2026-03-06T12:00:00Z", leg(DEAD, "10", "120"), leg(USDC, "120", "120")),
      ],
      opening: [opening(MAIN, BONK, "10", null), opening(MAIN, USDC, "100", "100"), opening(MAIN, DEAD, "5", null)],
    });

    const ng = computeNg2026(r, nfem);

    expect(ng.rows.map((x) => x.disposal.costStatus)).toEqual(["unknown", "known", "partial"]);
    expect(ng.counts.sales).toBe(3);
    expect(ng.counts.unknownCost).toBe(1);
    expect(ng.counts.partialCost).toBe(1);
  });
});
