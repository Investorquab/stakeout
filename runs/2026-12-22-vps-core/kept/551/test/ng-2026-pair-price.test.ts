import { describe, expect, it } from "vitest";
import { parseRateCsv } from "../src/fx";
import { readLedger } from "../src/ledger";
import { computeNg2026 } from "../src/packs/ng-2026";
import type { GroupWallet } from "../src/types";
import { BONK, DEAD, leg, MAIN, opening, swap, USDC } from "./build";

const nfem = parseRateCsv(["date,rate", "2026-03-06,1500"].join("\n"), {
  id: "cbn-nfem-usdngn",
  pair: "NGN per USD",
  source: "CBN NFEM",
  retrieved: "2026-12-13",
});

const me: GroupWallet[] = [{ address: MAIN, label: "Main", proof: "signed" }];

describe("Nigeria 2026 pack, pair-price rule", () => {
  it("adds pair-price only to a disposal priced from a pool candle", () => {
    const r = readLedger({
      wallets: me,
      events: [
        // Sold BONK priced through its pool's one-minute candle.
        swap(
          MAIN,
          "2026-03-06T10:00:00Z",
          leg(BONK, "10", "150", { kind: "candle", pool: "pool-bonk-usdc", minute: 1 }),
          leg(USDC, "150", "150"),
        ),
        // Sold DEAD priced from the trade's own USD price.
        swap(MAIN, "2026-03-06T11:00:00Z", leg(DEAD, "10", "150"), leg(USDC, "150", "150")),
      ],
      opening: [opening(MAIN, BONK, "10", "100"), opening(MAIN, DEAD, "10", "100")],
    });
    const ng = computeNg2026(r, nfem);

    const candleRow = ng.rows.find((x) => x.disposal.mint === BONK);
    expect(candleRow?.disposal.price.kind).toBe("candle");
    expect(candleRow?.rules).toContain("pair-price");
    expect(candleRow?.rules).toEqual(["swap", "fifo-usd", "cbn-rate", "pair-price"]);

    const tradeRow = ng.rows.find((x) => x.disposal.mint === DEAD);
    expect(tradeRow?.disposal.price.kind).toBe("trade");
    expect(tradeRow?.rules).not.toContain("pair-price");
    expect(tradeRow?.rules).toEqual(["swap", "fifo-usd", "cbn-rate"]);
  });
});
