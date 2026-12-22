// fetchWallet reads SOL moves from RPC only when readSol is not false; readSol:true must read them.
import { afterEach, describe, expect, it, vi } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { fetchWallet } from "../src/group";
import type { SolanaRpc } from "../src/rpc";
import { type StandIn, standIn } from "./stand-in";

const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };
const W = "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU";
let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

async function emptyCoinGecko(): Promise<CoinGecko> {
  server = await standIn(() => ({ json: { data: [], meta: { next_cursor: null } } }));
  return new CoinGecko({ apiKey: "test", plan: "pro", baseUrl: server.url, retry: noWait });
}

function rpcStub() {
  const signaturesUpTo = vi.fn(async () => ({ list: [], complete: true }));
  const transaction = vi.fn(async () => null);
  const rpc = { signaturesUpTo, transaction } as unknown as SolanaRpc;
  return { rpc, signaturesUpTo, transaction };
}

describe("SOL reads of fetchWallet", () => {
  it("does not touch RPC when readSol is false, and leaves solComplete true", async () => {
    const cg = await emptyCoinGecko();
    const { rpc, signaturesUpTo, transaction } = rpcStub();
    const raw = await fetchWallet(cg, rpc, W, { fromMs: 0, toMs: 2_000_000_000, readSol: false });
    expect(signaturesUpTo).not.toHaveBeenCalled();
    expect(transaction).not.toHaveBeenCalled();
    expect(raw.sol).toEqual([]);
    expect(raw.solComplete).toBe(true);
  });

  it("reads SOL moves from RPC when readSol is true", async () => {
    const cg = await emptyCoinGecko();
    const { rpc, signaturesUpTo } = rpcStub();
    await fetchWallet(cg, rpc, W, { fromMs: 0, toMs: 2_000_000_000, readSol: true });
    expect(signaturesUpTo).toHaveBeenCalledTimes(1);
  });
});
