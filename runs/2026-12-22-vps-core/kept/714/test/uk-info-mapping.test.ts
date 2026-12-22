import { describe, expect, it } from "vitest";
import { monthlyRateOn } from "../src/fx";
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

describe("UK 2026 to 2027 trade records", () => {
  it("keeps a sale's own record when a plain buy with the same id arrives later", () => {
    // The buy has no pool or section info, so it must not overwrite the sale's record.
    const bought = swap(MAIN, "2026-05-10T10:00:00Z", leg(USDC, "1350.2", "1350.2"), leg(BONK, "1000", "1350.2"));
    const events = [
      bought,
      {
        kind: "transfer" as const,
        id: "shared-1",
        sig: "shared-sig",
        wallet: MAIN,
        time: Date.parse("2026-07-01T10:00:00Z") / 1000,
        direction: "out" as const,
        counterparty: STRANGER,
        leg: leg(BONK, "400", "600"),
      },
      {
        kind: "transfer" as const,
        id: "shared-1",
        sig: "shared-sig",
        wallet: MAIN,
        time: Date.parse("2026-07-20T10:00:00Z") / 1000,
        direction: "in" as const,
        counterparty: STRANGER,
        leg: leg(BONK, "10", "15"),
      },
    ];
    const r = computeUk2026({ wallets: group, events }, rates);

    expect(r.rows.filter((x) => x.disposal.trade.mint === BONK)).toHaveLength(0);
    expect(r.outflows).toHaveLength(1);
    const out = r.outflows[0];
    expect(out?.eventId).toBe("shared-1");
    expect(out?.sig).toBe("shared-sig");
    expect(out?.date).toBe("2026-07-01");
    expect(out?.proceedsUsd?.toFixed(2)).toBe("600.00");
    expect(out?.rate.rate.toString()).toBe(monthlyRateOn(rates, "2026-07-01").rate.toString());
  });

  it("gives a sale row its event id, signature, proceeds, price and monthly rate", () => {
    const sale = swap(MAIN, "2026-08-20T10:00:00Z", leg(BONK, "1000", "2673.4"), leg(USDC, "2673.4", "2673.4"));
    const events = [
      swap(MAIN, "2026-05-10T10:00:00Z", leg(USDC, "1350.2", "1350.2"), leg(BONK, "1000", "1350.2")),
      sale,
    ];
    const r = computeUk2026({ wallets: group, events }, rates);

    const row = r.rows.find((x) => x.disposal.trade.mint === BONK);
    expect(row).toBeDefined();
    expect(row?.eventId).toBe(sale.id);
    expect(row?.sig).toBe(sale.sig);
    expect(row?.date).toBe("2026-08-20");
    expect(row?.proceedsUsd?.toFixed(2)).toBe("2673.40");
    expect(row?.price).toEqual(sale.sold.price);
    expect(row?.rate.rate.toString()).toBe(monthlyRateOn(rates, "2026-08-20").rate.toString());
    expect(row?.status).toBe("counted");
  });
});
