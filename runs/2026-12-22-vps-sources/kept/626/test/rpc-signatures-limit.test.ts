// Boundary of signaturesUpTo: exactly `limit` in-window signatures is complete,
// one more is not. Guards the loop-top check against an off-by-one (`>` vs `>=`).
import { afterEach, describe, expect, it } from "vitest";
import { SolanaRpc } from "../src/rpc";
import { type StandIn, standIn } from "./stand-in";

const W = "MainWa11et1111111111111111111111111111111111";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

// Serves `inWindow` signatures (all with blockTime 300, inside [150, 400)) on the first
// page, then an empty page.
async function serve(inWindow: number): Promise<SolanaRpc> {
  server = await standIn((_url, body) => {
    const req = JSON.parse(body) as { params: [string, { before?: string }] };
    const before = req.params[1].before;
    const page =
      before === undefined
        ? Array.from({ length: inWindow }, (_, i) => ({
            signature: `s${i}`,
            blockTime: 300,
            err: null,
          }))
        : [];
    return { json: { jsonrpc: "2.0", id: 1, result: page } };
  });
  return new SolanaRpc(server.url, { retry: noWait });
}

describe("signaturesUpTo limit boundary", () => {
  it("reports complete when the window holds exactly limit signatures", async () => {
    const rpc = await serve(3);
    const res = await rpc.signaturesUpTo(W, 150, 400, 3);
    expect(res.complete).toBe(true);
    expect(res.list).toHaveLength(3);
  });

  it("reports incomplete when the window holds limit + 1 signatures", async () => {
    const rpc = await serve(4);
    const res = await rpc.signaturesUpTo(W, 150, 400, 3);
    expect(res.complete).toBe(false);
    expect(res.list).toHaveLength(3);
  });
});
