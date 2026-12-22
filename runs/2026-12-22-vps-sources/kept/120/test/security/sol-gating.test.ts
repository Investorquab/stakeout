// fetchWallet must skip SOL reads when readSol is false or there is no RPC client.
import { describe, expect, it, vi } from "vitest";
import { type CoinGecko, fetchWallet, type SolanaRpc } from "../../src";

const W = "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU";
const opts = { fromMs: 0, toMs: 2_000_000_000 };

function fakeCg(): CoinGecko {
  return {
    walletTrades: vi.fn(async () => []),
    walletTransfers: vi.fn(async () => []),
  } as unknown as CoinGecko;
}

describe("SOL gating", () => {
  it("does not touch RPC when readSol is false", async () => {
    const signaturesUpTo = vi.fn(async () => ({ list: [], complete: true }));
    const transaction = vi.fn(async () => null);
    const rpc = { signaturesUpTo, transaction } as unknown as SolanaRpc;
    const raw = await fetchWallet(fakeCg(), rpc, W, { ...opts, readSol: false });
    expect(signaturesUpTo).not.toHaveBeenCalled();
    expect(transaction).not.toHaveBeenCalled();
    expect(raw.sol).toEqual([]);
  });

  it("returns empty complete SOL history when there is no RPC client", async () => {
    const raw = await fetchWallet(fakeCg(), null, W, opts);
    expect(raw.sol).toEqual([]);
    expect(raw.solComplete).toBe(true);
  });
});
