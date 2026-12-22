import { describe, expect, it } from "vitest";
import { parseRateCsv } from "../src/fx";
import { readLedger } from "../src/ledger";
import { computeNg2026 } from "../src/packs/ng-2026";
import type { GroupWallet } from "../src/types";
import { BONK, leg, MAIN, opening, swap, USDC } from "./build";

const nfem = parseRateCsv(["date,rate", "2026-03-06,1500"].join("\n"), {
  id: "cbn-nfem-usdngn",
  pair: "NGN per USD",
  source: "CBN NFEM",
  retrieved: "2026-12-13",
});

const me: GroupWallet[] = [{ address: MAIN, label: "Main", proof: "signed" }];

describe("Nigeria 2026 pack, pair-price rule", () => {
  it("adds pair-price to a disposal priced from a pool candle", () => {
    // USDC is sold with a one-minute pool candle price, so the disposal is candle-priced.
    const r = readLedger({
      wallets: me,
      events: [
        swap(
          MAIN,
          "2026-03-06T10:00:00Z",
          leg(USDC, "10", "10", { kind: "candle", pool: "P", minute: 1 }),
          leg(BONK, "1000", null),
        ),
      ],
      opening: [opening(MAIN, USDC, "10", "10")],
    });
    const ng = computeNg2026(r, nfem);
    expect(ng.rows).toHaveLength(1);
    expect(ng.rows[0]?.disposal.price.kind).toBe("candle");
    expect(ng.rows[0]?.rules).toContain("pair-price");
    expect(ng.rows[0]?.rules).toEqual(["swap", "fifo-usd", "cbn-rate", "pair-price"]);
  });

  it("does not add pair-price to a disposal priced from a trade", () => {
    const r = readLedger({
      wallets: me,
      events: [swap(MAIN, "2026-03-06T10:00:00Z", leg(USDC, "10", "10"), leg(BONK, "1000", null))],
      opening: [opening(MAIN, USDC, "10", "10")],
    });
    const ng = computeNg2026(r, nfem);
    expect(ng.rows).toHaveLength(1);
    expect(ng.rows[0]?.disposal.price.kind).toBe("trade");
    expect(ng.rows[0]?.rules).not.toContain("pair-price");
  });
});
