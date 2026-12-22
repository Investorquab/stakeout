import { describe, expect, it } from "vitest";
import { HttpError } from "../src/http";
import { SolanaRpc } from "../src/rpc";

const URL_ = "http://rpc.test";

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("SolanaRpc retry policy", () => {
  it("retries a transient 500 with the default policy when no retry option is given", async () => {
    let calls = 0;
    const fetchFn = async () => {
      calls++;
      return calls === 1
        ? jsonResponse(500, { error: "try later" })
        : jsonResponse(200, { jsonrpc: "2.0", id: 1, result: 42 });
    };
    const rpc = new SolanaRpc(URL_, { fetch: fetchFn });
    await expect(rpc.call<number>("getSlot", [])).resolves.toBe(42);
    expect(calls).toBe(2);
  }, 10_000);

  it("honours a custom retry policy: exactly retries + 1 attempts, then fails", async () => {
    let calls = 0;
    const fetchFn = async () => {
      calls++;
      return jsonResponse(429, { error: "slow down" });
    };
    const rpc = new SolanaRpc(URL_, {
      fetch: fetchFn,
      retry: { retries: 2, baseDelayMs: 1, sleep: async () => {} },
    });
    await expect(rpc.call("getSlot", [])).rejects.toBeInstanceOf(HttpError);
    expect(calls).toBe(3);
  }, 3_000);
});
