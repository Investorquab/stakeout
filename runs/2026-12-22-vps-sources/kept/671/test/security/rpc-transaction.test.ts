// SolanaRpc.transaction must return the parsed transaction the node sends back, and must
// request it with the jsonParsed encoding at confirmed commitment.
import { afterEach, describe, expect, it } from "vitest";
import { SolanaRpc, type ParsedTransaction } from "../../src";
import { type StandIn, standIn } from "../stand-in";

const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };
const SIG = "5sigTransactionSignatureForTest";
const parsed: ParsedTransaction = {
  blockTime: 1_700_000_000,
  meta: { err: null, innerInstructions: [] },
  transaction: {
    signatures: [SIG],
    message: {
      instructions: [
        {
          program: "system",
          programId: "11111111111111111111111111111111",
          parsed: { type: "transfer", info: { source: "A", destination: "B", lamports: "1000" } },
        },
      ],
    },
  },
};

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("SolanaRpc.transaction", () => {
  it("returns the parsed transaction and requests it with jsonParsed at confirmed commitment", async () => {
    server = await standIn(() => ({ json: { jsonrpc: "2.0", id: 1, result: parsed } }));
    const rpc = new SolanaRpc(server.url, { retry: noWait });

    const tx = await rpc.transaction(SIG);

    expect(tx).toEqual(parsed);
    expect(server.hits).toHaveLength(1);
    const req = JSON.parse(server.hits[0]?.body ?? "{}") as { method: string; params: unknown[] };
    expect(req.method).toBe("getTransaction");
    expect(req.params).toEqual([
      SIG,
      { encoding: "jsonParsed", maxSupportedTransactionVersion: 0, commitment: "confirmed" },
    ]);
  }, 5000);

  it("returns null when the node has no such transaction", async () => {
    server = await standIn(() => ({ json: { jsonrpc: "2.0", id: 1, result: null } }));
    const rpc = new SolanaRpc(server.url, { retry: noWait });

    await expect(rpc.transaction(SIG)).resolves.toBeNull();
  }, 5000);
});
