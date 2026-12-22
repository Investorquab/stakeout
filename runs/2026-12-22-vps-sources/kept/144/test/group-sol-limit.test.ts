import { describe, expect, it, vi } from "vitest";
import type { CoinGecko } from "../src/coingecko";
import { fetchWallet } from "../src/group";
import type { SignatureInfo, SolanaRpc } from "../src/rpc";

const W = "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU";

describe("fetchWallet SOL move limit", () => {
  it("reads only the newest maxSolTx non-trade transactions and marks the SOL history incomplete", async () => {
    // RPC lists newest first; ten non-trade signatures, more than the limit of 3.
    const list: SignatureInfo[] = Array.from({ length: 10 }, (_, i) => ({
      signature: `n${i}`,
      blockTime: 1_000_000 - i,
      err: null,
    }));
    const rpc = {
      signaturesUpTo: vi.fn(async () => ({ list, complete: true })),
      transaction: vi.fn(async () => null),
    };
    const cg = {
      walletTrades: async () => [],
      walletTransfers: async () => [],
    };

    const raw = await fetchWallet(cg as unknown as CoinGecko, rpc as unknown as SolanaRpc, W, {
      fromMs: 0,
      toMs: 2_000_000_000,
      maxSolTx: 3,
    });

    expect(rpc.transaction).toHaveBeenCalledTimes(3);
    expect(rpc.transaction.mock.calls.map((c) => c[0])).toEqual(["n0", "n1", "n2"]);
    expect(raw.solComplete).toBe(false);
  });
});
