import { describe, expect, it } from "vitest";
import { type Fetch, getJson, HttpError } from "../src/http";

const noWait = { retries: 2, baseDelayMs: 1, sleep: async () => {} };

describe("getJson retry cap", () => {
  it("gives up after retries+1 attempts on a persistent 500 and rejects with HttpError", async () => {
    let calls = 0;
    const fetchFn: Fetch = async () => {
      calls++;
      // Runaway guard: a mutant that never stops retrying fails here instead of hanging.
      if (calls > 10) throw new Error("runaway retries");
      return new Response("boom", { status: 500 });
    };

    const err = await getJson(fetchFn, "https://example.test/v1/data", {}, noWait).catch((e: unknown) => e);

    expect(err).toBeInstanceOf(HttpError);
    expect((err as HttpError).status).toBe(500);
    expect(calls).toBe(noWait.retries + 1);
  }, 5_000);

  it("gives up after retries+1 attempts on a persistent 429 and rejects with HttpError", async () => {
    let calls = 0;
    const fetchFn: Fetch = async () => {
      calls++;
      if (calls > 10) throw new Error("runaway retries");
      return new Response("slow down", { status: 429 });
    };

    const err = await getJson(fetchFn, "https://example.test/v1/data", {}, noWait).catch((e: unknown) => e);

    expect(err).toBeInstanceOf(HttpError);
    expect((err as HttpError).status).toBe(429);
    expect(calls).toBe(noWait.retries + 1);
  }, 5_000);
});
