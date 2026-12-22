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
  it("does not request a page past the window once its last signature is older than fromSec", async () => {
    server = await standIn((_url, body) => {
      const req = JSON.parse(body) as { method: string; params: [string, { before?: string }] };
      if (req.method !== "getSignaturesForAddress") {
        return { json: { jsonrpc: "2.0", id: 1, result: null } };
      }
      const before = req.params[1].before;
      const page =
        before === undefined
          ? [
              { signature: "s3", blockTime: 300, err: null },
              { signature: "s2", blockTime: 200, err: null },
              { signature: "s1", blockTime: 100, err: null },
            ]
          : before === "s1"
            ? [{ signature: "s0", blockTime: 50, err: null }]
            : [];
      return { json: { jsonrpc: "2.0", id: 1, result: page } };
    });
    const rpc = new SolanaRpc(server.url, { retry: noWait });
    const res = await rpc.signaturesUpTo(MAIN, 150, 400, 100);

    const pageRequests = server.hits.filter(
      (h) => (JSON.parse(h.body) as { method: string }).method === "getSignaturesForAddress",
    );
    expect(pageRequests).toHaveLength(1);
    expect(rpc.calls).toBe(1);
    expect(res.list.map((s) => s.signature)).toEqual(["s3", "s2"]);
    expect(res.list.every((s) => (s.blockTime ?? 0) >= 150 && (s.blockTime ?? 0) < 400)).toBe(true);
    expect(res.complete).toBe(true);
  });
});
