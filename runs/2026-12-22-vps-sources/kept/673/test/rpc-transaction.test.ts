// transaction() must ask getTransaction for jsonParsed, version 0 and confirmed commitment.
import { afterEach, describe, expect, it } from "vitest";
import { SolanaRpc } from "../src/rpc";
import { type StandIn, standIn } from "./stand-in";

const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };
let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("SolanaRpc.transaction", () => {
  it("sends getTransaction with the signature and the parsed-view options", async () => {
    server = await standIn((_url, body) => {
      const req = JSON.parse(body) as { id: number };
      return { json: { jsonrpc: "2.0", id: req.id, result: null } };
    });
    const rpc = new SolanaRpc(server.url, { retry: noWait });
    await rpc.transaction("sig1");
    expect(server.hits).toHaveLength(1);
    const req = JSON.parse(server.hits[0]?.body ?? "{}") as { method: string; params: unknown[] };
    expect(req.method).toBe("getTransaction");
    expect(req.params).toEqual([
      "sig1",
      { encoding: "jsonParsed", maxSupportedTransactionVersion: 0, commitment: "confirmed" },
    ]);
  });
});
