import { describe, expect, it } from "vitest";
import { D } from "../src/money";
import { computeUk2026 } from "../src/packs/uk-2026";
import { hmrcUsdMonthly } from "../src/rates/hmrc-monthly";
import type { GroupWallet } from "../src/types";
import { BONK, DEAD, leg, MAIN, opening, swap, USDC } from "./build";

const group: GroupWallet[] = [{ address: MAIN, label: "Main", proof: "signed" }];
const rates = hmrcUsdMonthly();

describe("UK 2026 to 2027 totals", () => {
  it("keeps losses out of gains and nets them against gains", () => {
    // Opening cost $1341.20 in June 2025 at 1.3412 is £1,000 for each token.
    const heldBonk = opening(MAIN, BONK, "1000", "1341.2");
    const heldDead = opening(MAIN, DEAD, "1000", "1341.2");
    const events = [
      // Winning sale: proceeds $1737.71 at 1.3367 is £1,300, so a gain of £300.
      swap(MAIN, "2026-08-20T10:00:00Z", leg(BONK, "1000", "1737.71"), leg(USDC, "1737.71", "1737.71")),
      // Losing sale: proceeds $1176.30 at 1.3367 is £880, so a loss of £120.
      swap(MAIN, "2026-08-21T10:00:00Z", leg(DEAD, "1000", "1176.3"), leg(USDC, "1176.3", "1176.3")),
    ];

    const r = computeUk2026({ wallets: group, events, opening: [heldBonk, heldDead] }, rates);

    expect(r.totals.gainsGbp.toFixed(2)).toBe("300.00");
    expect(r.totals.lossesGbp.toFixed(2)).toBe("-120.00");
    expect(r.totals.netGbp.toFixed(2)).toBe("180.00");
  });
});
