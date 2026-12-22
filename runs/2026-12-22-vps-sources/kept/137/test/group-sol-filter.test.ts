import { describe, expect, it } from "vitest";
import type { CgTrade, CoinGecko } from "../src/coingecko";
import { fetchWallet } from "../src/group";
import type { SolanaRpc, SignatureInfo } from "../src/rpc";

const W = "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU";
const FROM_MS = 0;
const TO_MS = 2_000_000_000;

function sig(signature: string): SignatureInfo {
  return { signature, blockTime: 1_000, err: null };
}

function trade(txHash: string): CgTrade {
  return { attributes: { tx_hash: txHash } } as unknown as CgTrade;
}

function fakeCg(trades: CgTrade[]): CoinGecko {
  return {
    walletTrades: async () => trades,
    walletTransfers: async () => [],
  } as unknown as CoinGecko;
}

function fakeRpc(list: SignatureInfo[], complete = true) {
  const txCalls: string[] = [];
  const rpc = {
    signaturesUpTo: async () => ({ list, complete }),
    transaction: async (signature: string) => {
      txCalls.push(signature);
      return null;
    },
  };
  return { rpc: rpc as unknown as SolanaRpc, txCalls };
}

describe("SOL signature cap excludes trade transactions", () => {
  it("reads only non-trade signatures, and reports incomplete when they exceed maxSolTx", async () => {
    const trades = [trade("T1"), trade("T2")];
    // Newest first: two trade signatures interleaved with three plain SOL transfers.
    const list = [sig("T1"), sig("N1"), sig("T2"), sig("N2"), sig("N3")];
    const { rpc, txCalls } = fakeRpc(list);
    const raw = await fetchWallet(fakeCg(trades), rpc, W, { fromMs: FROM_MS, toMs: TO_MS, maxSolTx: 2 });
    expect(raw.solComplete).toBe(false);
    expect(txCalls).toEqual(["N1", "N2"]);
    expect(txCalls).not.toContain("T1");
    expect(txCalls).not.toContain("T2");
  });

  it("reports complete when the non-trade signatures fit within maxSolTx", async () => {
    const trades = [trade("T1"), trade("T2")];
    const list = [sig("T1"), sig("N1"), sig("T2"), sig("N2")];
    const { rpc, txCalls } = fakeRpc(list);
    const raw = await fetchWallet(fakeCg(trades), rpc, W, { fromMs: FROM_MS, toMs: TO_MS, maxSolTx: 2 });
    expect(raw.solComplete).toBe(true);
    expect(txCalls).toEqual(["N1", "N2"]);
  });

  it("reports incomplete when there are no trades and the found list exceeds maxSolTx", async () => {
    const list = [sig("N1"), sig("N2"), sig("N3")];
    const { rpc, txCalls } = fakeRpc(list);
    const raw = await fetchWallet(fakeCg([]), rpc, W, { fromMs: FROM_MS, toMs: TO_MS, maxSolTx: 2 });
    expect(raw.solComplete).toBe(false);
    expect(txCalls).toEqual(["N1", "N2"]);
  });
});
