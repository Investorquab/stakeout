import { afterEach, describe, expect, it } from "vitest";
import { type SignatureInfo, SolanaRpc } from "../src/rpc";
import { type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const noWait = { retries: 3, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

// One RPC page, newest first, followed by an empty page once the cursor reaches its last signature.
async function rpcWithPage(page: SignatureInfo[]): Promise<SolanaRpc> {
  server = await standIn((_url, body) => {
    const req = JSON.parse(body) as { params: [string, { before?: string }] };
    const before = req.params[1].before;
    const result = before === undefined ? page : [];
    return { json: { jsonrpc: "2.0", id: 1, result } };
  });
  return new SolanaRpc(server.url, { retry: noWait });
}

const ok = (signature: string, blockTime: number): SignatureInfo => ({ signature, blockTime, err: null });

describe("signaturesUpTo window limit", () => {
  // Window is [150, 400). The page ends below the window, so the walk stops after this page.
  it("returns everything and complete=true when the window holds fewer than the limit", async () => {
    const rpc = await rpcWithPage([ok("s4", 350), ok("s3", 300), ok("s2", 100)]);
    const r = await rpc.signaturesUpTo(MAIN, 150, 400, 5);
    expect(r.complete).toBe(true);
    expect(r.list.map((s) => s.signature)).toEqual(["s4", "s3"]);
  });

  it("returns complete=true when the window holds exactly the limit", async () => {
    const rpc = await rpcWithPage([ok("s4", 350), ok("s3", 300), ok("s2", 100)]);
    const r = await rpc.signaturesUpTo(MAIN, 150, 400, 2);
    expect(r.complete).toBe(true);
    expect(r.list.map((s) => s.signature)).toEqual(["s4", "s3"]);
  });

  it("returns exactly the first limit entries and complete=false when the window holds more", async () => {
    const rpc = await rpcWithPage([
      ok("s5", 390),
      ok("s4", 350),
      ok("s3", 300),
      ok("s2", 100),
    ]);
    const r = await rpc.signaturesUpTo(MAIN, 150, 400, 2);
    expect(r.complete).toBe(false);
    expect(r.list).toHaveLength(2);
    expect(r.list.map((s) => s.signature)).toEqual(["s5", "s4"]);
  });
});
