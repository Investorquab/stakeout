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

// Serves one page of signatures, then an exhausted pager, so every case sees the full history.
function pager(pages: Record<string, Array<{ signature: string; blockTime: number | null; err: unknown }>>) {
  return standIn((_url, body) => {
    const req = JSON.parse(body) as { params: [string, { before?: string }] };
    const before = req.params[1].before ?? "";
    return { json: { jsonrpc: "2.0", id: 1, result: pages[before] ?? [] } };
  });
}

describe("signaturesUpTo limit boundary", () => {
  it("reports complete when the window holds exactly limit signatures and the pager is exhausted", async () => {
    server = await pager({
      "": [
        { signature: "s2", blockTime: 300, err: null },
        { signature: "s1", blockTime: 200, err: null },
      ],
    });
    const rpc = new SolanaRpc(server.url, { retry: noWait });
    const res = await rpc.signaturesUpTo(MAIN, 150, 400, 2);
    expect(res.complete).toBe(true);
    expect(res.list).toHaveLength(2);
    expect(res.list.map((s) => s.signature)).toEqual(["s2", "s1"]);
  });

  it("reports incomplete when the window holds limit plus one signatures", async () => {
    server = await pager({
      "": [
        { signature: "s3", blockTime: 300, err: null },
        { signature: "s2", blockTime: 200, err: null },
        { signature: "s1", blockTime: 180, err: null },
      ],
    });
    const rpc = new SolanaRpc(server.url, { retry: noWait });
    const res = await rpc.signaturesUpTo(MAIN, 150, 400, 2);
    expect(res.complete).toBe(false);
    expect(res.list).toHaveLength(2);
    expect(res.list.map((s) => s.signature)).toEqual(["s3", "s2"]);
  });
});
