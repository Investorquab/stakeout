import { type ChainEvent, D, type SwapEvent, type TransferEvent } from "@owo/core";
import { describe, expect, it } from "vitest";
import { linkSwapDeliveries } from "../src/normalize";

const W = "WalletW1111111111111111111111111111111111111";
const V = "WalletV1111111111111111111111111111111111111";
const OUTSIDE = "OutsideWallet11111111111111111111111111111";
const M = "MintM11111111111111111111111111111111111111";
const OTHER = "MintOther1111111111111111111111111111111111";
const SIG = "sigS";

function leg(mint: string) {
  return { mint, symbol: mint.slice(0, 4), amount: D("1"), usd: D("1"), price: { kind: "missing" as const } };
}

function swap(wallet: string, boughtMint: string, sig = SIG): SwapEvent {
  return {
    kind: "swap",
    id: `swap-${wallet}-${sig}`,
    wallet,
    time: 1,
    sig,
    pool: "pool",
    sold: leg(OTHER),
    bought: leg(boughtMint),
  };
}

function transferIn(wallet: string, mint: string, counterparty: string, sig = SIG): TransferEvent {
  return {
    kind: "transfer",
    id: `transfer-${wallet}-${sig}`,
    wallet,
    time: 1,
    sig,
    direction: "in",
    counterparty,
    leg: { ...leg(mint), usd: null, price: { kind: "missing" } },
  };
}

describe("linkSwapDeliveries", () => {
  it("does not link a wallet's own swap as the source of its receipt", () => {
    const t = transferIn(W, M, OUTSIDE);
    const events: ChainEvent[] = [swap(W, M), t];
    const out = linkSwapDeliveries(events, new Set([W]));

    // The transfer comes back unchanged, and no synthetic send is added.
    expect(out).toContainEqual(t);
    expect(out.filter((e) => e.kind === "transfer" && e.counterparty === W)).toHaveLength(0);
    expect(
      out.filter(
        (e) => e.kind === "transfer" && e.direction === "out" && e.wallet === W && e.counterparty === W,
      ),
    ).toHaveLength(0);
    expect(out).toHaveLength(2);
  });

  it("links the receipt to another group wallet that bought the mint in the same transaction", () => {
    const t = transferIn(W, M, OUTSIDE);
    const events: ChainEvent[] = [swap(W, M), swap(V, M), t];
    const out = linkSwapDeliveries(events, new Set([W, V]));

    const receipt = out.find((e): e is TransferEvent => e.kind === "transfer" && e.id === t.id);
    expect(receipt?.counterparty).toBe(V);
    const send = out.find(
      (e): e is TransferEvent => e.kind === "transfer" && e.direction === "out" && e.wallet === V,
    );
    expect(send?.counterparty).toBe(W);
  });
});
