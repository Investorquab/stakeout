import { describe, expect, it } from "vitest";
import { parseRateCsv } from "../src/fx";
import { readLedger } from "../src/ledger";
import { D } from "../src/money";
import { computeNg2026 } from "../src/packs/ng-2026";
import type { GroupWallet } from "../src/types";
import { airdrop, BONK, DEAD, leg, MAIN } from "./build";

const nfem = parseRateCsv(
  ["date,rate", "2025-12-31,1450", "2026-01-02,1500", "2026-03-06,1500"].join("\n"),
  { id: "cbn-nfem-usdngn", pair: "NGN per USD", source: "CBN NFEM", retrieved: "2026-12-13" },
);

const me: GroupWallet[] = [{ address: MAIN, label: "Main", proof: "signed" }];

describe("Nigeria 2026 pack, unpriced airdrops", () => {
  it("skips an airdrop with no dollar value from crypto income and tax, without throwing", () => {
    // Priced airdrop: $20 at N1,500 = N30,000. Unpriced airdrop: no valueUsd, so no naira value.
    const r = readLedger({
      wallets: me,
      events: [
        airdrop(MAIN, "2026-03-06T10:00:00Z", leg(BONK, "100", "20")),
        airdrop(MAIN, "2026-03-06T10:00:00Z", leg(DEAD, "100", null)),
      ],
    });

    // A throw here (the mutant passes null into the sum) fails the test.
    const ng = computeNg2026(r, nfem, { otherIncomeNgn: D(2_000_000) });

    // Both airdrops are listed, but only the priced one has a naira value.
    expect(ng.income).toHaveLength(2);
    expect(ng.income.find((i) => i.income.mint === DEAD)?.valueNgn).toBeNull();

    // Crypto income is the priced airdrop alone: N30,000.
    expect(ng.totals.cryptoIncomeNgn.toString()).toBe("30000");
    // Total = other N2,000,000 + crypto N30,000 = N2,030,000.
    expect(ng.totals.totalIncomeNgn.toString()).toBe("2030000");
    // Tax on total: 1,230,000 x 15% = 184,500. Tax on other alone: 1,200,000 x 15% = 180,000.
    expect(ng.totals.taxOnTotalNgn.toString()).toBe("184500");
    expect(ng.totals.taxOnOtherIncomeNgn.toString()).toBe("180000");
    expect(ng.totals.cryptoTaxNgn.toString()).toBe("4500");
  });
});
