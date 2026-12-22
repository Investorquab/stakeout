import { describe, expect, it } from "vitest";
import type { CgTransfer } from "../src/coingecko";
import { transfersToEvents } from "../src/normalize";

const WALLET = "WalletSelf111111111111111111111111111111111";
const OTHER = "WalletPeer22222222222222222222222222222222222";
const OUTSIDE = "Outsider333333333333333333333333333333333333";
const MINT = "TokenMint444444444444444444444444444444444444";
const SWAP_SIG = "swapSig";

function transfer(
  id: string,
  direction: "in" | "out",
  counterparty: string,
  txHash: string = SWAP_SIG,
): CgTransfer {
  return {
    id,
    type: "transfer",
    attributes: {
      block_number: 1,
      tx_hash: txHash,
      direction,
      token_address: MINT,
      amount_raw: "1000",
      amount: "1",
      block_timestamp: "2026-12-13T10:00:00Z",
      from_address: direction === "in" ? counterparty : WALLET,
      to_address: direction === "out" ? counterparty : WALLET,
      name: null,
      symbol: "TKN",
      decimals: 3,
    },
  };
}

describe("transfers inside a swap's own transaction", () => {
  it("drops a transfer whose counterparty is the wallet itself when the wallet is in the group", () => {
    const group = new Set([WALLET, OTHER]);
    const self = transfer("self-out", "out", WALLET);
    expect(transfersToEvents(WALLET, [self], new Set([SWAP_SIG]), new Map(), group)).toEqual([]);

    const selfIn = transfer("self-in", "in", WALLET);
    expect(transfersToEvents(WALLET, [selfIn], new Set([SWAP_SIG]), new Map(), group)).toEqual([]);
  });

  it("keeps a transfer to another group member inside a swap's transaction", () => {
    const group = new Set([WALLET, OTHER]);
    const moves = transfersToEvents(
      WALLET,
      [transfer("to-peer", "out", OTHER)],
      new Set([SWAP_SIG]),
      new Map(),
      group,
    );
    expect(moves).toHaveLength(1);
    expect(moves[0]?.counterparty).toBe(OTHER);
    expect(moves[0]?.sig).toBe(SWAP_SIG);
  });

  it("drops a transfer to an outside address inside a swap's transaction", () => {
    const group = new Set([WALLET, OTHER]);
    const moves = transfersToEvents(
      WALLET,
      [transfer("to-outside", "out", OUTSIDE)],
      new Set([SWAP_SIG]),
      new Map(),
      group,
    );
    expect(moves).toEqual([]);
  });

  it("keeps a self-counterparty transfer when its transaction is not a swap", () => {
    const group = new Set([WALLET]);
    const moves = transfersToEvents(
      WALLET,
      [transfer("self-plain", "out", WALLET, "otherSig")],
      new Set([SWAP_SIG]),
      new Map(),
      group,
    );
    expect(moves).toHaveLength(1);
  });
});
