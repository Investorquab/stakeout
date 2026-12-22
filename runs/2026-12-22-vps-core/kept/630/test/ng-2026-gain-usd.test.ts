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

describe("Nigeria 2026 pack, USD gain total", () => {
  it("sums only the priced disposals' USD gains, including a loss", () => {
    // BONK: cost $100, sold for $60 -> gain -$40 (priced, negative).
    // USDC: cost $10, sold for $150 -> gain +$140 (priced, positive).
    // DEAD: sold with no USD value -> gain unknown (unpriced), excluded.
    // Expected totals.gainUsd = -40 + 140 = 100.
    const r = readLedger({
      wallets: me,
      events: [
        swap(MAIN, "2026-03-06T10:00:00Z", leg(BONK, "10", "60"), leg(USDC, "60", "60")),
        swap(MAIN, "2026-03-06T11:00:00Z", leg(USDC, "10", "150"), leg(BONK, "150", "150")),
        swap(MAIN, "2026-03-06T12:00:00Z", leg(DEAD, "5", null), leg(BONK, "1", null)),
      ],
      opening: [opening(MAIN, BONK, "10", "100"), opening(MAIN, USDC, "10", "10")],
    });
    const ng = computeNg2026(r, nfem);
    expect(ng.rows.filter((x) => x.disposal.gainUsd === null)).toHaveLength(1);
    expect(ng.totals.gainUsd.toString()).toBe("100");
  });
});
