import { afterEach, describe, expect, it } from "vitest";
import { type ParsedTransaction, SolanaRpc, solTransfers } from "../src/rpc";
import { type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BOT = "BotWa11et22222222222222222222222222222222222";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };
const fromSec = 1_000;
const toSec = 2_000;

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("signature paging across pages", () => {
  it("keeps paging when a page ends inside or after the window, and finds the in-window transfer", async () => {
    // Page 1: nothing in the window; it ends at blockTime 2000 (>= fromSec, so older pages may still hold window entries).
    const page1 = [
      { signature: "new1", blockTime: 2_500, err: null },
      { signature: "edge1", blockTime: toSec, err: null },
    ];
    // Page 2: one in-window signature, then one older than the window.
    const page2 = [
      { signature: "in1", blockTime: 1_500, err: null },
      { signature: "old1", blockTime: 900, err: null },
    ];
    const tx: ParsedTransaction = {
      blockTime: 1_500,
      meta: { err: null },
      transaction: {
        signatures: ["in1"],
        message: {
          instructions: [
            {
              program: "system",
              parsed: {
                type: "transfer",
                info: { source: MAIN, destination: BOT, lamports: 2_500_000_000 },
              },
            },
          ],
        },
      },
    };

    server = await standIn((_url, body) => {
      const req = JSON.parse(body) as { id: number; method: string; params: unknown[] };
      if (req.method === "getTransaction") {
        return { json: { jsonrpc: "2.0", id: req.id, result: tx } };
      }
      const before = (req.params[1] as { before?: string }).before;
      const result = before === undefined ? page1 : before === "edge1" ? page2 : [];
      return { json: { jsonrpc: "2.0", id: req.id, result } };
    });

    const rpc = new SolanaRpc(server.url, { retry: noWait });
    const found = await rpc.signaturesUpTo(MAIN, fromSec, toSec, 10);

    expect(found.complete).toBe(true);
    expect(found.list.map((s) => s.signature)).toEqual(["in1"]);
    expect(rpc.calls).toBe(2);

    const transfers = await rpc.transaction("in1");
    expect(transfers).not.toBeNull();
    const moves = solTransfers(MAIN, transfers as ParsedTransaction);
    expect(moves).toHaveLength(1);
    expect(moves[0]?.direction).toBe("out");
    expect(moves[0]?.leg.amount.toString()).toBe("2.5");
    expect(moves[0]?.counterparty).toBe(BOT);
  });
});
