import { describe, expect, it } from "vitest";
import type { CgTransfer } from "../src/coingecko";
import { transfersToEvents } from "../src/normalize";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const OTHER = "OtherWa11et333333333333333333333333333333333";
const TOKEN = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";

describe("transfersToEvents", () => {
  it("emits a transfer outside any swap with no price, so the leg reads as missing", () => {
    const row: CgTransfer = {
      id: "t1",
      type: "transfer",
      attributes: {
        block_number: 1,
        tx_hash: "sigPlainTransfer",
        direction: "in",
        token_address: TOKEN,
        amount_raw: "5000000",
        amount: "5",
        block_timestamp: "2026-12-01T00:00:00Z",
        from_address: OTHER,
        to_address: MAIN,
        name: "Bonk",
        symbol: "BONK",
        decimals: 6,
      },
    };
    const [event] = transfersToEvents(MAIN, [row], new Set(), new Map());
    expect(event).toBeDefined();
    if (event?.kind !== "transfer") throw new Error("expected a transfer");
    expect(event.leg.amount.toString()).toBe("5");
    expect(event.leg.usd).toBeNull();
    expect(event.leg.price).toEqual({ kind: "missing" });
  });
});
