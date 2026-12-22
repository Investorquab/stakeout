import { describe, expect, it } from "vitest";
import { parseRateCsv } from "../src/fx";
import { readLedger } from "../src/ledger";
import { computeNg2026, ng2026 } from "../src/packs/ng-2026";
import type { GroupWallet } from "../src/types";
import { MAIN, opening, USDC } from "./build";

const nfem = parseRateCsv(["date,rate", "2025-12-31,1450", "2026-01-02,1500", "2026-12-31,1400"].join("\n"), {
  id: "cbn-nfem-usdngn",
  pair: "NGN per USD",
  source: "CBN NFEM",
  retrieved: "2026-12-31",
});

const me: GroupWallet[] = [{ address: MAIN, label: "Main", proof: "signed" }];

describe("Nigeria 2026 pack identity", () => {
  it("has the id 'ng-2026'", () => {
    expect(ng2026.id).toBe("ng-2026");
  });

  it("stamps 'ng-2026' on the computed report", () => {
    const r = readLedger({ wallets: me, events: [], opening: [opening(MAIN, USDC, "10", "10")] });
    const ng = computeNg2026(r, nfem);
    expect(ng.pack).toBe("ng-2026");
    expect(ng.pack).toBe(ng2026.id);
  });
});
