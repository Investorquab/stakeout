import { describe, expect, it } from "vitest";
import { type Fetch, getJson, postJson, type RetryOptions } from "../src/http";

type Step = { status: number; headers?: Record<string, string> };

/** A fetch that replays each step in order, repeating the last one once they run out. */
function scripted(steps: Step[]): Fetch {
  let i = 0;
  return async () => {
    const step = steps[Math.min(i, steps.length - 1)];
    i++;
    if (!step) throw new Error("no scripted response");
    const body = step.status === 200 ? JSON.stringify({ ok: true }) : JSON.stringify({ error: "x" });
    return new Response(body, { status: step.status, headers: step.headers });
  };
}

function retryRecording(sleeps: number[]): RetryOptions {
  return {
    retries: 4,
    baseDelayMs: 100,
    sleep: async (ms) => {
      sleeps.push(ms);
    },
  };
}

describe("retry waits when the server gives no usable Retry-After", () => {
  it("getJson doubles the base delay per attempt on 429 with no Retry-After header", async () => {
    const sleeps: number[] = [];
    const result = await getJson<{ ok: boolean }>(
      scripted([{ status: 429 }, { status: 429 }, { status: 503 }, { status: 200 }]),
      "https://x/y",
      {},
      retryRecording(sleeps),
    );
    expect(result).toEqual({ ok: true });
    // attempt 0, 1, 2 => baseDelayMs * 2 ** attempt
    expect(sleeps).toEqual([100 * 2 ** 0, 100 * 2 ** 1, 100 * 2 ** 2]);
  });

  it("getJson falls back to exponential backoff when Retry-After is 0", async () => {
    const sleeps: number[] = [];
    await getJson(
      scripted([{ status: 429, headers: { "retry-after": "0" } }, { status: 429, headers: { "retry-after": "0" } }, { status: 200 }]),
      "https://x/y",
      {},
      retryRecording(sleeps),
    );
    expect(sleeps).toEqual([100 * 2 ** 0, 100 * 2 ** 1]);
    expect(sleeps.every((ms) => ms > 0)).toBe(true);
  });

  it("getJson honours a positive Retry-After in seconds", async () => {
    const sleeps: number[] = [];
    await getJson(
      scripted([{ status: 429, headers: { "retry-after": "2" } }, { status: 200 }]),
      "https://x/y",
      {},
      retryRecording(sleeps),
    );
    expect(sleeps).toEqual([2000]);
  });

  it("postJson doubles the base delay per attempt on 429 with no Retry-After header", async () => {
    const sleeps: number[] = [];
    const result = await postJson<{ ok: boolean }>(
      scripted([{ status: 429 }, { status: 429 }, { status: 200 }]),
      "https://x/rpc",
      { jsonrpc: "2.0", id: 1, method: "getSignaturesForAddress", params: [] },
      retryRecording(sleeps),
    );
    expect(result).toEqual({ ok: true });
    expect(sleeps).toEqual([100 * 2 ** 0, 100 * 2 ** 1]);
  });

  it("postJson falls back to exponential backoff when Retry-After is 0", async () => {
    const sleeps: number[] = [];
    await postJson(
      scripted([{ status: 429, headers: { "retry-after": "0" } }, { status: 200 }]),
      "https://x/rpc",
      {},
      retryRecording(sleeps),
    );
    expect(sleeps).toEqual([100 * 2 ** 0]);
  });
});
