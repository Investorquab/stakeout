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

describe("SOL signature window boundaries", () => {
  it("includes a signature at exactly fromSec and excludes one just below it", async () => {
    server = await standIn((_url, body) => {
      const req = JSON.parse(body) as { params: [string, { before?: string }] };
      const page =
        req.params[1].before === undefined
          ? [
              { signature: "atFrom", blockTime: 200, err: null },
              { signature: "justBelow", blockTime: 199, err: null },
            ]
          : [];
      return { json: { jsonrpc: "2.0", id: 1, result: page } };
    });
    const rpc = new SolanaRpc(server.url, { retry: noWait });
    const sigs = await rpc.signatures(MAIN, 200, 400);
    expect(sigs.map((s) => s.signature)).toEqual(["atFrom"]);
  });
});
