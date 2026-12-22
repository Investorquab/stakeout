// Busy wallet: SOL moves come from the newest transactions that are not already trades.
import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { fetchWallet } from "../src/group";
import { SolanaRpc } from "../src/rpc";
import { type StandIn, standIn } from "./stand-in";

const W = "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU";
const DEST = "Dest1111111111111111111111111111111111111111";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("SOL moves for a busy wallet", () => {
  it("reads the newest non-trade transactions and skips signatures that are trades", async () => {
    // Newest first, as getSignaturesForAddress returns them. "shared" is also a trade.
    const sigs = [
      { signature: "shared", blockTime: 1_000_300, err: null },
      { signature: "n1", blockTime: 1_000_290, err: null },
      { signature: "n2", blockTime: 1_000_280, err: null },
      { signature: "n3", blockTime: 1_000_270, err: null },
    ];
    server = await standIn((url, body) => {
      if (url.pathname !== "/") {
        if (url.pathname.includes("/trades")) {
          return {
            json: {
              data: [
                {
                  id: "tr1",
                  type: "trade",
                  attributes: { tx_hash: "shared", block_timestamp: "1970-01-12T13:46:40Z" },
                },
              ],
              meta: { next_cursor: null },
            },
          };
        }
        return { json: { data: [], meta: { next_cursor: null } } };
      }
      const req = JSON.parse(body) as { method: string; params: unknown[] };
      if (req.method === "getSignaturesForAddress") {
        return { json: { jsonrpc: "2.0", id: 1, result: sigs } };
      }
      if (req.method === "getTransaction") {
        const signature = req.params[0] as string;
        const tx = {
          blockTime: sigs.find((s) => s.signature === signature)?.blockTime ?? null,
          meta: { err: null, innerInstructions: [] },
          transaction: {
            signatures: [signature],
            message: {
              instructions: [
                {
                  program: "system",
                  parsed: {
                    type: "transfer",
                    info: { source: W, destination: DEST, lamports: "2000000000" },
                  },
                },
              ],
            },
          },
        };
        return { json: { jsonrpc: "2.0", id: 1, result: tx } };
      }
      return { json: { jsonrpc: "2.0", id: 1, result: null } };
    });
    const cg = new CoinGecko({ apiKey: "test", plan: "pro", baseUrl: `${server.url}/cg`, retry: noWait });
    const rpc = new SolanaRpc(server.url, { retry: noWait });
    const raw = await fetchWallet(cg, rpc, W, { fromMs: 0, toMs: 2_000_000_000_000, maxSolTx: 2 });

    // Only the newest two non-trade signatures are read; "shared" and "n3" are never fetched.
    const fetched = server.hits
      .filter((h) => h.path === "/")
      .map((h) => JSON.parse(h.body) as { method: string; params: unknown[] })
      .filter((r) => r.method === "getTransaction")
      .map((r) => r.params[0]);
    expect(fetched).toEqual(["n1", "n2"]);

    // SOL transfers come from those transactions, and none from the trade signature.
    expect(raw.sol.length).toBeGreaterThan(0);
    const sigsOut = new Set(raw.sol.map((e) => e.sig));
    expect([...sigsOut].sort()).toEqual(["n1", "n2"]);
    expect(sigsOut.has("shared")).toBe(false);

    expect(raw.solComplete).toBe(false);
  }, 5000);
});
