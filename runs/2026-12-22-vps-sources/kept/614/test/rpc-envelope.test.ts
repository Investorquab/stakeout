import { describe, expect, it } from "vitest";
import { SolanaRpc } from "../src/rpc";

const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

interface Sent {
  url: string;
  body: { jsonrpc?: unknown; id?: unknown; method?: unknown; params?: unknown };
}

function fakeRpc(result: unknown) {
  const sent: Sent[] = [];
  const fetch = async (url: string, init?: RequestInit): Promise<Response> => {
    sent.push({ url, body: JSON.parse(String(init?.body)) as Sent["body"] });
    return new Response(JSON.stringify({ jsonrpc: "2.0", id: sent.length, result }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  };
  const rpc = new SolanaRpc("https://rpc.example", { fetch, retry: noWait });
  return { rpc, sent };
}

describe("SolanaRpc JSON-RPC envelope", () => {
  it("posts a JSON-RPC 2.0 request with method, incrementing id and params", async () => {
    const { rpc, sent } = fakeRpc(42);
    const params = [{ commitment: "confirmed" }];

    await expect(rpc.call<number>("getSlot", params)).resolves.toBe(42);
    await rpc.call<number>("getBlockHeight", []);

    expect(sent).toHaveLength(2);
    expect(sent[0]?.url).toBe("https://rpc.example");
    expect(sent[0]?.body.jsonrpc).toBe("2.0");
    expect(sent[0]?.body.id).toBe(1);
    expect(sent[0]?.body.method).toBe("getSlot");
    expect(sent[0]?.body.params).toEqual(params);

    expect(sent[1]?.body.jsonrpc).toBe("2.0");
    expect(sent[1]?.body.id).toBe(2);
    expect(sent[1]?.body.method).toBe("getBlockHeight");
    expect(sent[1]?.body.params).toEqual([]);
  });

  it("sends the jsonrpc version on the paging calls used for signatures", async () => {
    const { rpc, sent } = fakeRpc([]);

    await rpc.signatures("MainWa11et1111111111111111111111111111111111", 0, 100);

    expect(sent.length).toBeGreaterThan(0);
    for (const req of sent) {
      expect(req.body.jsonrpc).toBe("2.0");
      expect(req.body.method).toBe("getSignaturesForAddress");
    }
  });
});
