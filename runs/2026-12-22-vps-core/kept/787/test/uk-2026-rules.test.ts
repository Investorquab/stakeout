import { describe, expect, it } from "vitest";
import { computeUk2026 } from "../src/packs/uk-2026";
import { hmrcUsdMonthly } from "../src/rates/hmrc-monthly";
import type { GroupWallet } from "../src/types";
import { BONK, BOT, leg, MAIN, move, OLD, STRANGER, swap, USDC } from "./build";

const group: GroupWallet[] = [
  { address: MAIN, label: "Main", proof: "signed" },
  { address: BOT, label: "Bot", proof: "signed" },
  { address: OLD, label: "Old", proof: "unproven" },
];
const rates = hmrcUsdMonthly();

describe("UK 2026 to 2027 rule trail", () => {
  it("lists the rules of a sale in order: swap, pool, matched parts, then the GBP rate", () => {
    const events = [
      swap(MAIN, "2026-05-10T10:00:00Z", leg(USDC, "1350.2", "1350.2"), leg(BONK, "1000", "1350.2")),
      ...move(MAIN, BOT, "2026-05-12T10:00:00Z", leg(BONK, "1000", "1400")),
      swap(BOT, "2026-08-20T10:00:00Z", leg(BONK, "1000", "2673.4"), leg(USDC, "2673.4", "2673.4")),
    ];
    const r = computeUk2026({ wallets: group, events }, rates);
    const bonk = r.rows.find((x) => x.disposal.trade.mint === BONK);
    expect(bonk?.rules).toEqual(["uk-swap", "uk-pool", "pool", "gbp-rate"]);
    expect(bonk?.rules[0]).toBe("uk-swap");
    expect(bonk?.rules).not.toContain("");
  });

  it("lists an outflow without the swap rule, starting with the pool rule and no empty rule", () => {
    const events = [
      swap(MAIN, "2026-05-10T10:00:00Z", leg(USDC, "1350.2", "1350.2"), leg(BONK, "1000", "1350.2")),
      {
        kind: "transfer" as const,
        id: "gift-1",
        sig: "gift-1",
        wallet: MAIN,
        time: Date.parse("2026-07-01T10:00:00Z") / 1000,
        direction: "out" as const,
        counterparty: STRANGER,
        leg: leg(BONK, "400", "600"),
      },
    ];
    const r = computeUk2026({ wallets: group, events }, rates);
    expect(r.outflows).toHaveLength(1);
    const rules = r.outflows[0]?.rules ?? [];
    expect(rules).not.toContain("uk-swap");
    expect(rules).not.toContain("");
    expect(rules[0]).toBe("uk-pool");
    expect(rules).toContain("gbp-rate");
  });
});
