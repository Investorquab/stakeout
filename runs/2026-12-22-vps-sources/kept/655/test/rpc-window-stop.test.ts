// Paging backwards must stop at the first page that reaches back before the window start.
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

describe("signature paging stops at the window start", () => {
  it("does not request a page after the one that reaches back before fromSec", async () => {
    // Window is [150, 400). Page 2 ends at blockTime 120, which is before 150, so paging must stop there.
    const pages: Record<string, unknown[]> = {
      "": [
        { signature: "s3", blockTime: 300, err: null },
        { signature: "s2", blockTime: 200, err: null },
      ],
      s2: [
        { signature: "s1", blockTime: 160, err: null },
        { signature: "s0", blockTime: 120, err: null },
      ],
      s0: [{ signature: "old", blockTime: 50, err: null }],
    };
    server = await standIn((_url, body) => {
      const req = JSON.parse(body) as { params: [string, { before?: string }] };
      const page = pages[req.params[1].before ?? ""] ?? [];
      return { json: { jsonrpc: "2.0", id: 1, result: page } };
    });
    const rpc = new SolanaRpc(server.url, { retry: noWait });
    const { list, complete } = await rpc.signaturesUpTo(MAIN, 150, 400, 100);

    expect(list.map((s) => s.signature)).toEqual(["s3", "s2", "s1"]);
    expect(complete).toBe(true);
    // Exactly the two pages up to the one crossing fromSec; the third page is never requested.
    expect(server.hits).toHaveLength(2);
    expect(rpc.calls).toBe(2);
    expect(server.hits.some((h) => h.body.includes('"before":"s0"'))).toBe(false);
  });
});
