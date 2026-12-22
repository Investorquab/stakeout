import { describe, expect, it } from "vitest";
import type { CgTrade } from "../src/coingecko";
import { walletEvents } from "../src/normalize";

const WALLET = "MainWa11et1111111111111111111111111111111111";
const OTHER = "OtherWa11et2222222222222222222222222222222222";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";

function trade(id: string, sig: string, initiator: string): CgTrade {
  return {
    id,
    type: "trade",
    attributes: {
      pool_address: "PoolX",
      block_number: 1,
      block_timestamp: "2026-01-02T00:00:00Z",
      tx_hash: sig,
      tx_from_address: initiator,
      kind: "buy",
      from_token_address: USDC,
      to_token_address: BONK,
      from_token_amount: "100",
      to_token_amount: "4000000",
      price_from_in_usd: "1",
      price_to_in_usd: "0.000025",
    },
  };
}

describe("walletEvents only counts trades the wallet initiated", () => {
  it("drops a trade whose tx_from_address is another wallet and keeps the wallet's own", () => {
    const trades = [trade("t-own", "sigOwn", WALLET), trade("t-other", "sigOther", OTHER)];
    const events = walletEvents(WALLET, trades, [], [], new Map());
    const swaps = events.filter((e) => e.kind === "swap");

    expect(swaps).toHaveLength(1);
    expect(swaps.map((s) => s.sig)).toEqual(["sigOwn"]);
    expect(swaps.some((s) => s.sig === "sigOther")).toBe(false);
  });
});
