import { describe, expect, it } from "vitest";
import { type Fetch, getJson, postJson, type RetryOptions } from "../src/http";

// Scripted responses: each call to fetch takes the next entry.
function scripted(responses: Array<{ status: number; headers?: Record<string, string>; json?: unknown }>): {
  fetch: Fetch;
  calls: number;
} {
  const state = { fetch: undefined as unknown as Fetch, calls: 0 };
  state.fetch = async () => {
    const r = responses[state.calls++];
    if (!r) throw new Error("unexpected extra request");
    const body = r.status === 200 ? JSON.stringify(r.json ?? { ok: true }) : "rate limited";
    return new Response(body, { status: r.status, headers: r.headers });
  };
  return state;
}

function recordingRetry(retries = 3, baseDelayMs = 100): { retry: RetryOptions; sleeps: number[] } {
  const sleeps: number[] = [];
  return {
    sleeps,
    retry: {
      retries,
      baseDelayMs,
      sleep: async (ms) => {
        sleeps.push(ms);
      },
    },
  };
}

describe("retry backoff when Retry-After is missing or unusable", () => {
  for (const status of [429, 500]) {
    it(`doubles the base delay after a ${status} with no Retry-After header`, async () => {
      const s = scripted([{ status }, { status }, { status }, { status: 200 }]);
      const { retry, sleeps } = recordingRetry(3, 100);
      await getJson(s.fetch, "https://x/y", {}, retry);
      expect(sleeps).toEqual([100, 200, 400]);
    });
  }

  it("ignores a non-numeric Retry-After such as 'soon' and doubles the base delay", async () => {
    const s = scripted([
      { status: 429, headers: { "retry-after": "soon" } },
      { status: 429, headers: { "retry-after": "soon" } },
      { status: 200 },
    ]);
    const { retry, sleeps } = recordingRetry(3, 100);
    await getJson(s.fetch, "https://x/y", {}, retry);
    expect(sleeps).toEqual([100, 200]);
  });

  it("ignores a zero Retry-After and falls back to the doubled base delay", async () => {
    const s = scripted([{ status: 503, headers: { "retry-after": "0" } }, { status: 200 }]);
    const { retry, sleeps } = recordingRetry(3, 100);
    await getJson(s.fetch, "https://x/y", {}, retry);
    expect(sleeps).toEqual([100]);
  });

  it("uses a valid Retry-After in seconds instead of the backoff", async () => {
    const s = scripted([{ status: 429, headers: { "retry-after": "2" } }, { status: 200 }]);
    const { retry, sleeps } = recordingRetry(3, 100);
    await getJson(s.fetch, "https://x/y", {}, retry);
    expect(sleeps).toEqual([2000]);
  });

  it("applies the same rules in postJson", async () => {
    const s = scripted([
      { status: 500 },
      { status: 429, headers: { "retry-after": "soon" } },
      { status: 200 },
    ]);
    const { retry, sleeps } = recordingRetry(3, 100);
    await postJson(s.fetch, "https://x/rpc", { method: "ping" }, retry);
    expect(sleeps).toEqual([100, 200]);
  });
});
