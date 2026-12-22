import { D, type TransferEvent } from "@owo/core";
import { describe, expect, it } from "vitest";
import type { CgTrade } from "../src/coingecko";
import { walletEvents } from "../src/normalize";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BOT = "BotWa11et22222222222222222222222222222222222";
const STRANGER = "Stranger33333333333333333333333333333333333";
const OTHER_MINT = "OtherMint4444444444444444444444444444444444";
const S = "sigS";

const trade: CgTrade = {
  id: "trade-S",
  type: "trade",
  attributes: {
    pool_address: "PoolS",
    block_number: 1,
    block_timestamp: "2026-12-13T10:00:00Z",
    tx_hash: S,
    tx_from_address: MAIN,
    kind: "buy",
    from_token_address: "UsdcMint",
    to_token_address: "BonkMint",
    from_token_amount: "100",
    to_token_amount: "4000000",
    price_from_in_usd: "1",
    price_to_in_usd: "0.000025",
  },
};

function extra(counterparty: string): TransferEvent {
  return {
    kind: "transfer",
    id: `${S}:extra:0`,
    wallet: MAIN,
    time: 1786616400,
    sig: S,
    direction: "out",
    counterparty,
    leg: {
      mint: OTHER_MINT,
      symbol: "OTHR",
      amount: D("5"),
      usd: null,
      price: { kind: "missing" },
    },
  };
}

describe("extra transfers that share a swap's signature", () => {
  it("drops an extra transfer to a wallet outside the group", () => {
    const group = new Set([MAIN, BOT]);
    const events = walletEvents(MAIN, [trade], [], [extra(STRANGER)], new Map(), group);
    expect(events.map((e) => e.kind)).toEqual(["swap"]);
    expect(events.filter((e) => e.sig === S)).toHaveLength(1);
  });

  it("keeps an extra transfer whose counterparty is in the group", () => {
    const group = new Set([MAIN, BOT]);
    const kept = extra(BOT);
    const events = walletEvents(MAIN, [trade], [], [kept], new Map(), group);
    expect(events).toHaveLength(2);
    expect(events).toContainEqual(kept);
  });
});
