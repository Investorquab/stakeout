import { describe, expect, it } from "vitest";
import { hmrcUsdMonthly } from "../src/rates/hmrc-monthly";
import { computeUk2026 } from "../src/packs/uk-2026";
import type { GroupWallet } from "../src/types";
import { BONK, leg, MAIN, OLD, opening, swap, USDC } from "./build";

const group: GroupWallet[] = [
  { address: MAIN, label: "Main", proof: "signed" },
  { address: OLD, label: "Old", proof: "unproven" },
];
const rates = hmrcUsdMonthly();

describe("UK 2026 to 2027 opening lots from unproven wallets", () => {
  it("ignores an opening lot held by an unproven wallet when the sale is from a proven wallet", () => {
    // The unproven lot is listed first and costs £10,000, so a mutant that counts it would
    // match the sale against it (FIFO or average) and report a very different cost.
    const unprovenLot = opening(OLD, BONK, "1000", "13412");
    const provenLot = opening(MAIN, BONK, "1000", "1341.2");
    const events = [
      swap(MAIN, "2026-08-20T10:00:00Z", leg(BONK, "1000", "6683.5"), leg(USDC, "6683.5", "6683.5")),
    ];

    const r = computeUk2026({ wallets: group, events, opening: [unprovenLot, provenLot] }, rates);

    const bonk = r.rows.find((x) => x.disposal.trade.mint === BONK);
    // Proceeds 6683.50 / 1.3367 = £5,000; only the proven £1,000 lot is the cost, so gain £4,000.
    expect(bonk?.disposal.costGbp.toFixed(2)).toBe("1000.00");
    expect(bonk?.disposal.gainGbp?.toFixed(2)).toBe("4000.00");
    expect(bonk?.costStatus).toBe("known");

    // The proven lot is fully sold, so nothing of BONK is left in the pool.
    const pool = r.pools.find((p) => p.mint === BONK);
    expect(pool?.qty.toString() ?? "0").toBe("0");
  });
});
