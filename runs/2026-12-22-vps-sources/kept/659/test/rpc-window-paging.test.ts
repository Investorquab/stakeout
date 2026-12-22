// The signature walk must keep paging backwards while a page still reaches back to the window's
// start, and stop once a page falls entirely before it.
import { afterEach, describe, expect, it } from "vitest";
import { SolanaRpc } from "../src/rpc";
import { type StandIn, standIn } from "./stand-in";

const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };
const W = "MainWa11et1111111111111111111111111111111111";
const FROM = 1000;
const TO = 2000;

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

type Sig = { signature: string; blockTime: number; err: null };

describe("signature paging stops only once a page is entirely before the window", () => {
  it("reads the next page while the last signature of a page is still inside the window", async () => {
    // keyed by the `before` cursor the request carried (none for the first page)
    const pages: Record<string, Sig[]> = {
      // page 1: all in the window; its last signature (p1b) is still in the window
      __first__: [
        { signature: "p1a", blockTime: 1500, err: null },
        { signature: "p1b", blockTime: 1200, err: null },
      ],
      // page 2 (before p1b): an in-window signature, and its last one is still in the window
      p1b: [
        { signature: "p2a", blockTime: 1100, err: null },
        { signature: "p2b", blockTime: 1050, err: null },
      ],
      // page 3 (before p2b): entirely before the window, so the walk must stop here
      p2b: [{ signature: "p3a", blockTime: 900, err: null }],
    };
    server = await standIn((_url, body) => {
      const req = JSON.parse(body) as { params: [string, { before?: string }] };
      const key = req.params[1].before ?? "__first__";
      return { json: { jsonrpc: "2.0", id: 1, result: pages[key] ?? [] } };
    });
    const rpc = new SolanaRpc(server.url, { retry: noWait });

    const sigs = await rpc.signatures(W, FROM, TO);

    expect(sigs.map((s) => s.signature)).toEqual(["p1a", "p1b", "p2a", "p2b"]);
    expect(rpc.calls).toBe(3);
    expect(server.hits).toHaveLength(3);
    expect(JSON.parse(server.hits[1]?.body ?? "{}").params[1].before).toBe("p1b");
    expect(JSON.parse(server.hits[2]?.body ?? "{}").params[1].before).toBe("p2b");
  });
});
