// The SOL-move read in fetchWallet runs only when an RPC client is given and readSol is not off.
import { afterEach, describe, expect, it, vi } from "vitest";
import { CoinGecko, fetchWallet, type SolanaRpc } from "../../src";
import { type StandIn, standIn } from "../stand-in";

const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };
const W = "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU";
let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

async function emptyCoinGecko(): Promise<CoinGecko> {
  server = await standIn(() => ({ json: { data: [], meta: { next_cursor: null } } }));
  return new CoinGecko({ apiKey: "test", plan: "pro", baseUrl: `${server.url}/cg`, retry: noWait });
}

describe("SOL read gate", () => {
  it("skips SOL reads without an RPC client and reports the history complete", async () => {
    const cg = await emptyCoinGecko();
    const raw = await fetchWallet(cg, null, W, { fromMs: 0, toMs: 2_000_000_000 });
    expect(raw.sol).toEqual([]);
    expect(raw.solComplete).toBe(true);
  });

  it("does not touch RPC when readSol is false, even with a client", async () => {
    const cg = await emptyCoinGecko();
    const signaturesUpTo = vi.fn();
    const transaction = vi.fn();
    const rpc = { signaturesUpTo, transaction } as unknown as SolanaRpc;
    const raw = await fetchWallet(cg, rpc, W, { fromMs: 0, toMs: 2_000_000_000, readSol: false });
    expect(signaturesUpTo).not.toHaveBeenCalled();
    expect(transaction).not.toHaveBeenCalled();
    expect(raw.sol).toEqual([]);
  });
});
