// The signature window is half-open: fromSec is included, toSec is excluded.
import { afterEach, describe, expect, it } from "vitest";
import { SolanaRpc } from "../src/rpc";
import { type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };
const fromSec = 150;
const toSec = 400;

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("signature window bounds", () => {
  it("includes blockTime fromSec and toSec-1, and excludes blockTime toSec", async () => {
    server = await standIn((_url, body) => {
      const req = JSON.parse(body) as { params: [string, { before?: string }] };
      const before = req.params[1].before;
      const page =
        before === undefined
          ? [
              { signature: "at-to", blockTime: toSec, err: null },
              { signature: "at-to-minus-1", blockTime: toSec - 1, err: null },
              { signature: "at-from", blockTime: fromSec, err: null },
            ]
          : [];
      return { json: { jsonrpc: "2.0", id: 1, result: page } };
    });
    const rpc = new SolanaRpc(server.url, { retry: noWait });
    const sigs = await rpc.signatures(MAIN, fromSec, toSec);
    const names = sigs.map((s) => s.signature);
    expect(names).toContain("at-from");
    expect(names).toContain("at-to-minus-1");
    expect(names).not.toContain("at-to");
    expect(names).toEqual(["at-to-minus-1", "at-from"]);
  });
});
