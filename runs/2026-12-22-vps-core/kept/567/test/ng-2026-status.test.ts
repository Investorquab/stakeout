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

describe("Nigeria 2026 pack row status", () => {
  it("marks a priced disposal as counted and an unpriced one as unpriced", () => {
    const r = readLedger({
      wallets: me,
      events: [
        // Priced: sells BONK for $150 against a $100 cost, so the gain is priced.
        swap(MAIN, "2026-03-06T10:00:00Z", leg(BONK, "10", "150"), leg(USDC, "150", "150")),
        // Unpriced: sells DEAD with no dollar value, so the gain is null.
        swap(MAIN, "2026-03-06T11:00:00Z", leg(DEAD, "5", null), leg(USDC, "1", null)),
      ],
      opening: [opening(MAIN, BONK, "10", "100"), opening(MAIN, DEAD, "5", "50")],
    });
    const ng = computeNg2026(r, nfem);

    const priced = ng.rows.find((x) => x.disposal.mint === BONK);
    const unpriced = ng.rows.find((x) => x.disposal.mint === DEAD);

    expect(priced?.disposal.gainUsd).not.toBeNull();
    expect(priced?.status).toBe("counted");
    expect(unpriced?.disposal.gainUsd).toBeNull();
    expect(unpriced?.status).toBe("unpriced");
  });
});
