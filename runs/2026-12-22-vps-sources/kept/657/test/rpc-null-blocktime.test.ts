import { afterEach, describe, expect, it } from "vitest";
import { SolanaRpc } from "../src/rpc";
import { type StandIn, standIn } from "./stand-in";

const ADDR = "MainWa11et1111111111111111111111111111111111";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("signature paging past entries without a block time", () => {
  it("keeps paging when a page ends with a null blockTime and returns in-window signatures beyond it", async () => {
    server = await standIn((_url, body) => {
      const req = JSON.parse(body) as { params: [string, { before?: string }] };
      const before = req.params[1].before;
      const page =
        before === undefined
          ? [
              { signature: "s2", blockTime: 300, err: null },
              { signature: "s1", blockTime: null, err: null },
            ]
          : before === "s1"
            ? [{ signature: "s0", blockTime: 200, err: null }]
            : [];
      return { json: { jsonrpc: "2.0", id: 1, result: page } };
    });
    const rpc = new SolanaRpc(server.url, { retry: noWait });
    const sigs = await rpc.signatures(ADDR, 150, 400);

    expect(sigs.map((s) => s.signature)).toEqual(["s2", "s0"]);
    const befores = server.hits.map(
      (h) => (JSON.parse(h.body) as { params: [string, { before?: string }] }).params[1].before,
    );
    expect(befores).toContain("s1");
  });
});
