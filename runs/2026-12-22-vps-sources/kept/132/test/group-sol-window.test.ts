// fetchWallet must pass the history start to the RPC in unix seconds, not milliseconds times 1000.
import { describe, expect, it } from "vitest";
import type { CoinGecko } from "../src/coingecko";
import { fetchWallet } from "../src/group";
import type { SolanaRpc } from "../src/rpc";

const W = "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU";

describe("fetchWallet SOL window", () => {
  it("converts fromMs and toMs to unix seconds for the RPC signature window", async () => {
    const fromMs = 1_700_000_000_000;
    const toMs = 1_800_000_000_000;
    const calls: unknown[][] = [];
    const cg = {
      walletTrades: async () => [],
      walletTransfers: async () => [],
    } as unknown as CoinGecko;
    const rpc = {
      signaturesUpTo: async (...args: unknown[]) => {
        calls.push(args);
        return {
          list: [
            { signature: "in-window", blockTime: 1_700_000_100, err: null },
            { signature: "before-window", blockTime: 1_699_999_000, err: null },
          ].filter((s) => s.blockTime >= fromMs / 1000 && s.blockTime < toMs / 1000),
          complete: true,
        };
      },
      transaction: async () => null,
    } as unknown as SolanaRpc;

    const raw = await fetchWallet(cg, rpc, W, { fromMs, toMs, maxSolTx: 5 });

    expect(calls).toHaveLength(1);
    const [address, fromSec, toSec, limit] = calls[0] as [string, number, number, number];
    expect(address).toBe(W);
    expect(fromSec).toBe(1_700_000_000);
    expect(toSec).toBe(1_800_000_000);
    expect(limit).toBe(5);
    expect(raw.solComplete).toBe(true);
  });
});
