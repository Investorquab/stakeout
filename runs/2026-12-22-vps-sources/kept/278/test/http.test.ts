import { describe, expect, it } from "vitest";
import { type Fetch, postJson } from "../src/http";

const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

describe("postJson request headers", () => {
  it("sends JSON content-type and asks for a JSON accept header", async () => {
    let seenInit: RequestInit | undefined;
    const fetchFn: Fetch = async (_input, init) => {
      seenInit = init;
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    };
    const result = await postJson<{ ok: boolean }>(
      fetchFn,
      "https://example.test/rpc",
      { jsonrpc: "2.0", id: 1, method: "ping" },
      noWait,
    );
    expect(result).toEqual({ ok: true });
    expect(seenInit?.method).toBe("POST");
    const headers = seenInit?.headers as Record<string, string>;
    expect(headers.accept).toBe("application/json");
    expect(headers["content-type"]).toBe("application/json");
  });
});
