import { describe, expect, it } from "vitest";
import { parseRateCsv } from "../src/fx";
import { readLedger } from "../src/ledger";
import { computeNg2026 } from "../src/packs/ng-2026";
import type { GroupWallet } from "../src/types";
import { BONK, DEAD, leg, MAIN, opening, swap, USDC } from "./build";

const PEPE = "Pepe1111111111111111111111111111111111111pump";

const nfem = parseRateCsv(["date,rate", "2026-03-06,1500"].join("\n"), {
  id: "cbn-nfem-usdngn",
  pair: "NGN per USD",
  source: "CBN NFEM",
  retrieved: "2026-12-13",
});

const me: GroupWallet[] = [{ address: MAIN, label: "Main", proof: "signed" }];

describe("Nigeria 2026 cost-status counts", () => {
  it("counts only unknown-cost sales as unknown and only partial-cost sales as partial", () => {
    const r = readLedger({
      wallets: me,
      events: [
        // DEAD has no purchase on record: the whole sale has unknown cost.
        swap(MAIN, "2026-03-06T10:00:00Z", leg(DEAD, "10", "100"), leg(USDC, "100", "100")),
        // BONK bought for $100 and sold for $150: known cost.
        swap(MAIN, "2026-03-06T10:30:00Z", leg(USDC, "100", "100"), leg(BONK, "10", "100")),
        swap(MAIN, "2026-03-06T11:00:00Z", leg(BONK, "10", "150"), leg(USDC, "150", "150")),
        // PEPE: 4 bought for $40, then 10 sold: 6 with no cost on record, so partial.
        swap(MAIN, "2026-03-06T12:00:00Z", leg(USDC, "40", "40"), leg(PEPE, "4", "40")),
        swap(MAIN, "2026-03-06T13:00:00Z", leg(PEPE, "10", "200"), leg(USDC, "200", "200")),
      ],
      opening: [opening(MAIN, USDC, "140", "140")],
    });

    const ng = computeNg2026(r, nfem);

    expect(ng.rows.find((x) => x.disposal.mint === DEAD)?.disposal.costStatus).toBe("unknown");
    expect(ng.rows.find((x) => x.disposal.mint === BONK)?.disposal.costStatus).toBe("known");
    expect(ng.rows.find((x) => x.disposal.mint === PEPE)?.disposal.costStatus).toBe("partial");

    expect(ng.counts.sales).toBe(ng.rows.length);
    expect(ng.counts.unknownCost).toBe(1);
    expect(ng.counts.partialCost).toBe(1);
    expect(ng.counts.unknownCost).toBeLessThan(ng.counts.sales);
  });
});
