import { describe, expect, it } from "vitest";
import { type Fetch, getJson, postJson, type RetryOptions } from "../src/http";

const URL = "https://api.example.test/v3/tokens";

/** Answers `failures` rate-limited (429) responses, then a 200 JSON body. */
function flaky(failures: number, headers: Record<string, string> = {}): Fetch {
  let calls = 0;
  return async () => {
    calls++;
    if (calls <= failures) return new Response("slow down", { status: 429, headers });
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  };
}

function recordingRetry(): { retry: RetryOptions; waits: number[] } {
  const waits: number[] = [];
  return {
    waits,
    retry: {
      retries: 5,
      baseDelayMs: 800,
      sleep: async (ms) => {
        waits.push(ms);
      },
    },
  };
}

describe("retry backoff when Retry-After is absent or unusable", () => {
  it("getJson waits baseDelayMs * 2 ** attempt when a 429 has no Retry-After", async () => {
    const { retry, waits } = recordingRetry();
    await getJson(flaky(3), URL, {}, retry);
    expect(waits).toEqual([800, 1600, 3200]);
  });

  it("getJson ignores a negative Retry-After and backs off instead", async () => {
    const { retry, waits } = recordingRetry();
    await getJson(flaky(1, { "retry-after": "-5" }), URL, {}, retry);
    expect(waits).toEqual([800]);
  });

  it("postJson waits baseDelayMs * 2 ** attempt when a 429 has no Retry-After", async () => {
    const { retry, waits } = recordingRetry();
    await postJson(flaky(2), URL, { id: 1 }, retry);
    expect(waits).toEqual([800, 1600]);
  });

  it("postJson ignores a negative Retry-After and backs off instead", async () => {
    const { retry, waits } = recordingRetry();
    await postJson(flaky(1, { "retry-after": "-5" }), URL, { id: 1 }, retry);
    expect(waits).toEqual([800]);
  });

  it("honours a positive Retry-After in seconds", async () => {
    const { retry, waits } = recordingRetry();
    await getJson(flaky(1, { "retry-after": "2" }), URL, {}, retry);
    expect(waits).toEqual([2000]);
  });
});
