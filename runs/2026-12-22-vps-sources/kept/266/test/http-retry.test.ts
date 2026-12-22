import { describe, expect, it } from "vitest";
import { type Fetch, getJson, postJson, type RetryOptions } from "../src/http";

const URL = "https://example.test/v1/thing";

/** Fetch stub: answers 429 (with optional headers) until the last scripted reply, which is 200 JSON. */
function scripted(replies: Array<{ status: number; headers?: Record<string, string> }>): Fetch {
  let i = 0;
  return async () => {
    const r = replies[Math.min(i++, replies.length - 1)] ?? { status: 200 };
    if (r.status === 200) return new Response(JSON.stringify({ ok: true }), { status: 200 });
    return new Response("slow down", { status: r.status, headers: r.headers });
  };
}

function recorder(baseDelayMs: number, retries = 3): { retry: RetryOptions; delays: number[] } {
  const delays: number[] = [];
  const retry: RetryOptions = {
    retries,
    baseDelayMs,
    sleep: async (ms) => {
      delays.push(ms);
    },
  };
  return { retry, delays };
}

describe("429 backoff when Retry-After is absent or zero", () => {
  it("getJson backs off exponentially with no Retry-After header", async () => {
    const { retry, delays } = recorder(250);
    const fetchFn = scripted([{ status: 429 }, { status: 429 }, { status: 429 }, { status: 200 }]);
    await expect(getJson(fetchFn, URL, {}, retry)).resolves.toEqual({ ok: true });
    expect(delays).toEqual([250 * 2 ** 0, 250 * 2 ** 1, 250 * 2 ** 2]);
    expect(delays.every((d) => d > 0)).toBe(true);
  });

  it("getJson backs off exponentially when Retry-After is 0", async () => {
    const { retry, delays } = recorder(100);
    const fetchFn = scripted([{ status: 429, headers: { "retry-after": "0" } }, { status: 200 }]);
    await expect(getJson(fetchFn, URL, {}, retry)).resolves.toEqual({ ok: true });
    expect(delays).toEqual([100 * 2 ** 0]);
    expect(delays[0]).not.toBe(0);
  });

  it("postJson backs off exponentially with no Retry-After header", async () => {
    const { retry, delays } = recorder(300);
    const fetchFn = scripted([{ status: 429 }, { status: 429 }, { status: 200 }]);
    await expect(postJson(fetchFn, URL, { id: 1 }, retry)).resolves.toEqual({ ok: true });
    expect(delays).toEqual([300 * 2 ** 0, 300 * 2 ** 1]);
  });

  it("postJson backs off exponentially when Retry-After is 0", async () => {
    const { retry, delays } = recorder(50);
    const fetchFn = scripted([{ status: 429, headers: { "retry-after": "0" } }, { status: 200 }]);
    await expect(postJson(fetchFn, URL, { id: 1 }, retry)).resolves.toEqual({ ok: true });
    expect(delays).toEqual([50 * 2 ** 0]);
    expect(delays[0]).not.toBe(0);
  });

  it("honours a positive Retry-After in seconds", async () => {
    const { retry, delays } = recorder(800);
    const fetchFn = scripted([{ status: 429, headers: { "retry-after": "2" } }, { status: 200 }]);
    await expect(getJson(fetchFn, URL, {}, retry)).resolves.toEqual({ ok: true });
    expect(delays).toEqual([2000]);
  });
});
