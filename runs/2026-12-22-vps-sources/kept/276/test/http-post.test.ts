import { describe, expect, it } from "vitest";
import { type Fetch, postJson } from "../src/http";

const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

describe("postJson request headers", () => {
  it("sends a JSON POST carrying content-type and accept headers", async () => {
    const calls: { url: string; init?: RequestInit }[] = [];
    const fetchFn: Fetch = async (url, init) => {
      calls.push({ url, init });
      return new Response(JSON.stringify({ result: 1 }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    };

    const out = await postJson<{ result: number }>(
      fetchFn,
      "https://rpc.example/x",
      { jsonrpc: "2.0", id: 1 },
      noWait,
    );

    expect(out).toEqual({ result: 1 });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://rpc.example/x");
    const init = calls[0]?.init;
    expect(init?.method).toBe("POST");
    expect(init?.body).toBe(JSON.stringify({ jsonrpc: "2.0", id: 1 }));
    const headers = new Headers(init?.headers);
    expect(headers.get("content-type")).toBe("application/json");
    expect(headers.get("accept")).toBe("application/json");
  });
});
