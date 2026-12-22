// signaturesUpTo must cap its result at `limit` even when one page overshoots it.
import { afterEach, describe, expect, it } from "vitest";
import { SolanaRpc } from "../src";
import { type StandIn, standIn } from "./stand-in";

const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };
const W = "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU";
let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("signaturesUpTo limit", () => {
  it("returns exactly the newest `limit` in-window signatures when one page overshoots", async () => {
    server = await standIn((_url, body) => {
      const req = JSON.parse(body) as { method: string };
      if (req.method !== "getSignaturesForAddress") {
        return { json: { jsonrpc: "2.0", id: 1, result: null } };
      }
      // One busy page: 1000 successful signatures, all inside [fromSec, toSec), newest first.
      const sigs = Array.from({ length: 1000 }, (_, i) => ({
        signature: `s${i}`,
        blockTime: 2_000 - i,
        err: null,
      }));
      return { json: { jsonrpc: "2.0", id: 1, result: sigs } };
    });
    const rpc = new SolanaRpc(server.url, { retry: noWait });
    const result = await rpc.signaturesUpTo(W, 0, 10_000, 5);
    expect(result.list).toHaveLength(5);
    expect(result.list.map((s) => s.signature)).toEqual(["s0", "s1", "s2", "s3", "s4"]);
    expect(result.complete).toBe(false);
  }, 5000);
});
