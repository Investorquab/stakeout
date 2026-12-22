import { describe, expect, it } from "vitest";
import { type Fetch, getJson, type RetryOptions } from "../src/http";

const URL_ = "https://api.example.test/v1/items";

/** A fetch stub that replays the given responses in order. */
function replay(responses: Response[]): Fetch {
  const queue = [...responses];
  return async () => {
    const next = queue.shift();
    if (!next) throw new Error("fetch called more times than scripted");
    return next;
  };
}

function rateLimited(headers: Record<string, string> = {}): Response {
  return new Response("slow down", { status: 429, headers });
}

function ok(): Response {
  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

function recordingRetry(baseDelayMs: number): { retry: RetryOptions; sleeps: number[] } {
  const sleeps: number[] = [];
  const retry: RetryOptions = {
    retries: 5,
    baseDelayMs,
    sleep: async (ms) => {
      sleeps.push(ms);
    },
  };
  return { retry, sleeps };
}

describe("getJson waits for Retry-After on 429", () => {
  it("sleeps for the Retry-After seconds, converted to ms", async () => {
    const { retry, sleeps } = recordingRetry(800);
    const fetchFn = replay([rateLimited({ "retry-after": "2" }), ok()]);
    await expect(getJson(fetchFn, URL_, {}, retry)).resolves.toEqual({ ok: true });
    expect(sleeps).toEqual([2000]);
  });

  it("falls back to exponential backoff when Retry-After is absent", async () => {
    const { retry, sleeps } = recordingRetry(100);
    const fetchFn = replay([rateLimited(), rateLimited(), ok()]);
    await getJson(fetchFn, URL_, {}, retry);
    expect(sleeps).toEqual([100, 200]);
  });

  it("falls back to exponential backoff when Retry-After is zero", async () => {
    const { retry, sleeps } = recordingRetry(100);
    const fetchFn = replay([rateLimited({ "retry-after": "0" }), ok()]);
    await getJson(fetchFn, URL_, {}, retry);
    expect(sleeps).toEqual([100]);
  });
});
