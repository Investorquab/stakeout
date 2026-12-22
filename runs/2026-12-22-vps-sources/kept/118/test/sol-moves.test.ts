// fetchWallet's SOL moves: none when RPC is not read, and exactly the real transfers when it is.
import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko, fetchWallet, SolanaRpc } from "../src";
import { type StandIn, standIn } from "./stand-in";

const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };
const W = "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU";
const D = "9wBqWmSxT3QeT9rP2sTrUHB6PkqY3z1YkQ8yqjDgNhJc";
let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("fetchWallet SOL moves", () => {
  it("returns no SOL moves when RPC is not given", async () => {
    server = await standIn(() => ({ json: { data: [], meta: { next_cursor: null } } }));
    const cg = new CoinGecko({ apiKey: "test", plan: "pro", baseUrl: server.url, retry: noWait });
    const raw = await fetchWallet(cg, null, W, { fromMs: 0, toMs: 2_000_000_000 });
    expect(raw.sol).toEqual([]);
    expect(raw.solComplete).toBe(true);
  }, 5000);

  it("returns no SOL moves when readSol is off, even with RPC", async () => {
    server = await standIn(() => ({ json: { data: [], meta: { next_cursor: null } } }));
    const cg = new CoinGecko({ apiKey: "test", plan: "pro", baseUrl: `${server.url}/cg`, retry: noWait });
    const rpc = new SolanaRpc(server.url, { retry: noWait });
    const raw = await fetchWallet(cg, rpc, W, { fromMs: 0, toMs: 2_000_000_000, readSol: false });
    expect(raw.sol).toEqual([]);
    expect(rpc.calls).toBe(0);
  }, 5000);

  it("returns exactly the SOL transfers found in the window, and nothing else", async () => {
    let page = 0;
    server = await standIn((url, body) => {
      if (url.pathname !== "/") {
        return { json: { data: [], meta: { next_cursor: null } } };
      }
      const req = JSON.parse(body) as { method: string };
      if (req.method === "getSignaturesForAddress") {
        page++;
        const result = page === 1 ? [{ signature: "s1", blockTime: 1_000_000, err: null }] : [];
        return { json: { jsonrpc: "2.0", id: 1, result } };
      }
      if (req.method === "getTransaction") {
        const result = {
          blockTime: 1_000_000,
          meta: { err: null, innerInstructions: [] },
          transaction: {
            signatures: ["s1"],
            message: {
              instructions: [
                {
                  program: "system",
                  parsed: { type: "transfer", info: { source: W, destination: D, lamports: "1000000000" } },
                },
              ],
            },
          },
        };
        return { json: { jsonrpc: "2.0", id: 1, result } };
      }
      return { json: { jsonrpc: "2.0", id: 1, result: null } };
    });
    const cg = new CoinGecko({ apiKey: "test", plan: "pro", baseUrl: `${server.url}/cg`, retry: noWait });
    const rpc = new SolanaRpc(server.url, { retry: noWait });
    const raw = await fetchWallet(cg, rpc, W, { fromMs: 0, toMs: 2_000_000_000 });
    expect(raw.sol.map((e) => ({ id: e.id, direction: e.direction, counterparty: e.counterparty }))).toEqual([
      { id: "s1:sol:0", direction: "out", counterparty: D },
    ]);
    expect(raw.sol).toHaveLength(1);
    expect(raw.sol[0]?.kind).toBe("transfer");
    expect(raw.sol[0]?.leg.amount.toString()).toBe("1");
  }, 5000);
});
