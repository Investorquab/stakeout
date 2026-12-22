import { afterEach, describe, expect, it } from "vitest";
import { SolanaRpc } from "../src/rpc";
import { type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const noWait = { retries: 3, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("signaturesUpTo limit", () => {
  it("keeps only the first `limit` in-window signatures and reports the result incomplete", async () => {
    // One page holds five in-window signatures (newest first) and ends with an
    // older one, so the loop stops right after the page that overflows `limit`.
    server = await standIn(() => ({
      json: {
        jsonrpc: "2.0",
        id: 1,
        result: [
          { signature: "s5", blockTime: 390, err: null },
          { signature: "s4", blockTime: 380, err: null },
          { signature: "s3", blockTime: 300, err: null },
          { signature: "s2", blockTime: 250, err: null },
          { signature: "s1", blockTime: 100, err: null },
        ],
      },
    }));
    const rpc = new SolanaRpc(server.url, { retry: noWait });
    const res = await rpc.signaturesUpTo(MAIN, 150, 400, 2);
    expect(res.list).toHaveLength(2);
    expect(res.list.map((s) => s.signature)).toEqual(["s5", "s4"]);
    expect(res.complete).toBe(false);
  });
});
