import { describe, expect, it } from "vitest";
import { type Fetch, HttpError, postJson } from "../src/http";

const noWait = { retries: 3, baseDelayMs: 1, sleep: async () => {} };
const URL = "https://rpc.example/solana";

/** A stub fetch that answers each call with the next queued response. */
function queued(responses: Response[]): { fetch: Fetch; calls: number } {
  const state = { fetch: undefined as unknown as Fetch, calls: 0 };
  state.fetch = async () => {
    const res = responses[state.calls];
    state.calls++;
    if (!res) throw new Error("unexpected extra fetch call");
    return res;
  };
  return state;
}

describe("postJson retry rules", () => {
  it("retries a 503 and resolves to the success body from the second try", async () => {
    const stub = queued([
      new Response(JSON.stringify({ error: "unavailable" }), {
        status: 503,
        headers: { "content-type": "application/json" },
      }),
      new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, result: 42 }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    ]);
    const result = await postJson<{ result: number }>(stub.fetch, URL, { method: "ping" }, noWait);
    expect(result).toEqual({ jsonrpc: "2.0", id: 1, result: 42 });
    expect(stub.calls).toBe(2);
  });

  it("retries a 429 and resolves to the success body from the second try", async () => {
    const stub = queued([
      new Response(JSON.stringify({ error: "slow down" }), { status: 429 }),
      new Response(JSON.stringify({ ok: true }), { status: 200 }),
    ]);
    await expect(postJson(stub.fetch, URL, {}, noWait)).resolves.toEqual({ ok: true });
    expect(stub.calls).toBe(2);
  });

  it("rejects a 400 with HttpError carrying the status, without retrying", async () => {
    const stub = queued([
      new Response(JSON.stringify({ error: "bad request" }), { status: 400 }),
      new Response(JSON.stringify({ ok: true }), { status: 200 }),
    ]);
    const err = await postJson(stub.fetch, URL, {}, noWait).then(
      () => undefined,
      (e: unknown) => e,
    );
    expect(err).toBeInstanceOf(HttpError);
    expect((err as HttpError).status).toBe(400);
    expect((err as HttpError).body).toContain("bad request");
    expect(stub.calls).toBe(1);
  });
});
