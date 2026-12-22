import { type ChainEvent, D, type SwapEvent, type TransferEvent } from "@owo/core";
import { describe, expect, it } from "vitest";
import { linkSwapDeliveries } from "../src/normalize";

const SIG = "SIG-DELIVERY";
const POOL = "PoolAddress11111111111111111111111111111111";
const MINT_BOUGHT = "MintBought111111111111111111111111111111";
const MINT_OTHER = "MintOther1111111111111111111111111111111";
const MINT_SOLD = "MintSold11111111111111111111111111111111";
const GROUP_A = "GroupA111111111111111111111111111111111111";
const GROUP_B = "GroupB111111111111111111111111111111111111";
const OUTSIDE = "Outside11111111111111111111111111111111111";

const group = new Set([GROUP_A, GROUP_B]);

function leg(mint: string, amount: string) {
  return {
    mint,
    symbol: mint.slice(0, 4),
    amount: D(amount),
    usd: null,
    price: { kind: "missing" as const },
  };
}

function swap(wallet: string, boughtMint: string): SwapEvent {
  return {
    kind: "swap",
    id: `swap-${wallet}-${boughtMint}`,
    wallet,
    time: 1_700_000_000,
    sig: SIG,
    pool: POOL,
    sold: leg(MINT_SOLD, "1"),
    bought: leg(boughtMint, "10"),
  };
}

/** Incoming delivery to `wallet` from the pool, paid in `mint`. */
function delivery(wallet: string, mint: string): TransferEvent {
  return {
    kind: "transfer",
    id: `transfer-${wallet}`,
    wallet,
    time: 1_700_000_000,
    sig: SIG,
    direction: "in",
    counterparty: POOL,
    leg: leg(mint, "5"),
  };
}

describe("linkSwapDeliveries counterparty selection", () => {
  it("links a delivery to the group wallet's matching swap, not an outside swap in the same tx", () => {
    const outsideSwap = swap(OUTSIDE, MINT_BOUGHT);
    const groupSwap = swap(GROUP_A, MINT_BOUGHT);
    const receipt = delivery(GROUP_B, MINT_BOUGHT);
    const events: ChainEvent[] = [outsideSwap, groupSwap, receipt];

    const out = linkSwapDeliveries(events, group);

    const linked = out.filter((e): e is TransferEvent => e.kind === "transfer" && e.wallet === GROUP_B);
    expect(linked).toHaveLength(1);
    expect(linked[0]?.counterparty).toBe(GROUP_A);

    const sent = out.filter(
      (e): e is TransferEvent => e.kind === "transfer" && e.id === `${receipt.id}:sent-by-swap`,
    );
    expect(sent).toHaveLength(1);
    expect(sent[0]?.direction).toBe("out");
    expect(sent[0]?.wallet).toBe(GROUP_A);
    expect(sent[0]?.counterparty).toBe(GROUP_B);

    const sourcedFromOutside = out.filter(
      (e) => e.kind === "transfer" && e.id.endsWith(":sent-by-swap") && e.wallet === OUTSIDE,
    );
    expect(sourcedFromOutside).toHaveLength(0);
  });

  it("leaves the delivery unchanged when only an outside swap or a mismatched-mint group swap exists", () => {
    const receipt = delivery(GROUP_B, MINT_BOUGHT);
    const events: ChainEvent[] = [swap(OUTSIDE, MINT_BOUGHT), swap(GROUP_A, MINT_OTHER), receipt];

    const out = linkSwapDeliveries(events, group);

    expect(out).toHaveLength(events.length);
    expect(out.find((e) => e.id === receipt.id)).toBe(receipt);
    expect(out.some((e) => e.kind === "transfer" && e.id.endsWith(":sent-by-swap"))).toBe(false);
  });

  it("leaves the delivery unchanged when only an outside swap buying the delivered mint exists", () => {
    const receipt = delivery(GROUP_B, MINT_BOUGHT);
    const events: ChainEvent[] = [swap(OUTSIDE, MINT_BOUGHT), receipt];

    const out = linkSwapDeliveries(events, group);

    expect(out).toEqual(events);
    expect(out[1]).toBe(receipt);
    expect(out.some((e) => e.kind === "transfer" && e.id.endsWith(":sent-by-swap"))).toBe(false);
  });
});
