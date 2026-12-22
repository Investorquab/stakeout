// A wallet's SOL moves must not re-read the transaction of one of its own trades, and that trade
// must not count against maxSolTx: only the non-trade signatures are read and counted.
import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko, fetchWallet, SolanaRpc } from "../../src";
import { type StandIn, standIn } from "../stand-in";

const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };
const W = "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU";
const DEST = "Dest1111111111111111111111111111111111111111";
const TRADE_SIG = "TRADEsig";
const SIGS = [TRADE_SIG, "sigA", "sigB"];

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

// A parsed transaction whose only instruction is a system transfer of 1 SOL out of the wallet.
const transferTx = (sig: string) => ({
  blockTime: 1_000_000,
  meta: { err: null, innerInstructions: [] },
  transaction: {
    signatures: [sig],
    message: {
      instructions: [
        {
          program: "system",
          parsed: { type: "transfer", info: { source: W, destination: DEST, lamports: "1000000000" } },
        },
      ],
    },
  },
});

describe("SOL moves with a trade in the same transaction", () => {
  it("skips the trade's transaction, excludes it from SOL moves, and does not count it against maxSolTx", async () => {
    server = await standIn((url, body) => {
      if (url.pathname !== "/") {
        // CoinGecko: one trade whose tx_hash is the first signature the RPC returns; no transfers.
        if (url.pathname.includes("/trades"))
          return {
            json: {
              data: [{ id: "t", type: "trade", attributes: { tx_hash: TRADE_SIG } }],
              meta: { next_cursor: null },
            },
          };
        return { json: { data: [], meta: { next_cursor: null } } };
      }
      const req = JSON.parse(body) as { method: string; params: unknown[] };
      if (req.method === "getSignaturesForAddress") {
        // The first page holds all three signatures; any later page is empty, which ends the walk.
        const page =
          server?.hits.filter((h) => h.path === "/" && h.body.includes("getSignaturesForAddress")).length ??
          0;
        const result =
          page <= 1 ? SIGS.map((signature) => ({ signature, blockTime: 1_000_000, err: null })) : [];
        return { json: { jsonrpc: "2.0", id: 1, result } };
      }
      if (req.method === "getTransaction") {
        const sig = req.params[0] as string;
        return { json: { jsonrpc: "2.0", id: 1, result: transferTx(sig) } };
      }
      return { json: { jsonrpc: "2.0", id: 1, result: null } };
    });
    const cg = new CoinGecko({ apiKey: "test", plan: "pro", baseUrl: `${server.url}/cg`, retry: noWait });
    const rpc = new SolanaRpc(server.url, { retry: noWait });

    // maxSolTx 2 is less than the three signatures returned, but the trade's own signature is not
    // a SOL move, so the two others fit exactly.
    const raw = await fetchWallet(cg, rpc, W, { fromMs: 0, toMs: 2_000_000_000, maxSolTx: 2 });

    const txCalls = server.hits
      .filter((h) => h.path === "/")
      .map((h) => JSON.parse(h.body) as { method: string; params: unknown[] })
      .filter((r) => r.method === "getTransaction")
      .map((r) => r.params[0]);
    expect(txCalls).not.toContain(TRADE_SIG);
    expect(txCalls.sort()).toEqual(["sigA", "sigB"]);

    expect(raw.sol.map((e) => e.sig).sort()).toEqual(["sigA", "sigB"]);
    expect(raw.sol.some((e) => e.sig === TRADE_SIG)).toBe(false);
    expect(raw.solComplete).toBe(true);
  }, 5000);
});
