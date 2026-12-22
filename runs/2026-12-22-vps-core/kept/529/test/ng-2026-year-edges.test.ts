import { describe, expect, it } from "vitest";
import { parseRateCsv } from "../src/fx";
import { readLedger } from "../src/ledger";
import { computeNg2026 } from "../src/packs/ng-2026";
import type { GroupWallet } from "../src/types";
import { airdrop, BONK, leg, MAIN, opening, swap, USDC } from "./build";

// A rate table that covers the last day of 2026 and the days just after it, so that rows
// outside the tax year are priced rather than failing on a rate gap.
const nfem = parseRateCsv(
  ["date,rate", "2026-12-30,1400", "2026-12-31,1400", "2027-01-01,1410", "2027-01-02,1420"].join("\n"),
  { id: "cbn-nfem-usdngn", pair: "NGN per USD", source: "CBN NFEM", retrieved: "2027-01-03" },
);

const me: GroupWallet[] = [{ address: MAIN, label: "Main", proof: "signed" }];

describe("Nigeria 2026 pack, tax year edges", () => {
  it("includes a disposal on the last day of 2026 and excludes one the day after", () => {
    const r = readLedger({
      wallets: me,
      events: [
        // 31 Dec 2026 10:00 UTC is 31 Dec in Lagos: the last day of the tax year, included.
        swap(MAIN, "2026-12-31T10:00:00Z", leg(USDC, "10", "10"), leg(BONK, "10", "10")),
        // 2 Jan 2027 10:00 UTC is 2 Jan in Lagos: after the tax year, excluded.
        swap(MAIN, "2027-01-02T10:00:00Z", leg(USDC, "10", "10"), leg(BONK, "10", "10")),
      ],
      opening: [opening(MAIN, USDC, "30", "30")],
    });
    const ng = computeNg2026(r, nfem);
    expect(ng.rows).toHaveLength(1);
    expect(ng.rows[0]?.date).toBe("2026-12-31");
    expect(ng.counts.sales).toBe(1);
  });

  it("excludes an airdrop dated after the tax year from income and tax", () => {
    const r = readLedger({
      wallets: me,
      events: [
        // 30 Dec 2026 10:00 UTC: inside the tax year.
        airdrop(MAIN, "2026-12-30T10:00:00Z", leg(BONK, "100", "20")),
        // 1 Jan 2027 10:00 UTC: after the tax year, excluded.
        airdrop(MAIN, "2027-01-01T10:00:00Z", leg(BONK, "100", "50")),
      ],
    });
    const ng = computeNg2026(r, nfem);
    expect(ng.income).toHaveLength(1);
    expect(ng.income[0]?.date).toBe("2026-12-30");
    // Only the 2026 airdrop counts: $20 at N1,400 = N28,000.
    expect(ng.totals.cryptoIncomeNgn.toString()).toBe("28000");
  });
});
