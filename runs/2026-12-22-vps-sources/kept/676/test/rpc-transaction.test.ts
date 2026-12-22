import { afterEach, describe, expect, it } from "vitest";
import { SolanaRpc } from "../src/rpc";
import { type StandIn, standIn } from "./stand-in";

const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };
const SIG = "5VERv8NMhwQ8dZqXy1ZbTw8yKk4xq9mQe1mD2s7sXy1ZbTw8yKk4xq9mQe1mD2s7sXy1ZbTw8yKk4xq9mQe1m";

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("SolanaRpc.transaction", () => {
  it("requests getTransaction with jsonParsed encoding and the confirmed commitment", async () => {
    server = await standIn(() => ({ json: { jsonrpc: "2.0", id: 1, result: null } }));
    const rpc = new SolanaRpc(server.url, { retry: noWait });

    await rpc.transaction(SIG);

    expect(server.hits).toHaveLength(1);
    const req = JSON.parse(server.hits[0]?.body ?? "{}") as { method: string; params: unknown[] };
    expect(req.method).toBe("getTransaction");
    expect(req.params).toEqual([
      SIG,
      { encoding: "jsonParsed", maxSupportedTransactionVersion: 0, commitment: "confirmed" },
    ]);
    expect((req.params[1] as { commitment: unknown }).commitment).toBe("confirmed");
  });
});
