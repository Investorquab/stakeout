import { describe, expect, it } from "vitest";
import { type Fetch, getJson, HttpError, postJson, type RetryOptions } from "../src/http";

/** A fetch stand-in that always answers with the given status and counts its calls. */
function alwaysFails(status: number) {
  const calls: string[] = [];
  const fetchFn: Fetch = async (input) => {
    calls.push(input);
    return new Response("nope", { status });
  };
  return { calls, fetchFn };
}

/** Retry options with a sleep mock that records every wait. */
function retryWith(retries: number) {
  const waits: number[] = [];
  const retry: RetryOptions = {
    retries,
    baseDelayMs: 1,
    sleep: async (ms) => {
      waits.push(ms);
    },
  };
  return { waits, retry };
}

describe("retry budget on repeated failures", () => {
  it.each([429, 500, 503])("getJson on %i makes retries+1 requests, sleeps between them, then throws", async (status) => {
    const { calls, fetchFn } = alwaysFails(status);
    const { waits, retry } = retryWith(3);
    const err = (await getJson(fetchFn, "https://x/y", {}, retry).catch((e) => e)) as HttpError;
    expect(err).toBeInstanceOf(HttpError);
    expect(err.status).toBe(status);
    expect(calls).toHaveLength(4);
    // Waits double from the base delay and there is none after the final attempt.
    expect(waits).toEqual([1, 2, 4]);
  });

  it.each([429, 500])("postJson on %i makes retries+1 requests, sleeps between them, then throws", async (status) => {
    const { calls, fetchFn } = alwaysFails(status);
    const { waits, retry } = retryWith(2);
    const err = (await postJson(fetchFn, "https://x/rpc", { id: 1 }, retry).catch((e) => e)) as HttpError;
    expect(err).toBeInstanceOf(HttpError);
    expect(err.status).toBe(status);
    expect(calls).toHaveLength(3);
    expect(waits).toEqual([1, 2]);
  });

  it("with no retries allowed, makes one request and no wait before throwing", async () => {
    const { calls, fetchFn } = alwaysFails(429);
    const { waits, retry } = retryWith(0);
    await expect(getJson(fetchFn, "https://x/y", {}, retry)).rejects.toBeInstanceOf(HttpError);
    expect(calls).toHaveLength(1);
    expect(waits).toEqual([]);
  });

  it("does not retry a non-retryable status at all", async () => {
    const { calls, fetchFn } = alwaysFails(400);
    const { waits, retry } = retryWith(3);
    await expect(getJson(fetchFn, "https://x/y", {}, retry)).rejects.toBeInstanceOf(HttpError);
    expect(calls).toHaveLength(1);
    expect(waits).toEqual([]);
  });
});
