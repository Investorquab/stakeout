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

describe("Nigeria 2026 pack, cost status counts", () => {
  it("counts one unknown-cost disposal and leaves the known-cost sale out of it", () => {
    // BONK has an opening lot with no cost, so its sale has unknown cost.
    // DEAD has an opening lot costing $100, so its sale has known cost.
    const r = readLedger({
      wallets: me,
      events: [
        swap(MAIN, "2026-03-06T10:00:00Z", leg(BONK, "10", "150"), leg(USDC, "150", "150")),
        swap(MAIN, "2026-03-06T11:00:00Z", leg(DEAD, "10", "150"), leg(USDC, "150", "150")),
      ],
      opening: [opening(MAIN, BONK, "10", null), opening(MAIN, DEAD, "10", "100")],
    });

    const bonk = r.disposals.find((d) => d.mint === BONK);
    const dead = r.disposals.find((d) => d.mint === DEAD);
    expect(bonk?.costStatus).toBe("unknown");
    expect(dead?.costStatus).toBe("known");

    const ng = computeNg2026(r, nfem);
    expect(ng.counts.sales).toBe(2);
    expect(ng.counts.unknownCost).toBe(1);
    expect(ng.counts.partialCost).toBe(0);
  });
});
