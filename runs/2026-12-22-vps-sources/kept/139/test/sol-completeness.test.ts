import { describe, expect, it } from "vitest";
import type { CoinGecko } from "../src/coingecko";
import { fetchWallet } from "../src/group";
import type { SolanaRpc } from "../src/rpc";

const W = "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU";

// CoinGecko stub: this test is about SOL completeness, so no trades or transfers.
const emptyCg = { walletTrades: async () => [], walletTransfers: async () => [] } as unknown as CoinGecko;

function fakeRpc(list: Array<{ signature: string; blockTime: number; err: null }>, complete: boolean) {
  return {
    signaturesUpTo: async () => ({ list, complete }),
    transaction: async () => null,
  } as unknown as SolanaRpc;
}

const sigs = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ signature: `s${i}`, blockTime: 1_000, err: null }));

describe("SOL completeness of a wallet report", () => {
  it("is complete for a small wallet whose signatures all fit under maxSolTx", async () => {
    const raw = await fetchWallet(emptyCg, fakeRpc(sigs(3), true), W, {
      fromMs: 0,
      toMs: 2_000_000_000,
      maxSolTx: 10,
    });
    expect(raw.solComplete).toBe(true);
  });

  it("is complete when only trade signatures were found beyond maxSolTx", async () => {
    // Signatures that belong to CoinGecko trades are excluded before the count.
    const cg = {
      walletTrades: async () => [{ attributes: { tx_hash: "s0" } }, { attributes: { tx_hash: "s1" } }],
      walletTransfers: async () => [],
    } as unknown as CoinGecko;
    const raw = await fetchWallet(cg, fakeRpc(sigs(4), true), W, {
      fromMs: 0,
      toMs: 2_000_000_000,
      maxSolTx: 2,
    });
    expect(raw.solComplete).toBe(true);
  });

  it("is incomplete when RPC reports the window was not fully read", async () => {
    const raw = await fetchWallet(emptyCg, fakeRpc(sigs(3), false), W, {
      fromMs: 0,
      toMs: 2_000_000_000,
      maxSolTx: 10,
    });
    expect(raw.solComplete).toBe(false);
  });

  it("is incomplete when more non-trade signatures than maxSolTx were found", async () => {
    const raw = await fetchWallet(emptyCg, fakeRpc(sigs(11), true), W, {
      fromMs: 0,
      toMs: 2_000_000_000,
      maxSolTx: 10,
    });
    expect(raw.solComplete).toBe(false);
  });
});
