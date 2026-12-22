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

describe("Nigeria 2026 nil rule on disposals", () => {
  it("adds the nil rule only to a disposal whose price is nil", () => {
    const nil = { kind: "nil" as const, evidence: "no pool with trades" };
    const r = readLedger({
      wallets: me,
      events: [
        // Sell DEAD, valued at nil, for an unpriced USDC leg.
        swap(MAIN, "2026-03-06T10:00:00Z", leg(DEAD, "10", "0", nil), leg(USDC, "10", null)),
        // Sell BONK at a dollar market price.
        swap(MAIN, "2026-03-06T11:00:00Z", leg(BONK, "10", "150"), leg(USDC, "150", "150")),
      ],
      opening: [opening(MAIN, DEAD, "10", "100"), opening(MAIN, BONK, "10", "100")],
    });
    const ng = computeNg2026(r, nfem);

    const nilRow = ng.rows.find((x) => x.disposal.mint === DEAD);
    const pricedRow = ng.rows.find((x) => x.disposal.mint === BONK);
    expect(nilRow?.disposal.price.kind).toBe("nil");
    expect(pricedRow?.disposal.price.kind).toBe("trade");
    expect(nilRow?.rules).toContain("nil");
    expect(pricedRow?.rules).not.toContain("nil");
  });
});
