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

describe("UK 2026 rule trail per row", () => {
  it("lists the rules of a sale row, ending with the GBP rate rule and no blank entry", () => {
    const events = [
      swap(MAIN, "2026-05-10T10:00:00Z", leg(USDC, "1350.2", "1350.2"), leg(BONK, "1000", "1350.2")),
      ...move(MAIN, BOT, "2026-05-12T10:00:00Z", leg(BONK, "1000", "1400")),
      swap(BOT, "2026-08-20T10:00:00Z", leg(BONK, "1000", "2673.4"), leg(USDC, "2673.4", "2673.4")),
    ];
    const r = computeUk2026({ wallets: group, events }, rates);
    const row = r.rows.find((x) => x.disposal.trade.mint === BONK);

    expect(row).toBeDefined();
    expect(row?.rules).toEqual(["uk-swap", "uk-pool", "pool", "gbp-rate"]);
    expect(row?.rules.at(-1)).toBe("gbp-rate");
    expect(row?.rules).not.toContain("");
  });

  it("lists the rules of an outflow row without uk-swap, still ending with the GBP rate rule", () => {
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
    const row = r.outflows[0];
    expect(row?.rules).toEqual(["uk-pool", "pool", "gbp-rate"]);
    expect(row?.rules).not.toContain("uk-swap");
    expect(row?.rules).not.toContain("");
  });
});
