import { describe, expect, it, vi } from "vitest";
import type { CoinGecko } from "../src/coingecko";
import { fetchWallet } from "../src/group";
import type { SolanaRpc } from "../src/rpc";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const opts = { fromMs: 0, toMs: 2_000_000_000 };

function cgStub(): CoinGecko {
  return {
    walletTrades: vi.fn(async () => []),
    walletTransfers: vi.fn(async () => []),
  } as unknown as CoinGecko;
}

function rpcStub() {
  const signaturesUpTo = vi.fn(async () => ({ list: [], complete: true }));
  const transaction = vi.fn(async () => null);
  const rpc = { signaturesUpTo, transaction } as unknown as SolanaRpc;
  return { rpc, signaturesUpTo, transaction };
}

describe("fetchWallet readSol switch", () => {
  it("does not touch RPC when readSol is false, and reports SOL as complete and empty", async () => {
    const { rpc, signaturesUpTo, transaction } = rpcStub();
    const raw = await fetchWallet(cgStub(), rpc, MAIN, { ...opts, readSol: false });
    expect(signaturesUpTo).not.toHaveBeenCalled();
    expect(transaction).not.toHaveBeenCalled();
    expect(raw.sol).toEqual([]);
    expect(raw.solComplete).toBe(true);
  });

  it("reads SOL moves from RPC when readSol is unset", async () => {
    const { rpc, signaturesUpTo } = rpcStub();
    await fetchWallet(cgStub(), rpc, MAIN, opts);
    expect(signaturesUpTo).toHaveBeenCalledTimes(1);
  });

  it("skips RPC when no RPC client is given", async () => {
    const raw = await fetchWallet(cgStub(), null, MAIN, opts);
    expect(raw.sol).toEqual([]);
    expect(raw.solComplete).toBe(true);
  });
});
