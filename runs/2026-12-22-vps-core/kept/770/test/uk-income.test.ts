import { describe, expect, it } from "vitest";
import { computeUk2026 } from "../src/packs/uk-2026";
import { hmrcUsdMonthly } from "../src/rates/hmrc-monthly";
import type { GroupWallet, TransferEvent } from "../src/types";
import { airdrop, BONK, leg, MAIN, STRANGER, swap, t, USDC } from "./build";

const group: GroupWallet[] = [{ address: MAIN, label: "Main", proof: "signed" }];
const rates = hmrcUsdMonthly();

describe("UK 2026 to 2027, income as an acquisition", () => {
  it("adds received income to the pool at its GBP value", () => {
    // 1000 BONK received in May 2026 valued at $1350.20; May rate 1.3502, so £1000.00.
    const events = [airdrop(MAIN, "2026-05-10T10:00:00Z", leg(BONK, "1000", "1350.2"))];
    const r = computeUk2026({ wallets: group, events }, rates);

    expect(r.income).toHaveLength(1);
    expect(r.income[0]?.valueGbp?.toFixed(2)).toBe("1000.00");
    const pool = r.pools.find((p) => p.mint === BONK);
    expect(pool?.qty.toString()).toBe("1000");
    expect(pool?.costGbp.toFixed(2)).toBe("1000.00");
    expect(pool?.unknownQty.isZero()).toBe(true);
  });

  it("uses the income's GBP value as cost basis for a later sale in the same wallet", () => {
    const events = [
      airdrop(MAIN, "2026-05-10T10:00:00Z", leg(BONK, "1000", "1350.2")),
      // Sold 1000 BONK in August for $2673.40; August rate 1.3367, so £2000.00 proceeds.
      swap(MAIN, "2026-08-20T10:00:00Z", leg(BONK, "1000", "2673.4"), leg(USDC, "2673.4", "2673.4")),
    ];
    const r = computeUk2026({ wallets: group, events }, rates);

    const sale = r.rows.find((x) => x.disposal.trade.mint === BONK);
    expect(sale?.disposal.costGbp.toFixed(2)).toBe("1000.00");
    expect(sale?.disposal.unknownQty.isZero()).toBe(true);
    expect(sale?.costStatus).toBe("known");
    expect(sale?.disposal.gainGbp?.toFixed(2)).toBe("1000.00");
    expect(sale?.rules).toContain("pool");
  });

  it("adds a coin received from outside the group to the pool, then sells part of it", () => {
    // Inbound transfer from a stranger: an acquisition with no GBP value, so its cost is unknown.
    const inbound: TransferEvent = {
      kind: "transfer",
      id: "gift-in-1",
      sig: "gift-in-1",
      wallet: MAIN,
      time: t("2026-05-10T10:00:00Z"),
      direction: "in",
      counterparty: STRANGER,
      leg: leg(BONK, "1000", null),
    };
    const events = [
      inbound,
      // Sell 400 BONK in August; 600 stay in the pool.
      swap(MAIN, "2026-08-20T10:00:00Z", leg(BONK, "400", "1069.36"), leg(USDC, "1069.36", "1069.36")),
    ];
    const r = computeUk2026({ wallets: group, events }, rates);

    const pool = r.pools.find((p) => p.mint === BONK);
    expect(pool?.qty.toString()).toBe("600");
    const sale = r.rows.find((x) => x.disposal.trade.mint === BONK);
    expect(sale?.rules).toContain("pool");
    expect(sale?.rules).not.toContain("no-holding");
    expect(sale?.disposal.trade.qty.toString()).toBe("400");
  });
});
