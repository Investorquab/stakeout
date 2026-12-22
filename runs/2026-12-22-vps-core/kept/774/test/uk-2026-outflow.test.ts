import { describe, expect, it } from "vitest";
import { hmrcUsdMonthly } from "../src/rates/hmrc-monthly";
import { computeUk2026 } from "../src/packs/uk-2026";
import type { GroupWallet } from "../src/types";
import { BONK, BOT, leg, MAIN, OLD, STRANGER, swap, USDC } from "./build";

const group: GroupWallet[] = [
  { address: MAIN, label: "Main", proof: "signed" },
  { address: BOT, label: "Bot", proof: "signed" },
  { address: OLD, label: "Old", proof: "unproven" },
];
const rates = hmrcUsdMonthly();

describe("UK 2026 to 2027 coins sent to a stranger", () => {
  it("records the outflow as a sell in outflows, not rows, and matches its cost from the pool", () => {
    const events = [
      swap(MAIN, "2026-05-10T10:00:00Z", leg(USDC, "1350.2", "1350.2"), leg(BONK, "1000", "1350.2")),
      {
        kind: "transfer" as const,
        id: "gift-2",
        sig: "gift-2",
        wallet: MAIN,
        time: Date.parse("2026-07-01T10:00:00Z") / 1000,
        direction: "out" as const,
        counterparty: STRANGER,
        leg: leg(BONK, "400", "600"),
      },
    ];
    const r = computeUk2026({ wallets: group, events }, rates);

    expect(r.rows.filter((x) => x.disposal.trade.mint === BONK)).toHaveLength(0);
    expect(r.outflows).toHaveLength(1);

    const out = r.outflows[0];
    expect(out?.eventId).toBe("gift-2");
    expect(out?.disposal.trade.side).toBe("sell");
    expect(out?.disposal.trade.qty.toString()).toBe("400");
    // Pool cost 1350.20 / 1.3502 (May) = 1000.00 for 1000 BONK, so 400 BONK costs 400.00.
    expect(out?.disposal.costGbp.toFixed(2)).toBe("400.00");
    expect(out?.disposal.gainGbp).not.toBeNull();
  });
});
