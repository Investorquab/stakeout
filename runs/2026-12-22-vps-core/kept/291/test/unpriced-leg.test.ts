import { describe, expect, it } from "vitest";
import { parseRateCsv } from "../src/fx";
import { readLedger } from "../src/ledger";
import { computeNg2026 } from "../src/packs/ng-2026";
import type { GroupWallet } from "../src/types";
import { BONK, DEAD, leg, MAIN, opening, swap, USDC } from "./build";

const me: GroupWallet[] = [{ address: MAIN, label: "Main", proof: "signed" }];
const nfem = parseRateCsv(["date,rate", "2026-03-06,1500"].join("\n"), {
  id: "cbn-nfem-usdngn",
  pair: "NGN per USD",
  source: "CBN NFEM",
  retrieved: "2026-12-13",
});

describe("a leg with a market price kind but no USD value", () => {
  it.each([
    ["trade", { kind: "trade" as const, ref: "t" }],
    ["candle", { kind: "candle" as const, pool: "P", minute: 1 }],
  ])("is not market-priced when its price kind is %s and usd is null", (_name, price) => {
    // The token sold has a trade price kind but no USD value. The other leg is priced,
    // so the sale is priced from that leg, not from the unpriced one.
    const r = readLedger({
      wallets: me,
      events: [
        swap(
          MAIN,
          "2026-03-06T10:00:00Z",
          { ...leg(DEAD, "10", null), price },
          leg(USDC, "150", "150", { kind: "trade", ref: "t" }),
        ),
      ],
      opening: [opening(MAIN, DEAD, "10", "100")],
    });
    const sale = r.disposals[0];
    expect(sale?.proceedsUsd?.toString()).toBe("150");
    expect(sale?.gainUsd?.toString()).toBe("50");
    expect(sale?.price.kind).toBe("trade");
  });

  it("is not used to cost what was bought when its usd is null", () => {
    // The bought token has a trade price kind but no USD value, so its cost comes from
    // what was given up: 100 USDC.
    const r = readLedger({
      wallets: me,
      events: [
        swap(
          MAIN,
          "2026-03-06T10:00:00Z",
          leg(USDC, "100", "100", { kind: "trade", ref: "t" }),
          { ...leg(BONK, "1000", null), price: { kind: "trade", ref: "t" } },
        ),
      ],
      opening: [opening(MAIN, USDC, "100", "100")],
    });
    expect(r.lotsLeft.find((l) => l.mint === BONK)?.costUsd?.toString()).toBe("100");
  });

  it("counts a sale as unpriced in the report only when neither leg has a USD value", () => {
    const r = readLedger({
      wallets: me,
      events: [
        swap(
          MAIN,
          "2026-03-06T10:00:00Z",
          { ...leg(DEAD, "5", null), price: { kind: "trade", ref: "t" } },
          { ...leg(BONK, "1", null), price: { kind: "candle", pool: "P", minute: 1 } },
        ),
      ],
    });
    expect(r.disposals[0]?.proceedsUsd).toBeNull();
    expect(r.disposals[0]?.gainUsd).toBeNull();
    const ng = computeNg2026(r, nfem);
    expect(ng.counts.unpriced).toBe(1);
    expect(ng.totals.netNgn.toString()).toBe("0");
  });

  it("reports the priced sale in NGN and leaves it out of the unpriced count", () => {
    const r = readLedger({
      wallets: me,
      events: [
        swap(
          MAIN,
          "2026-03-06T10:00:00Z",
          { ...leg(DEAD, "10", null), price: { kind: "candle", pool: "P", minute: 1 } },
          leg(USDC, "150", "150", { kind: "trade", ref: "t" }),
        ),
      ],
      opening: [opening(MAIN, DEAD, "10", "100")],
    });
    const ng = computeNg2026(r, nfem);
    expect(ng.counts.unpriced).toBe(0);
    expect(ng.rows.find((x) => x.disposal.mint === DEAD)?.gainNgn?.toString()).toBe("75000");
  });
});
