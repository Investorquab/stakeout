import { describe, expect, it } from "vitest";
import type { CgTrade } from "../src/coingecko";
import { walletEvents } from "../src/normalize";

const WALLET = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

function trade(priceFromInUsd: string | null, anomalous = false): CgTrade {
  return {
    id: "trade-1",
    type: "trade",
    attributes: {
      pool_address: "PoolX",
      block_number: 1,
      block_timestamp: "2026-01-02T00:00:00Z",
      tx_hash: "sigX",
      tx_from_address: WALLET,
      kind: "sell",
      from_token_address: BONK,
      to_token_address: USDC,
      from_token_amount: "10",
      to_token_amount: "1",
      price_from_in_usd: priceFromInUsd,
      price_to_in_usd: "1",
      is_anomalous: anomalous,
    },
  };
}

function soldLeg(priceFromInUsd: string | null, anomalous = false) {
  const events = walletEvents(WALLET, [trade(priceFromInUsd, anomalous)], [], [], new Map());
  const swap = events[0];
  if (swap?.kind !== "swap") throw new Error("expected a swap");
  return swap.sold;
}

describe("trade leg pricing", () => {
  it("treats an empty trade price as missing, without throwing", () => {
    const sold = soldLeg("");
    expect(sold.price).toEqual({ kind: "missing" });
    expect(sold.usd).toBeNull();
  });

  it("keeps the trade price for a valid positive price", () => {
    const sold = soldLeg("0.5");
    expect(sold.price).toEqual({ kind: "trade", ref: "trade-1" });
    expect(sold.usd?.toString()).toBe("5");
  });
});
