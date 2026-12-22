// SolanaRpc.transaction must ask for jsonParsed transactions; the SOL-move reader depends on that shape.
import { afterEach, describe, expect, it } from "vitest";
import { SolanaRpc } from "../../src";
import { type StandIn, standIn } from "../stand-in";

const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };
let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("SolanaRpc.transaction request", () => {
  it("asks getTransaction for jsonParsed encoding at confirmed commitment", async () => {
    server = await standIn(() => ({ json: { jsonrpc: "2.0", id: 1, result: null } }));
    const rpc = new SolanaRpc(server.url, { retry: noWait });
    await rpc.transaction("sig1");

    expect(server.hits).toHaveLength(1);
    const req = JSON.parse(server.hits[0]?.body ?? "{}") as { method: string; params: unknown[] };
    expect(req.method).toBe("getTransaction");
    expect(req.params).toEqual([
      "sig1",
      { encoding: "jsonParsed", maxSupportedTransactionVersion: 0, commitment: "confirmed" },
    ]);
  }, 5000);
});
