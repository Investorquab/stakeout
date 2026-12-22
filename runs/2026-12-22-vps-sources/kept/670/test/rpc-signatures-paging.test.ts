import { afterEach, describe, expect, it } from "vitest";
import { SolanaRpc } from "../src/rpc";
import { type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const noWait = { retries: 3, baseDelayMs: 1, sleep: async () => {} };

type Row = { signature: string; blockTime: number | null; err: unknown };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

/** Serves one page per `before` cursor; the first request uses the key "first". Missing keys return an empty page. */
async function serveSignatures(pages: Record<string, Row[]>): Promise<SolanaRpc> {
  server = await standIn((_url, body) => {
    const req = JSON.parse(body) as { params: [string, { before?: string }] };
    const page = pages[req.params[1].before ?? "first"] ?? [];
    return { json: { jsonrpc: "2.0", id: 1, result: page } };
  });
  return new SolanaRpc(server.url, { retry: noWait });
}

describe("signaturesUpTo paging", () => {
  it("reports complete when paging ends at the window start with fewer matches than limit", async () => {
    const rpc = await serveSignatures({
      first: [
        { signature: "s3", blockTime: 300, err: null },
        { signature: "s2", blockTime: 250, err: null },
      ],
      s2: [{ signature: "s1", blockTime: 100, err: null }],
    });
    const res = await rpc.signaturesUpTo(MAIN, 150, 400, 10);
    expect(res.complete).toBe(true);
    expect(res.list.map((s) => s.signature)).toEqual(["s3", "s2"]);
  });

  it("reports complete when history ends with fewer matches than limit", async () => {
    const rpc = await serveSignatures({
      first: [
        { signature: "s3", blockTime: 300, err: null },
        { signature: "s2", blockTime: 200, err: { fail: 1 } },
      ],
      s2: [],
    });
    const res = await rpc.signaturesUpTo(MAIN, 150, 400, 10);
    expect(res.complete).toBe(true);
    expect(res.list.map((s) => s.signature)).toEqual(["s3"]);
  });

  it("reports complete when the window holds exactly limit matches", async () => {
    const rpc = await serveSignatures({
      first: [
        { signature: "s3", blockTime: 300, err: null },
        { signature: "s2", blockTime: 250, err: null },
      ],
      s2: [],
    });
    const res = await rpc.signaturesUpTo(MAIN, 150, 400, 2);
    expect(res.complete).toBe(true);
    expect(res.list.map((s) => s.signature)).toEqual(["s3", "s2"]);
  });

  it("reports incomplete and truncates to limit when the window holds more matches", async () => {
    const rpc = await serveSignatures({
      first: [
        { signature: "s3", blockTime: 300, err: null },
        { signature: "s2", blockTime: 250, err: null },
      ],
      s2: [],
    });
    const res = await rpc.signaturesUpTo(MAIN, 150, 400, 1);
    expect(res.complete).toBe(false);
    expect(res.list.map((s) => s.signature)).toEqual(["s3"]);
  });
});
