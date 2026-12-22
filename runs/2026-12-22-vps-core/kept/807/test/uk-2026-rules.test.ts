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

describe("UK 2026 to 2027 rule tags", () => {
  it("tags a sale with uk-swap but not a coin sent to a stranger", () => {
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
      swap(MAIN, "2026-08-20T10:00:00Z", leg(BONK, "200", "800"), leg(USDC, "800", "800")),
    ];
    const r = computeUk2026({ wallets: group, events }, rates);

    expect(r.outflows).toHaveLength(1);
    const outflow = r.outflows[0];
    expect(outflow?.rules).not.toContain("uk-swap");
    expect(outflow?.rules).toContain("uk-pool");
    expect(outflow?.rules).toContain("gbp-rate");

    const sales = r.rows.filter((x) => x.disposal.trade.mint === BONK);
    expect(sales).toHaveLength(1);
    const sale = sales[0];
    expect(sale?.rules).toContain("uk-swap");
    expect(sale?.rules).toContain("uk-pool");
    expect(sale?.rules).toContain("gbp-rate");
  });
});
