import { describe, expect, it } from "vitest";
import { parseRateCsv } from "../src/fx";
import { readLedger } from "../src/ledger";
import { computeNg2026 } from "../src/packs/ng-2026";
import type { GroupWallet } from "../src/types";
import { airdrop, BONK, DEAD, leg, MAIN, opening, swap, USDC } from "./build";

// Covers the last day of the tax year. Lagos is UTC+1, so 10:00Z stays on the same calendar day.
const nfem = parseRateCsv(
  ["date,rate", "2026-12-30,1400", "2026-12-31,1400", "2027-01-01,1400"].join("\n"),
  { id: "cbn-nfem-usdngn", pair: "NGN per USD", source: "CBN NFEM", retrieved: "2027-01-02" },
);

const me: GroupWallet[] = [{ address: MAIN, label: "Main", proof: "signed" }];

describe("Nigeria 2026 pack, tax year end boundary", () => {
  it("includes a disposal dated exactly on the last day of the tax year", () => {
    // Bought BONK for $100; sold for $150 on 31 Dec 2026 at N1,400. Gain $50 = N70,000.
    const r = readLedger({
      wallets: me,
      events: [swap(MAIN, "2026-12-31T10:00:00Z", leg(BONK, "1000", "150"), leg(USDC, "150", "150"))],
      opening: [opening(MAIN, BONK, "1000", "100")],
    });
    const ng = computeNg2026(r, nfem);
    expect(ng.rows).toHaveLength(1);
    expect(ng.rows[0]?.date).toBe("2026-12-31");
    expect(ng.rows[0]?.gainNgn?.toString()).toBe("70000");
    expect(ng.totals.gainsNgn.toString()).toBe("70000");
    expect(ng.totals.netNgn.toString()).toBe("70000");
  });

  it("includes income dated exactly on the last day of the tax year", () => {
    // Airdrop of DEAD worth $20 on 31 Dec 2026 at N1,400 = N28,000.
    const r = readLedger({
      wallets: me,
      events: [airdrop(MAIN, "2026-12-31T10:00:00Z", leg(DEAD, "100", "20"))],
    });
    const ng = computeNg2026(r, nfem);
    expect(ng.income).toHaveLength(1);
    expect(ng.income[0]?.date).toBe("2026-12-31");
    expect(ng.totals.cryptoIncomeNgn.toString()).toBe("28000");
  });

  it("excludes a disposal dated one day after the end of the tax year", () => {
    const r = readLedger({
      wallets: me,
      events: [swap(MAIN, "2027-01-01T10:00:00Z", leg(BONK, "1000", "150"), leg(USDC, "150", "150"))],
      opening: [opening(MAIN, BONK, "1000", "100")],
    });
    const ng = computeNg2026(r, nfem);
    expect(ng.rows).toHaveLength(0);
    expect(ng.totals.gainsNgn.toString()).toBe("0");
  });

  it("excludes income dated one day after the end of the tax year", () => {
    const r = readLedger({
      wallets: me,
      events: [airdrop(MAIN, "2027-01-01T10:00:00Z", leg(DEAD, "100", "20"))],
    });
    const ng = computeNg2026(r, nfem);
    expect(ng.income).toHaveLength(0);
    expect(ng.totals.cryptoIncomeNgn.toString()).toBe("0");
  });
});
