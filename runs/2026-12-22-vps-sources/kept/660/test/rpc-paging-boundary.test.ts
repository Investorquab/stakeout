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

describe("signature paging at the window boundary", () => {
  it("keeps paging when page 1 ends exactly at fromSec", async () => {
    server = await standIn((_url, body) => {
      const req = JSON.parse(body) as { params: [string, { before?: string }] };
      const before = req.params[1].before;
      const page =
        before === undefined
          ? [
              { signature: "s3", blockTime: 300, err: null },
              { signature: "s2", blockTime: 200, err: null },
            ]
          : before === "s2"
            ? [
                { signature: "s2b", blockTime: 200, err: null },
                { signature: "s1", blockTime: 100, err: null },
              ]
            : [];
      return { json: { jsonrpc: "2.0", id: 1, result: page } };
    });
    const rpc = new SolanaRpc(server.url, { retry: noWait });
    const sigs = await rpc.signatures(MAIN, 200, 400);

    expect(sigs.map((s) => s.signature)).toEqual(["s3", "s2", "s2b"]);
    expect(rpc.calls).toBe(2);
    const second = JSON.parse(server.hits[1]?.body ?? "{}") as {
      params: [string, { before?: string }];
    };
    expect(second.params[1].before).toBe("s2");
  });
});
