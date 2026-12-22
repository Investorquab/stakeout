import { describe, expect, it } from "vitest";
import type { CoinGecko } from "../src/coingecko";
import { fetchWallet } from "../src/group";
import type { SignatureInfo, SolanaRpc } from "../src/rpc";

const W = "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU";

// Only the CoinGecko calls fetchWallet makes; trades carry the tx hashes under test.
function fakeCg(txHashes: string[]): CoinGecko {
  const trades = txHashes.map((tx_hash, i) => ({ id: `t${i}`, type: "trade", attributes: { tx_hash } }));
  return {
    walletTrades: async () => trades,
    walletTransfers: async () => [],
  } as unknown as CoinGecko;
}

// Records each signaturesUpTo call and each transaction fetch; returns canned signatures.
function fakeRpc(found: SignatureInfo[]) {
  const limits: number[] = [];
  const fetched: string[] = [];
  const rpc = {
    signaturesUpTo: async (_address: string, _from: number, _to: number, limit: number) => {
      limits.push(limit);
      return { list: found, complete: true };
    },
    transaction: async (signature: string) => {
      fetched.push(signature);
      return null;
    },
  } as unknown as SolanaRpc;
  return { rpc, limits, fetched };
}

const sig = (signature: string): SignatureInfo => ({ signature, blockTime: 1_000, err: null });

describe("SOL signature limit for a wallet", () => {
  it("asks for maxSolTx plus the distinct trade signatures", async () => {
    // Two trades share tx "tA", so there are two distinct trade signatures.
    const { rpc, limits } = fakeRpc([]);
    await fetchWallet(fakeCg(["tA", "tB", "tA"]), rpc, W, { fromMs: 0, toMs: 2_000_000_000, maxSolTx: 5 });
    expect(limits).toEqual([5 + 2]);
  });

  it("fetches every non-trade signature when there are no more than maxSolTx", async () => {
    const found = [sig("tA"), sig("n1"), sig("tB"), sig("n2"), sig("n3")];
    const { rpc, fetched } = fakeRpc(found);
    const raw = await fetchWallet(fakeCg(["tA", "tB"]), rpc, W, {
      fromMs: 0,
      toMs: 2_000_000_000,
      maxSolTx: 5,
    });
    expect(fetched).toEqual(["n1", "n2", "n3"]);
    expect(raw.solComplete).toBe(true);
  });
});
