import { type ChainEvent, D, type SwapEvent, type TransferEvent } from "@owo/core";
import { describe, expect, it } from "vitest";
import { linkSwapDeliveries } from "../src/normalize";

const A = "WalletA1111111111111111111111111111111111111";
const B = "WalletB1111111111111111111111111111111111111";
const POOL = "Pool11111111111111111111111111111111111111";
const OUTSIDE = "Outside111111111111111111111111111111111111";
const MINT = "MintM111111111111111111111111111111111111111";
const OTHER = "MintX111111111111111111111111111111111111111";
const group = new Set([A, B]);

const leg = (mint: string, amount: string) => ({
  mint,
  symbol: mint.slice(0, 4),
  amount: D(amount),
  usd: null,
  price: { kind: "missing" as const },
});

const swap = (wallet: string, sig: string, sold: string, bought: string): SwapEvent => ({
  kind: "swap",
  id: `${wallet}-${sig}`,
  wallet,
  time: 1,
  sig,
  pool: POOL,
  sold: leg(sold, "10"),
  bought: leg(bought, "20"),
});

const transfer = (
  wallet: string,
  sig: string,
  direction: "in" | "out",
  counterparty: string,
  mint: string,
): TransferEvent => ({
  kind: "transfer",
  id: `${wallet}-${sig}-${direction}`,
  wallet,
  time: 1,
  sig,
  direction,
  counterparty,
  leg: leg(mint, "5"),
});

const sentBySwap = (events: ChainEvent[]) => events.filter((e) => e.id.endsWith(":sent-by-swap"));

describe("linkSwapDeliveries leaves non-delivery events alone", () => {
  it("passes an outgoing transfer through unchanged when its sig matches a group swap", () => {
    const events: ChainEvent[] = [
      swap(A, "S1", OTHER, MINT),
      transfer(B, "S1", "out", OUTSIDE, MINT),
    ];
    const out = linkSwapDeliveries(events, group);
    expect(out).toEqual(events);
    expect(sentBySwap(out)).toHaveLength(0);
  });

  it("passes a swap sharing a sig with another group wallet's swap through untouched, without throwing", () => {
    const events: ChainEvent[] = [swap(A, "S1", OTHER, MINT), swap(B, "S1", MINT, OTHER)];
    let out: ChainEvent[] = [];
    expect(() => {
      out = linkSwapDeliveries(events, group);
    }).not.toThrow();
    expect(out).toEqual(events);
    expect(sentBySwap(out)).toHaveLength(0);
  });

  it("still links an incoming delivery from a group wallet's swap, so the linking is not disabled", () => {
    const incoming = transfer(B, "S1", "in", POOL, MINT);
    const out = linkSwapDeliveries([swap(A, "S1", OTHER, MINT), incoming], group);
    expect(out).toHaveLength(3);
    expect(sentBySwap(out)).toEqual([
      { ...incoming, id: `${B}-S1-in:sent-by-swap`, wallet: A, direction: "out", counterparty: B },
    ]);
  });
});
