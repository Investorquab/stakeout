import { type ChainEvent, D, type SwapEvent, type TransferEvent } from "@owo/core";
import { describe, expect, it } from "vitest";
import { linkSwapDeliveries } from "../src/normalize";

const G = "GroupWalletG111111111111111111111111111111";
const H = "GroupWalletH111111111111111111111111111111";
const OUTSIDE = "OutsideWallet11111111111111111111111111111";
const M = "MintM11111111111111111111111111111111111111";
const S = "sigS";

const group = new Set([G, H]);

const swap: SwapEvent = {
  kind: "swap",
  id: "trade-1",
  wallet: G,
  time: 1,
  sig: S,
  pool: "pool",
  sold: {
    mint: "SOLMINT",
    symbol: "SOL",
    amount: D("1"),
    usd: D("100"),
    price: { kind: "trade", ref: "trade-1" },
  },
  bought: {
    mint: M,
    symbol: "M",
    amount: D("10"),
    usd: D("100"),
    price: { kind: "trade", ref: "trade-1" },
  },
};

// Wallet H sends M out in the same transaction, to an address outside the group.
const outgoing: TransferEvent = {
  kind: "transfer",
  id: "transfer-1",
  wallet: H,
  time: 1,
  sig: S,
  direction: "out",
  counterparty: OUTSIDE,
  leg: {
    mint: M,
    symbol: "M",
    amount: D("10"),
    usd: null,
    price: { kind: "missing" },
  },
};

describe("linkSwapDeliveries", () => {
  it("leaves an outgoing transfer unchanged when no group wallet receives it", () => {
    const input: ChainEvent[] = [swap, outgoing];
    const output = linkSwapDeliveries(input, group);

    expect(output).toHaveLength(input.length);
    expect(output).toEqual(input);

    const transfers = output.filter((e) => e.kind === "transfer");
    expect(transfers).toHaveLength(1);
    expect(transfers[0]?.id).toBe("transfer-1");
    expect(transfers[0]?.counterparty).toBe(OUTSIDE);
    expect(output.some((e) => e.id.endsWith(":sent-by-swap"))).toBe(false);
  });
});
