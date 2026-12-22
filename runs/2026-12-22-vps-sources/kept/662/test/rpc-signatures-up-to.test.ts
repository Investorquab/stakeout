import { afterEach, describe, expect, it } from "vitest";
import { SolanaRpc } from "../src/rpc";
import { type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const noWait = { retries: 3, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

// One page of two in-window signatures, then an empty page to end the walk.
const twoMatches = (_url: URL, body: string) => {
  const req = JSON.parse(body) as { params: [string, { before?: string }] };
  const page =
    req.params[1].before === undefined
      ? [
          { signature: "s2", blockTime: 300, err: null },
          { signature: "s1", blockTime: 200, err: null },
        ]
      : [];
  return { json: { jsonrpc: "2.0", id: 1, result: page } };
};

describe("SolanaRpc.signaturesUpTo completeness", () => {
  it("reports complete when the window holds fewer signatures than the limit", async () => {
    server = await standIn(twoMatches);
    const rpc = new SolanaRpc(server.url, { retry: noWait });
    const result = await rpc.signaturesUpTo(MAIN, 150, 400, 10);
    expect(result.list.map((s) => s.signature)).toEqual(["s2", "s1"]);
    expect(result.complete).toBe(true);
  });

  it("reports incomplete and slices to the limit when the window holds more", async () => {
    server = await standIn(twoMatches);
    const rpc = new SolanaRpc(server.url, { retry: noWait });
    const result = await rpc.signaturesUpTo(MAIN, 150, 400, 1);
    expect(result.list.map((s) => s.signature)).toEqual(["s2"]);
    expect(result.complete).toBe(false);
  });
});
