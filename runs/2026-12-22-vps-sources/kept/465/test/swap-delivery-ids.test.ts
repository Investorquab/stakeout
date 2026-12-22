import { type ChainEvent, D, type SwapEvent, type TransferEvent } from "@owo/core";
import { describe, expect, it } from "vitest";
import { linkSwapDeliveries } from "../src/normalize";

const A = "WalletA1111111111111111111111111111111111111";
const B = "WalletB1111111111111111111111111111111111111";
const POOL = "Pool11111111111111111111111111111111111111";
const MINT = "Mint111111111111111111111111111111111111111";
const SIG = "sig-swap-delivery";

const leg = (mint: string, amount: string) => ({
  mint,
  symbol: "TKN",
  amount: D(amount),
  usd: D(amount),
  price: { kind: "trade" as const, ref: "t-1" },
});

// Wallet A swaps 10 USD-ish of SOL into MINT, and the pool pays the MINT to wallet B in the same tx.
function swapByA(): SwapEvent {
  return {
    kind: "swap",
    id: "t-1",
    wallet: A,
    time: 1_800_000_000,
    sig: SIG,
    pool: POOL,
    sold: leg("SoL", "10"),
    bought: leg(MINT, "500"),
  };
}

function inboundToB(id: string): TransferEvent {
  return {
    kind: "transfer",
    id,
    wallet: B,
    time: 1_800_000_000,
    sig: SIG,
    direction: "in",
    counterparty: POOL,
    leg: { mint: MINT, symbol: "TKN", amount: D("500"), usd: null, price: { kind: "missing" } },
  };
}

describe("linkSwapDeliveries ids", () => {
  it("gives the generated out-leg the inbound id plus the sent-by-swap suffix", () => {
    const inbound = inboundToB("t-1:in");
    const group = new Set([A, B]);
    const out = linkSwapDeliveries([swapByA(), inbound] as ChainEvent[], group);

    const transfers = out.filter((e): e is TransferEvent => e.kind === "transfer");
    expect(transfers).toHaveLength(2);

    const receipt = transfers.find((e) => e.wallet === B);
    const sent = transfers.find((e) => e.wallet === A);
    expect(receipt).toBeDefined();
    expect(sent).toBeDefined();
    expect(sent?.direction).toBe("out");
    expect(sent?.counterparty).toBe(B);
    expect(sent?.id).toBe(`${inbound.id}:sent-by-swap`);
    expect(sent?.id).toBe("t-1:in:sent-by-swap");
  });

  it("keeps every id in the output non-empty and unique", () => {
    const group = new Set([A, B]);
    const out = linkSwapDeliveries([swapByA(), inboundToB("t-2:in")] as ChainEvent[], group);

    const ids = out.map((e) => e.id);
    expect(ids.every((id) => typeof id === "string" && id.length > 0)).toBe(true);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("leaves a receipt alone when the sender is outside the group", () => {
    const group = new Set([B]);
    const inbound = inboundToB("t-3:in");
    const out = linkSwapDeliveries([swapByA(), inbound] as ChainEvent[], group);

    expect(out).toHaveLength(2);
    expect(out.find((e) => e.kind === "transfer")?.id).toBe("t-3:in");
  });
});
