import { describe, expect, it } from "vitest";
import { computeUk2026 } from "../src/packs/uk-2026";
import { hmrcUsdMonthly } from "../src/rates/hmrc-monthly";
import type { GroupWallet } from "../src/types";
import { BONK, BOT, leg, MAIN, OLD, STRANGER } from "./build";

const group: GroupWallet[] = [
  { address: MAIN, label: "Main", proof: "signed" },
  { address: BOT, label: "Bot", proof: "signed" },
  { address: OLD, label: "Old", proof: "unproven" },
];
const rates = hmrcUsdMonthly();

describe("UK 2026 to 2027 inbound transfer from outside the group", () => {
  it("adds the coins to the pool at unknown cost, with no outflow or disposal", () => {
    const events = [
      {
        kind: "transfer" as const,
        id: "gift-in-1",
        sig: "gift-in-1",
        wallet: MAIN,
        time: Date.parse("2026-07-01T10:00:00Z") / 1000,
        direction: "in" as const,
        counterparty: STRANGER,
        leg: leg(BONK, "400", null),
      },
    ];
    const r = computeUk2026({ wallets: group, events }, rates);

    expect(r.outflows).toHaveLength(0);
    expect(r.rows).toHaveLength(0);
    expect(r.counts.sales).toBe(0);

    const pool = r.pools.find((p) => p.mint === BONK);
    expect(pool?.qty.toString()).toBe("400");
    expect(pool?.unknownQty.toString()).toBe("400");
    expect(pool?.costGbp.isZero()).toBe(true);
  });
});
