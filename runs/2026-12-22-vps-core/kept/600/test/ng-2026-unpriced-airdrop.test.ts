import { describe, expect, it } from "vitest";
import { parseRateCsv } from "../src/fx";
import { readLedger } from "../src/ledger";
import { D } from "../src/money";
import { computeNg2026 } from "../src/packs/ng-2026";
import type { GroupWallet } from "../src/types";
import { airdrop, BONK, DEAD, leg, MAIN } from "./build";

const nfem = parseRateCsv(["date,rate", "2026-03-06,1500"].join("\n"), {
  id: "cbn-nfem-usdngn",
  pair: "NGN per USD",
  source: "CBN NFEM",
  retrieved: "2026-12-13",
});

const me: GroupWallet[] = [{ address: MAIN, label: "Main", proof: "signed" }];

describe("Nigeria 2026 unpriced airdrops", () => {
  it("leaves an unpriced airdrop out of crypto income and tax", () => {
    // Priced airdrop: $20 at N1,500 = N30,000. Unpriced airdrop has no dollar value.
    // Other income N2,000,000: total N2,030,000, tax 1,230,000 x 15% = 184,500 on the total.
    const r = readLedger({
      wallets: me,
      events: [
        airdrop(MAIN, "2026-03-06T10:00:00Z", leg(BONK, "100", "20")),
        airdrop(MAIN, "2026-03-06T11:00:00Z", leg(DEAD, "100", null)),
      ],
    });
    const ng = computeNg2026(r, nfem, { otherIncomeNgn: D(2_000_000) });

    const priced = ng.income.find((i) => i.income.mint === BONK);
    const unpriced = ng.income.find((i) => i.income.mint === DEAD);
    expect(priced?.valueNgn?.toString()).toBe("30000");
    expect(unpriced?.valueNgn).toBeNull();

    expect(ng.totals.cryptoIncomeNgn.toString()).toBe("30000");
    expect(ng.totals.totalIncomeNgn.toString()).toBe("2030000");
    expect(ng.totals.taxOnTotalNgn.toString()).toBe("184500");
    expect(ng.totals.cryptoTaxNgn.toString()).toBe("4500");
  });
});
