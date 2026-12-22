// Signature paging must keep going while the last signature on a page is still inside the window.
import { afterEach, describe, expect, it } from "vitest";
import { SolanaRpc } from "../src/rpc";
import { type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("signature paging", () => {
  it("keeps paging while the last signature on a page is inside the window", async () => {
    server = await standIn((_url, body) => {
      const req = JSON.parse(body) as { params: [string, { before?: string }] };
      const before = req.params[1].before;
      const page =
        before === undefined
          ? [
              { signature: "a1", blockTime: 900, err: null },
              { signature: "a2", blockTime: 500, err: null },
            ]
          : before === "a2"
            ? [
                { signature: "b1", blockTime: 400, err: null },
                { signature: "b2", blockTime: 300, err: null },
              ]
            : [];
      return { json: { jsonrpc: "2.0", id: 1, result: page } };
    });
    const rpc = new SolanaRpc(server.url, { retry: noWait });
    const out = await rpc.signaturesUpTo(MAIN, 100, 1000, Number.POSITIVE_INFINITY);
    expect(out.list.map((s) => s.signature)).toEqual(["a1", "a2", "b1", "b2"]);
    expect(out.complete).toBe(true);
    expect(server.hits).toHaveLength(3);
  });

  it("keeps paging when the last signature on a page has no block time", async () => {
    server = await standIn((_url, body) => {
      const req = JSON.parse(body) as { params: [string, { before?: string }] };
      const before = req.params[1].before;
      const page =
        before === undefined
          ? [
              { signature: "c1", blockTime: 500, err: null },
              { signature: "c2", blockTime: null, err: null },
            ]
          : before === "c2"
            ? [{ signature: "d1", blockTime: 300, err: null }]
            : [];
      return { json: { jsonrpc: "2.0", id: 1, result: page } };
    });
    const rpc = new SolanaRpc(server.url, { retry: noWait });
    const out = await rpc.signaturesUpTo(MAIN, 100, 1000, Number.POSITIVE_INFINITY);
    expect(out.list.map((s) => s.signature)).toEqual(["c1", "d1"]);
    expect(out.complete).toBe(true);
    expect(server.hits).toHaveLength(3);
  });
});
