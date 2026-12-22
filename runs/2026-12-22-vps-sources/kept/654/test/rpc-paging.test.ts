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
  it("keeps paging while the last signature of a page is still inside the lower bound", async () => {
    const seen: Array<{ before?: string }> = [];
    server = await standIn((_url, body) => {
      const req = JSON.parse(body) as { params: [string, { before?: string }] };
      const before = req.params[1].before;
      seen.push({ before });
      // Page 1 ends on an in-window signature whose blockTime is still >= fromSec, so the walk must continue.
      // Page 2 holds more in-window signatures and ends below fromSec, which stops the walk.
      const page =
        before === undefined
          ? [
              { signature: "s3", blockTime: 500, err: null },
              { signature: "s2", blockTime: 300, err: null },
            ]
          : before === "s2"
            ? [
                { signature: "s1", blockTime: 200, err: null },
                { signature: "s0", blockTime: 100, err: null },
              ]
            : [];
      return { json: { jsonrpc: "2.0", id: 1, result: page } };
    });
    const rpc = new SolanaRpc(server.url, { retry: noWait });
    const sigs = await rpc.signatures(MAIN, 150, 400);

    expect(sigs.map((s) => s.signature)).toEqual(["s2", "s1"]);
    expect(rpc.calls).toBe(2);
    expect(seen).toEqual([{ before: undefined }, { before: "s2" }]);
  });
});
