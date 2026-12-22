import { describe, expect, it } from "vitest";
import type { CgTransfer } from "../src/coingecko";
import { transfersToEvents } from "../src/normalize";

const WALLET = "MainWa11et1111111111111111111111111111111111";
const OTHER = "BotWa11et22222222222222222222222222222222222";
const TOKEN = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";

// A plain token transfer that is not part of any swap in its transaction.
const plainTransfer: CgTransfer = {
  id: "plain-1",
  type: "transfer",
  attributes: {
    block_number: 1,
    tx_hash: "plainSig",
    direction: "in",
    token_address: TOKEN,
    amount_raw: "5000000",
    amount: "5",
    block_timestamp: "2026-01-01T00:00:00Z",
    from_address: OTHER,
    to_address: WALLET,
    name: null,
    symbol: "BONK",
    decimals: 6,
  },
};

describe("plain transfers carry an explicit missing price", () => {
  it("gives a transfer with no swap in its transaction a price of exactly { kind: \"missing\" }", () => {
    const events = transfersToEvents(WALLET, [plainTransfer], new Set(), new Map());
    expect(events).toHaveLength(1);
    const e = events[0];
    expect(e?.leg.price).toStrictEqual({ kind: "missing" });
    expect(e?.leg.usd).toBeNull();
    expect(e?.counterparty).toBe(OTHER);
    expect(e?.direction).toBe("in");
  });
});
