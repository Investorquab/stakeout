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

describe("UK 2026 rules on outflows and sales", () => {
  it("leaves uk-swap off a coin sent to a stranger but keeps it on a sale", () => {
    const events = [
      swap(MAIN, "2026-05-10T10:00:00Z", leg(USDC, "1350.2", "1350.2"), leg(BONK, "1000", "1350.2")),
      {
        kind: "transfer" as const,
        id: "gift-rules-1",
        sig: "gift-rules-1",
        wallet: MAIN,
        time: Date.parse("2026-07-01T10:00:00Z") / 1000,
        direction: "out" as const,
        counterparty: STRANGER,
        leg: leg(BONK, "400", "600"),
      },
      swap(MAIN, "2026-08-20T10:00:00Z", leg(BONK, "200", "1336.7"), leg(USDC, "1336.7", "1336.7")),
    ];
    const r = computeUk2026({ wallets: group, events }, rates);

    const outflow = r.outflows.find((x) => x.eventId === "gift-rules-1");
    expect(outflow).toBeDefined();
    expect(outflow?.rules).not.toContain("uk-swap");
    expect(outflow?.rules).toContain("uk-pool");

    const sale = r.rows.find((x) => x.disposal.trade.mint === BONK);
    expect(sale).toBeDefined();
    expect(sale?.rules).toContain("uk-swap");
  });
});
