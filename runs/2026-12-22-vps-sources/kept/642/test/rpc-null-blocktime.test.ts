import { afterEach, describe, expect, it } from "vitest";
import { SolanaRpc } from "../src/rpc";
import { type StandIn, standIn } from "./stand-in";

const W = "MainWa11et1111111111111111111111111111111111";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("signatures with unknown block time", () => {
  it("drops a signature whose blockTime is null and keeps a normal in-window one", async () => {
    server = await standIn((_url, body) => {
      const req = JSON.parse(body) as { params: [string, { before?: string }] };
      const page =
        req.params[1].before === undefined
          ? [
              { signature: "unknownTime", blockTime: null, err: null },
              { signature: "inWindow", blockTime: 500, err: null },
            ]
          : [];
      return { json: { jsonrpc: "2.0", id: 1, result: page } };
    });
    const rpc = new SolanaRpc(server.url, { retry: noWait });
    const sigs = await rpc.signatures(W, 0, 1000);
    expect(sigs.map((s) => s.signature)).toEqual(["inWindow"]);
  });
});
