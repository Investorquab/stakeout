import { describe, expect, it } from "vitest";
import { computeUk2026 } from "../src/packs/uk-2026";
import { hmrcUsdMonthly } from "../src/rates/hmrc-monthly";
import type { GroupWallet } from "../src/types";
import { BONK, BOT, leg, MAIN, OLD, STRANGER, swap, USDC } from "./build";

const group: GroupWallet[] = [
  { address: MAIN, label: "Main", proof: "signed" },
  { address: BOT, label: "Bot", proof: "signed" },
  { address: OLD, label: "Old", proof: "unproven" },
];
const rates = hmrcUsdMonthly();

describe("UK 2026 to 2027 outflow rows", () => {
  it("describes a coin sent to a stranger with its own event, value, price and rules", () => {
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
    const row = r.outflows.find((x) => x.disposal.trade.id === "gift-1");

    expect(row).toBeDefined();
    expect(row?.eventId).toBe("gift-1");
    expect(row?.sig).toBe("gift-1");
    expect(row?.proceedsUsd?.toString()).toBe("600");
    expect(row?.price).toEqual({ kind: "trade", ref: "t" });
    expect(row?.rules).toContain("uk-pool");
    expect(row?.rules).not.toContain("uk-swap");
  });
});
