// The transaction lookup must call the RPC method "getTransaction" with jsonParsed options.
import { afterEach, describe, expect, it } from "vitest";
import { SolanaRpc } from "../../src";
import { type StandIn, standIn } from "../stand-in";

const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };
let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("SolanaRpc.transaction", () => {
  it("sends getTransaction with the signature and jsonParsed options", async () => {
    server = await standIn(() => ({ json: { jsonrpc: "2.0", id: 1, result: null } }));
    const rpc = new SolanaRpc(server.url, { retry: noWait });
    const sig = "5sigExampleSignature";
    await expect(rpc.transaction(sig)).resolves.toBeNull();
    expect(server.hits).toHaveLength(1);
    const req = JSON.parse(server.hits[0]?.body ?? "{}") as { method: string; params: unknown[] };
    expect(req.method).toBe("getTransaction");
    expect(req.params).toEqual([
      sig,
      { encoding: "jsonParsed", maxSupportedTransactionVersion: 0, commitment: "confirmed" },
    ]);
  }, 5000);
});
