import { describe, expect, it } from "vitest";
import { type Fetch } from "../src/http";
import { SolanaRpc } from "../src/rpc";

const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

describe("SolanaRpc JSON-RPC request ids", () => {
  it("numbers successive calls 1, 2, 3 in the request bodies", async () => {
    const bodies: Array<{ id: unknown; method: string }> = [];
    const fetchSpy: Fetch = async (_url, init) => {
      const body = JSON.parse(String(init?.body)) as { id: unknown; method: string };
      bodies.push(body);
      return new Response(JSON.stringify({ jsonrpc: "2.0", id: body.id, result: null }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    };
    const rpc = new SolanaRpc("http://rpc.invalid", { fetch: fetchSpy, retry: noWait });

    await rpc.call("getSlot", []);
    await rpc.call("getSlot", []);
    await rpc.call("getSlot", []);

    expect(bodies.map((b) => b.id)).toEqual([1, 2, 3]);
    expect(rpc.calls).toBe(3);
  });
});
