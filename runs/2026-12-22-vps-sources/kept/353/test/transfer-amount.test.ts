import { describe, expect, it } from "vitest";
import type { CgTransfer } from "../src/coingecko";
import { transfersToEvents } from "../src/normalize";

const WALLET = "MainWa11et1111111111111111111111111111111111";
const OTHER = "BotWa11et22222222222222222222222222222222222";
const MINT = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";

function row(attributes: Partial<CgTransfer["attributes"]>): CgTransfer {
  return {
    id: "transfer-1",
    type: "transfer",
    attributes: {
      block_number: 1,
      tx_hash: "sigT",
      direction: "in",
      token_address: MINT,
      amount_raw: "999",
      amount: null,
      block_timestamp: "2026-01-02T03:04:05Z",
      from_address: OTHER,
      to_address: WALLET,
      name: "Token",
      symbol: "TKN",
      decimals: 3,
      ...attributes,
    },
  };
}

describe("transfer amount", () => {
  it("uses the explicit amount when it is present, even if amount_raw disagrees", () => {
    const events = transfersToEvents(WALLET, [row({ amount: "1.5", amount_raw: "999", decimals: 3 })], new Set(), new Map());
    expect(events).toHaveLength(1);
    const e = events[0];
    if (e?.kind !== "transfer") throw new Error("expected a transfer");
    expect(e.leg.amount.toString()).toBe("1.5");
  });

  it("derives the amount from amount_raw and decimals when amount is null", () => {
    const events = transfersToEvents(WALLET, [row({ amount: null, amount_raw: "1500", decimals: 3 })], new Set(), new Map());
    expect(events).toHaveLength(1);
    const e = events[0];
    if (e?.kind !== "transfer") throw new Error("expected a transfer");
    expect(e.leg.amount.toString()).toBe("1.5");
  });
});
