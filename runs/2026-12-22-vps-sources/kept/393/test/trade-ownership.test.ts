import { afterEach, describe, expect, it } from "vitest";
import type { CgTrade, CgTransfer } from "../src/coingecko";
import { walletEvents } from "../src/normalize";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const OTHER = "OtherWa11et333333333333333333333333333333333";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const TIME = "2026-12-13T10:00:00Z";

function trade(id: string, sig: string, sender: string): CgTrade {
  return {
    id,
    type: "trade",
    attributes: {
      block_timestamp: TIME,
      tx_hash: sig,
      tx_from_address: sender,
      pool_address: "PoolX",
      from_token_address: USDC,
      from_token_amount: "100",
      price_from_in_usd: "1",
      to_token_address: BONK,
      to_token_amount: "4000000",
      price_to_in_usd: "0.000025",
      is_anomalous: false,
    },
  } as unknown as CgTrade;
}

function transfer(id: string, sig: string, wallet: string): CgTransfer {
  return {
    id,
    type: "transfer",
    attributes: {
      block_timestamp: TIME,
      tx_hash: sig,
      direction: "out",
      from_address: wallet,
      to_address: "Recipient1111111111111111111111111111111111",
      token_address: BONK,
      symbol: "Bonk",
      decimals: 5,
      amount: "5",
      amount_raw: "500000",
    },
  } as unknown as CgTransfer;
}

describe("trades belonging to another sender", () => {
  it("makes a swap only from the wallet's own trades, and keeps moves for the other sender's signature", () => {
    const mine = trade("trade-main", "sigMain", MAIN);
    const theirs = trade("trade-other", "sigOther", OTHER);
    // A transfer in the other sender's transaction is not part of a swap of this wallet.
    const otherMove = transfer("xfer-other", "sigOther", OTHER);

    const events = walletEvents(MAIN, [mine, theirs], [otherMove], [], new Map());

    const swaps = events.filter((e) => e.kind === "swap");
    expect(swaps).toHaveLength(1);
    expect(swaps[0]?.sig).toBe("sigMain");
    expect(swaps[0]?.wallet).toBe(MAIN);
    expect(swaps.some((s) => s.sig === "sigOther")).toBe(false);

    const moves = events.filter((e) => e.kind === "transfer");
    expect(moves.map((m) => m.sig)).toEqual(["sigOther"]);
  });
});
