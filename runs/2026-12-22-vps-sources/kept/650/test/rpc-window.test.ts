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

describe("signature window bounds", () => {
  it("excludes signatures at or after the window end and keeps only in-window ones", async () => {
    server = await standIn((_url, body) => {
      const req = JSON.parse(body) as { params: [string, { before?: string }] };
      const before = req.params[1].before;
      const page =
        before === undefined
          ? [
              { signature: "after", blockTime: 501, err: null },
              { signature: "atEnd", blockTime: 400, err: null },
              { signature: "inside", blockTime: 300, err: null },
            ]
          : before === "inside"
            ? [{ signature: "before", blockTime: 100, err: null }]
            : [];
      return { json: { jsonrpc: "2.0", id: 1, result: page } };
    });
    const rpc = new SolanaRpc(server.url, { retry: noWait });
    const sigs = await rpc.signatures(MAIN, 150, 400);
    expect(sigs.map((s) => s.signature)).toEqual(["inside"]);
  });
});
