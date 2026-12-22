import { type ChainEvent, D, type SwapEvent, type TransferEvent } from "@owo/core";
import { describe, expect, it } from "vitest";
import { linkSwapDeliveries } from "../src/normalize";

const GROUP_WALLET = "GroupWa11et1111111111111111111111111111111111";
const OTHER_WALLET = "OtherWa11et1111111111111111111111111111111111";
const OUTSIDE = "Outs1de11111111111111111111111111111111111111";
const MINT = "MintX1111111111111111111111111111111111111111";
const SIG = "sig-S";
const group = new Set([GROUP_WALLET]);

function buySwap(): SwapEvent {
  return {
    kind: "swap",
    id: "trade-1",
    wallet: GROUP_WALLET,
    time: 100,
    sig: SIG,
    pool: "pool-1",
    sold: {
      mint: "UsdcMint1111111111111111111111111111111111",
      symbol: "USDC",
      amount: D(10),
      usd: D(10),
      price: { kind: "trade", ref: "trade-1" },
    },
    bought: {
      mint: MINT,
      symbol: "X",
      amount: D(5),
      usd: D(10),
      price: { kind: "trade", ref: "trade-1" },
    },
  };
}

function transfer(direction: "in" | "out", wallet: string, counterparty: string): TransferEvent {
  return {
    kind: "transfer",
    id: `transfer-${direction}`,
    wallet,
    time: 101,
    sig: SIG,
    direction,
    counterparty,
    leg: {
      mint: MINT,
      symbol: "X",
      amount: D(5),
      usd: null,
      price: { kind: "missing" },
    },
  };
}

describe("linkSwapDeliveries", () => {
  it("leaves an outbound transfer from a non-group wallet untouched, even with a matching group swap", () => {
    const swap = buySwap();
    const out = transfer("out", OTHER_WALLET, OUTSIDE);
    const input: ChainEvent[] = [swap, out];

    const result = linkSwapDeliveries(input, group);

    expect(result).toHaveLength(input.length);
    expect(result[0]).toBe(swap);
    expect(result[1]).toBe(out);
    expect(result.some((e) => e.id.endsWith(":sent-by-swap"))).toBe(false);
  });

  it("control: the same inbound receipt is linked to the group swap wallet", () => {
    const swap = buySwap();
    const incoming = transfer("in", OTHER_WALLET, OUTSIDE);

    const result = linkSwapDeliveries([swap, incoming], group);

    expect(result).toHaveLength(3);
    expect(result[1]).toMatchObject({ kind: "transfer", counterparty: GROUP_WALLET });
    expect(result[2]).toMatchObject({
      kind: "transfer",
      id: "transfer-in:sent-by-swap",
      wallet: GROUP_WALLET,
      direction: "out",
      counterparty: OTHER_WALLET,
    });
  });
});
