import { describe, expect, it } from "vitest";
import { parseRateCsv } from "../src/fx";
import { readLedger } from "../src/ledger";
import { computeNg2026 } from "../src/packs/ng-2026";
import type { GroupWallet } from "../src/types";
import { BONK, DEAD, leg, MAIN, opening, swap, USDC } from "./build";

const nfem = parseRateCsv(["date,rate", "2025-12-31,1450", "2026-03-06,1500"].join("\n"), {
  id: "cbn-nfem-usdngn",
  pair: "NGN per USD",
  source: "CBN NFEM",
  retrieved: "2026-12-13",
});

const me: GroupWallet[] = [{ address: MAIN, label: "Main", proof: "signed" }];

describe("Nigeria 2026 cost status counts", () => {
  it("counts only partial-cost disposals as partialCost", () => {
    // BONK: 5 with known cost, 5 with unknown cost. Selling 10 is partial.
    // DEAD: 10 with unknown cost. Selling 10 is unknown.
    // USDC: 100 with known cost. Selling 10 is known.
    const r = readLedger({
      wallets: me,
      events: [
        swap(MAIN, "2026-03-06T10:00:00Z", leg(BONK, "10", "20"), leg(USDC, "20", "20")),
        swap(MAIN, "2026-03-06T11:00:00Z", leg(DEAD, "10", "5"), leg(USDC, "5", "5")),
        swap(MAIN, "2026-03-06T12:00:00Z", leg(USDC, "10", "10"), leg(BONK, "10", "10")),
      ],
      opening: [
        opening(MAIN, BONK, "5", "10"),
        opening(MAIN, BONK, "5", null),
        opening(MAIN, DEAD, "10", null),
        opening(MAIN, USDC, "100", "100"),
      ],
    });
    const statuses = r.disposals.map((d) => d.costStatus);
    expect(statuses).toEqual(["partial", "unknown", "known"]);

    const ng = computeNg2026(r, nfem);
    expect(ng.counts).toEqual({ sales: 3, unknownCost: 1, partialCost: 1, unpriced: 0 });
  });
});
