import { describe, expect, it } from "vitest";
import { parseRateCsv } from "../src/fx";
import { readLedger } from "../src/ledger";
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

describe("Nigeria 2026 income rules", () => {
  it("tags a priced airdrop with only the airdrop rule", () => {
    const r = readLedger({
      wallets: me,
      events: [airdrop(MAIN, "2026-03-06T10:00:00Z", leg(BONK, "100", "20"))],
    });
    const ng = computeNg2026(r, nfem);
    const row = ng.income.find((i) => i.income.mint === BONK);
    expect(row).toBeDefined();
    expect(row?.income.price.kind).not.toBe("nil");
    expect(row?.rules).toEqual(["airdrop"]);
  });

  it("tags a nil airdrop with airdrop and nil rules", () => {
    const nil = { kind: "nil" as const, evidence: "no pool with trades" };
    const r = readLedger({
      wallets: me,
      events: [airdrop(MAIN, "2026-03-06T10:00:00Z", leg(DEAD, "100", "0", nil))],
    });
    const ng = computeNg2026(r, nfem);
    const row = ng.income.find((i) => i.income.mint === DEAD);
    expect(row?.rules).toEqual(["airdrop", "nil"]);
  });
});
