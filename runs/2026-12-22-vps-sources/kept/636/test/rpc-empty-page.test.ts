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

describe("signature paging stops on an empty page", () => {
  it("resolves complete with an empty list when the first page is empty", async () => {
    server = await standIn(() => ({ json: { jsonrpc: "2.0", id: 1, result: [] } }));
    const rpc = new SolanaRpc(server.url, { retry: noWait });
    await expect(rpc.signaturesUpTo(MAIN, 0, 1000, 10)).resolves.toEqual({ list: [], complete: true });
    expect(rpc.calls).toBe(1);
  });

  it("stops at the empty page after a page with nothing in the window", async () => {
    server = await standIn((_url, body) => {
      const req = JSON.parse(body) as { params: [string, { before?: string }] };
      const before = req.params[1].before;
      const page =
        before === undefined
          ? [
              { signature: "s2", blockTime: 5000, err: null },
              { signature: "s1", blockTime: 4000, err: null },
            ]
          : [];
      return { json: { jsonrpc: "2.0", id: 1, result: page } };
    });
    const rpc = new SolanaRpc(server.url, { retry: noWait });
    await expect(rpc.signaturesUpTo(MAIN, 0, 1000, 10)).resolves.toEqual({ list: [], complete: true });
    expect(rpc.calls).toBe(2);
  });
});
