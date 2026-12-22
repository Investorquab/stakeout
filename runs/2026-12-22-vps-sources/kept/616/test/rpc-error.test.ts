import { describe, expect, it } from "vitest";
import type { Fetch } from "../src/http";
import { RpcError, SolanaRpc } from "../src/rpc";

const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

describe("JSON-RPC errors", () => {
  it("rejects with an RpcError naming the method when the node returns an error", async () => {
    const fetchFn: Fetch = async () =>
      new Response(
        JSON.stringify({ jsonrpc: "2.0", id: 1, error: { code: -32000, message: "boom" } }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    const rpc = new SolanaRpc("http://rpc.invalid", { fetch: fetchFn, retry: noWait });
    const err = await rpc
      .call("getSignaturesForAddress", ["Addr", { limit: 1000 }])
      .then(
        () => undefined,
        (e: unknown) => e,
      );
    expect(err).toBeInstanceOf(RpcError);
    expect((err as Error).message).toContain("getSignaturesForAddress");
    expect((err as Error).message).toContain("boom");
  });
});
