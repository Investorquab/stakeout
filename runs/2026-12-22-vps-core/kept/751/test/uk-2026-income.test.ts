import { describe, expect, it } from "vitest";
import { computeUk2026 } from "../src/packs/uk-2026";
import { hmrcUsdMonthly } from "../src/rates/hmrc-monthly";
import type { GroupWallet } from "../src/types";
import { airdrop, BONK, leg, MAIN } from "./build";

const group: GroupWallet[] = [{ address: MAIN, label: "Main", proof: "signed" }];
const rates = hmrcUsdMonthly();

describe("UK 2026 to 2027: income", () => {
  it("lists an airdrop inside the tax year and uses its value as the cost basis", () => {
    // June 2026 rate is 1.3399 dollars per pound, so $133.99 is £100.00.
    const event = airdrop(MAIN, "2026-06-10T10:00:00Z", leg(BONK, "100", "133.99"));
    const r = computeUk2026({ wallets: group, events: [event] }, rates);

    expect(r.income).toHaveLength(1);
    const row = r.income[0];
    expect(row?.eventId).toBe(event.id);
    expect(row?.incomeType).toBe("airdrop");
    expect(row?.date).toBe("2026-06-10");
    expect(row?.mint).toBe(BONK);
    expect(row?.valueUsd?.toFixed(2)).toBe("133.99");
    expect(row?.valueGbp?.toFixed(2)).toBe("100.00");
    expect(r.totals.incomeGbp.toFixed(2)).toBe("100.00");

    // Received income is not a disposal, and it enters the pool at its value.
    expect(r.rows).toHaveLength(0);
    expect(r.outflows).toHaveLength(0);
    const pool = r.pools.find((p) => p.mint === BONK);
    expect(pool?.qty.toString()).toBe("100");
    expect(pool?.costGbp.toFixed(2)).toBe("100.00");
  });
});
