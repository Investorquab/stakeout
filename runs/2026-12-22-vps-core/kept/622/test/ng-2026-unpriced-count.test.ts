import { describe, expect, it } from "vitest";
import { parseRateCsv } from "../src/fx";
import { readLedger } from "../src/ledger";
import { computeNg2026 } from "../src/packs/ng-2026";
import type { GroupWallet } from "../src/types";
import { BONK, DEAD, leg, MAIN, opening, swap, USDC } from "./build";

const nfem = parseRateCsv(
  ["date,rate", "2025-12-31,1450", "2026-01-02,1500", "2026-03-06,1500"].join("\n"),
  { id: "cbn-nfem-usdngn", pair: "NGN per USD", source: "CBN NFEM", retrieved: "2026-12-13" },
);

const me: GroupWallet[] = [{ address: MAIN, label: "Main", proof: "signed" }];

describe("Nigeria 2026 unpriced count", () => {
  it("counts only unpriced disposals, not all sales", () => {
    // One priced sale (BONK bought for $100, sold for $150) and one unpriced sale (DEAD, no USD value).
    const r = readLedger({
      wallets: me,
      events: [
        swap(MAIN, "2026-03-06T10:00:00Z", leg(BONK, "10", "150"), leg(USDC, "150", "150")),
        swap(MAIN, "2026-03-06T11:00:00Z", leg(DEAD, "5", null), leg(BONK, "1", null)),
      ],
      opening: [opening(MAIN, BONK, "10", "100")],
    });
    const ng = computeNg2026(r, nfem);

    const unpricedRows = ng.rows.filter((x) => x.gainNgn === null).length;
    expect(ng.rows).toHaveLength(2);
    expect(unpricedRows).toBe(1);
    expect(ng.counts.sales).toBe(2);
    expect(ng.counts.unpriced).toBe(unpricedRows);
    expect(ng.counts.unpriced).not.toBe(ng.counts.sales);
  });
});
