import { describe, expect, it } from "vitest";
import { parseRateCsv } from "../src/fx";
import { readLedger } from "../src/ledger";
import { computeNg2026 } from "../src/packs/ng-2026";
import type { GroupWallet } from "../src/types";
import { BONK, DEAD, leg, MAIN, opening, swap, USDC } from "./build";

const OTHER = "Other1111111111111111111111111111111111111111";

const nfem = parseRateCsv(["date,rate", "2025-12-31,1450", "2026-03-06,1500"].join("\n"), {
  id: "cbn-nfem-usdngn",
  pair: "NGN per USD",
  source: "CBN NFEM",
  retrieved: "2026-12-13",
});

const me: GroupWallet[] = [{ address: MAIN, label: "Main", proof: "signed" }];

describe("Nigeria 2026 pack, dollar gain total", () => {
  it("sums priced dollar gains, netting losses, and ignores unpriced disposals", () => {
    // BONK: cost $100, sold for $200 -> gain +$100.
    // DEAD: cost $100, sold for $60 -> loss -$40.
    // OTHER: no lot and no price -> unpriced, gainUsd null.
    const r = readLedger({
      wallets: me,
      events: [
        swap(MAIN, "2026-03-06T10:00:00Z", leg(BONK, "10", "200"), leg(USDC, "200", "200")),
        swap(MAIN, "2026-03-06T11:00:00Z", leg(DEAD, "10", "60"), leg(USDC, "60", "60")),
        swap(MAIN, "2026-03-06T12:00:00Z", leg(OTHER, "5", null), leg(USDC, "1", null)),
      ],
      opening: [
        opening(MAIN, BONK, "10", "100"),
        opening(MAIN, DEAD, "10", "100"),
      ],
    });
    const ng = computeNg2026(r, nfem);
    expect(ng.counts.unpriced).toBe(1);
    expect(ng.totals.gainUsd.toString()).toBe("60");
  });
});
