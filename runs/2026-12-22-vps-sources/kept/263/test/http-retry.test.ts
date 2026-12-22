import { describe, expect, it } from "vitest";
import { getJson, type RetryOptions } from "../src/http";

const URL = "https://example.test/data";

function recordingRetry(baseDelayMs: number): { retry: RetryOptions; waits: number[] } {
  const waits: number[] = [];
  const retry: RetryOptions = {
    retries: 3,
    baseDelayMs,
    sleep: async (ms) => {
      waits.push(ms);
    },
  };
  return { retry, waits };
}

describe("getJson retry backoff", () => {
  it("waits the Retry-After seconds, in ms, when the server sends it", async () => {
    const { retry, waits } = recordingRetry(800);
    let calls = 0;
    const fetchFn = async () => {
      calls++;
      if (calls === 1) {
        return new Response("slow down", { status: 429, headers: { "retry-after": "2" } });
      }
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    };

    await expect(getJson<{ ok: boolean }>(fetchFn, URL, {}, retry)).resolves.toEqual({ ok: true });
    expect(calls).toBe(2);
    expect(waits).toEqual([2000]);
  });

  it("falls back to exponential backoff from baseDelayMs when there is no Retry-After header", async () => {
    const { retry, waits } = recordingRetry(800);
    let calls = 0;
    const fetchFn = async () => {
      calls++;
      if (calls <= 2) return new Response("slow down", { status: 429 });
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    };

    await expect(getJson<{ ok: boolean }>(fetchFn, URL, {}, retry)).resolves.toEqual({ ok: true });
    expect(waits).toEqual([800 * 2 ** 0, 800 * 2 ** 1]);
  });
});
