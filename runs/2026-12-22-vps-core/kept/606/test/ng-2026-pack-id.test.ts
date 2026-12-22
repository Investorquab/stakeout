import { describe, expect, it } from "vitest";
import { parseRateCsv } from "../src/fx";
import { readLedger } from "../src/ledger";
import { computeNg2026 } from "../src/packs/ng-2026";
import type { GroupWallet } from "../src/types";
import { BONK, leg, MAIN, opening, swap, USDC } from "./build";

const nfem = parseRateCsv(["date,rate", "2026-01-02,1500", "2026-03-06,1500"].join("\n"), {
  id: "cbn-nfem-usdngn",
  pair: "NGN per USD",
  source: "CBN NFEM",
  retrieved: "2026-12-13",
});

const me: GroupWallet[] = [{ address: MAIN, label: "Main", proof: "signed" }];

describe("Nigeria 2026 pack identity", () => {
  it("reports the pack id ng-2026 on every report", () => {
    const r = readLedger({
      wallets: me,
      events: [swap(MAIN, "2026-03-06T10:00:00Z", leg(BONK, "10", "1100"), leg(USDC, "1100", "1100"))],
      opening: [opening(MAIN, BONK, "10", "100")],
    });
    expect(computeNg2026(r, nfem).pack).toBe("ng-2026");
  });

  it("reports the pack id ng-2026 for an empty ledger", () => {
    const r = readLedger({ wallets: me, events: [] });
    expect(computeNg2026(r, nfem).pack).toBe("ng-2026");
  });
});
