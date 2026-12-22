import { type ChainEvent, D, type SwapEvent, type TransferEvent } from "@owo/core";
import { describe, expect, it } from "vitest";
import { linkSwapDeliveries } from "../src/normalize";

const A = "WalletA1111111111111111111111111111111111111";
const OUTSIDE = "Outside1111111111111111111111111111111111111";
const OTHER_OUTSIDE = "Outside2222222222222222222222222222222222222";
const SIG = "sig-1";
const MINT = "MintXyz1111111111111111111111111111111111111";
const GROUP: ReadonlySet<string> = new Set([A]);

function leg(mint: string) {
  return { mint, symbol: "TKN", amount: D("5"), usd: null, price: { kind: "missing" as const } };
}

function inTransfer(): TransferEvent {
  return {
    kind: "transfer",
    id: "t-in",
    wallet: A,
    time: 100,
    sig: SIG,
    direction: "in",
    counterparty: OUTSIDE,
    leg: leg(MINT),
  };
}

function swapBy(wallet: string): SwapEvent {
  return {
    kind: "swap",
    id: `swap-${wallet}`,
    wallet,
    time: 100,
    sig: SIG,
    pool: "pool",
    sold: { ...leg("SoldMint"), price: { kind: "trade", ref: "x" } },
    bought: { ...leg(MINT), price: { kind: "trade", ref: "x" } },
  };
}

describe("linkSwapDeliveries", () => {
  it("leaves an inbound transfer alone when the same-sig swap buyer is outside the group", () => {
    const transfer = inTransfer();
    const events: ChainEvent[] = [transfer, swapBy(OTHER_OUTSIDE)];

    const out = linkSwapDeliveries(events, GROUP);

    expect(out).toEqual(events);
    expect(out.filter((e) => e.kind === "transfer")).toEqual([transfer]);
    expect(out.some((e) => e.kind === "transfer" && e.direction === "out")).toBe(false);
  });

  it("leaves an inbound transfer alone when the only matching swap is by the transfer's own wallet", () => {
    const events: ChainEvent[] = [inTransfer(), swapBy(A)];

    const out = linkSwapDeliveries(events, GROUP);

    expect(out).toEqual(events);
    expect(out.some((e) => e.kind === "transfer" && e.direction === "out")).toBe(false);
  });
});
