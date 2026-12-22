import { describe, expect, it } from "vitest";
import { parseRateCsv } from "../src/fx";
import { readLedger } from "../src/ledger";
import { computeNg2026 } from "../src/packs/ng-2026";
import type { GroupWallet } from "../src/types";
import { BONK, DEAD, leg, MAIN, opening, swap, USDC } from "./build";

const nfem = parseRateCsv(["date,rate", "2026-01-02,1500", "2026-03-06,1500"].join("\n"), {
  id: "cbn-nfem-usdngn",
  pair: "NGN per USD",
  source: "CBN NFEM",
  retrieved: "2026-12-13",
});

const me: GroupWallet[] = [{ address: MAIN, label: "Main", proof: "signed" }];

describe("Nigeria 2026 cost status counts", () => {
  it("counts an in-year sale with unknown cost and a partial-cost sale separately", () => {
    const r = readLedger({
      wallets: me,
      events: [
        // Buys 4 BONK for $40 (known cost).
        swap(MAIN, "2026-03-06T10:00:00Z", leg(USDC, "40", "40"), leg(BONK, "4", "40")),
        // Sells 10 BONK: 4 from the lot above, 6 with no purchase on record: partial.
        swap(MAIN, "2026-03-06T11:00:00Z", leg(BONK, "10", "200"), leg(USDC, "200", "200")),
        // Sells 5 DEAD with no lot at all: unknown cost.
        swap(MAIN, "2026-03-06T12:00:00Z", leg(DEAD, "5", "50"), leg(USDC, "50", "50")),
      ],
      opening: [opening(MAIN, USDC, "40", "40")],
    });

    const bonk = r.disposals.find((d) => d.mint === BONK);
    const dead = r.disposals.find((d) => d.mint === DEAD);
    expect(bonk?.costStatus).toBe("partial");
    expect(dead?.costStatus).toBe("unknown");

    const ng = computeNg2026(r, nfem);
    expect(ng.counts.sales).toBe(3);
    expect(ng.counts.unknownCost).toBe(1);
    expect(ng.counts.partialCost).toBe(1);
    expect(ng.counts.unpriced).toBe(0);
  });
});
