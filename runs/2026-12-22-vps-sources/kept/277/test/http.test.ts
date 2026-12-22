import { describe, expect, it } from "vitest";
import { type Fetch, postJson } from "../src/http";

const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

describe("postJson request headers", () => {
  it("sends content-type and accept as application/json", async () => {
    let seen: RequestInit | undefined;
    const fetchFn: Fetch = async (_input, init) => {
      seen = init;
      return new Response(JSON.stringify({ result: 1 }), { status: 200 });
    };
    const out = await postJson<{ result: number }>(fetchFn, "https://rpc.example/x", { a: 1 }, noWait);
    expect(out).toEqual({ result: 1 });
    expect(seen?.method).toBe("POST");
    const headers = seen?.headers as Record<string, string>;
    expect(headers["content-type"]).toBe("application/json");
    expect(headers.accept).toBe("application/json");
    expect(seen?.body).toBe(JSON.stringify({ a: 1 }));
  });
});
