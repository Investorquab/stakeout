import { describe, expect, it } from "vitest";
import { parseRateCsv } from "../src/fx";
import { readLedger } from "../src/ledger";
import { computeNg2026 } from "../src/packs/ng-2026";
import type { GroupWallet } from "../src/types";
import { BONK, DEAD, leg, MAIN, opening, swap, USDC } from "./build";

const nfem = parseRateCsv(["date,rate", "2026-03-06,1500"].join("\n"), {
  id: "cbn-nfem-usdngn",
  pair: "NGN per USD",
  source: "CBN NFEM",
  retrieved: "2026-12-13",
});

const me: GroupWallet[] = [{ address: MAIN, label: "Main", proof: "signed" }];

describe("Nigeria 2026 cost status counts", () => {
  it("counts only unknown-cost sales as unknownCost, not every sale", () => {
    // Three disposals on 6 Mar 2026:
    //  - 09:00 sell 10 BONK with only 5 BONK on record: partial cost.
    //  - 10:00 sell 5 DEAD with no record at all: unknown cost.
    //  - 11:00 sell 10 USDC from a lot with a known cost: known cost.
    const r = readLedger({
      wallets: me,
      events: [
        swap(MAIN, "2026-03-06T09:00:00Z", leg(BONK, "10", "20"), leg(USDC, "20", "20")),
        swap(MAIN, "2026-03-06T10:00:00Z", leg(DEAD, "5", "10"), leg(USDC, "10", "10")),
        swap(MAIN, "2026-03-06T11:00:00Z", leg(USDC, "10", "10"), leg(BONK, "10", "10")),
      ],
      opening: [opening(MAIN, BONK, "5", "50"), opening(MAIN, USDC, "100", "100")],
    });
    const ng = computeNg2026(r, nfem);

    const statuses = ng.rows.map((x) => x.disposal.costStatus);
    expect(statuses).toContain("unknown");
    expect(statuses.some((s) => s === "known" || s === "partial")).toBe(true);

    const expectedUnknown = ng.rows.filter((x) => x.disposal.costStatus === "unknown").length;
    expect(expectedUnknown).toBe(1);
    expect(ng.counts.unknownCost).toBe(expectedUnknown);
    expect(ng.counts.unknownCost).not.toBe(ng.counts.sales);
    expect(ng.counts.sales).toBe(3);
    expect(ng.counts.partialCost).toBe(1);
  });
});
