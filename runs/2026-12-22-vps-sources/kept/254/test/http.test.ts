import { describe, expect, it } from "vitest";
import { type Fetch, getJson, HttpError, type RetryOptions } from "../src/http";

function retryWithSpy(retries: number) {
  const sleeps: number[] = [];
  const retry: RetryOptions = {
    retries,
    baseDelayMs: 1,
    sleep: async (ms) => {
      sleeps.push(ms);
    },
  };
  return { retry, sleeps };
}

describe("getJson does not retry non-retryable HTTP errors", () => {
  it("throws HttpError 404 on the first response without sleeping or refetching", async () => {
    const { retry, sleeps } = retryWithSpy(3);
    let calls = 0;
    const fetchFn: Fetch = async () => {
      calls++;
      // A second call would succeed, so a wrongly retried 404 resolves instead of rejecting.
      if (calls > 1) return new Response(JSON.stringify({ ok: true }), { status: 200 });
      return new Response("not found body", { status: 404 });
    };

    const err = await getJson(fetchFn, "https://api.example/x", {}, retry).then(
      () => undefined,
      (e: unknown) => e,
    );

    expect(err).toBeInstanceOf(HttpError);
    expect((err as HttpError).status).toBe(404);
    expect((err as HttpError).body).toBe("not found body");
    expect(calls).toBe(1);
    expect(sleeps).toHaveLength(0);
  });

  it("throws HttpError 400 on the first response without sleeping or refetching", async () => {
    const { retry, sleeps } = retryWithSpy(3);
    let calls = 0;
    const fetchFn: Fetch = async () => {
      calls++;
      if (calls > 1) return new Response(JSON.stringify({ ok: true }), { status: 200 });
      return new Response("bad request", { status: 400 });
    };

    const err = await getJson(fetchFn, "https://api.example/x", {}, retry).then(
      () => undefined,
      (e: unknown) => e,
    );

    expect(err).toBeInstanceOf(HttpError);
    expect((err as HttpError).status).toBe(400);
    expect(calls).toBe(1);
    expect(sleeps).toHaveLength(0);
  });
});
