import { describe, expect, it } from "vitest";
import { parseRateCsv } from "../src/fx";
import { readLedger } from "../src/ledger";
import { computeNg2026 } from "../src/packs/ng-2026";
import type { GroupWallet } from "../src/types";
import { airdrop, BONK, DEAD, leg, MAIN } from "./build";

// Same CBN-shaped table as ng-2026.test.ts; it covers both 31 Dec 2025 and 6 Mar 2026.
const nfem = parseRateCsv(
  ["date,rate", "2025-12-31,1450", "2026-01-02,1500", "2026-03-06,1500"].join("\n"),
  { id: "cbn-nfem-usdngn", pair: "NGN per USD", source: "CBN NFEM", retrieved: "2026-12-13" },
);

const me: GroupWallet[] = [{ address: MAIN, label: "Main", proof: "signed" }];

describe("Nigeria 2026 pack, airdrops outside the tax year", () => {
  it("leaves an airdrop received in 2025 out of the 2026 income", () => {
    // 2025 airdrop: 100 DEAD worth $50 on 31 Dec 2025 (N1,450). Must be skipped.
    // 2026 airdrop: 100 BONK worth $20 on 6 Mar 2026 (N1,500) = N30,000. Must be kept.
    const r = readLedger({
      wallets: me,
      events: [
        airdrop(MAIN, "2025-12-31T10:00:00Z", leg(DEAD, "100", "50")),
        airdrop(MAIN, "2026-03-06T10:00:00Z", leg(BONK, "100", "20")),
      ],
    });
    const ng = computeNg2026(r, nfem);

    expect(ng.income).toHaveLength(1);
    expect(ng.income[0]?.income.mint).toBe(BONK);
    expect(ng.income[0]?.date).toBe("2026-03-06");
    expect(ng.totals.cryptoIncomeNgn.toString()).toBe("30000");
    expect(ng.totals.totalIncomeNgn.toString()).toBe("30000");
  });
});
