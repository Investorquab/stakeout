import { describe, expect, it } from "vitest";
import { type Fetch, getJson, HttpError } from "../src/http";

const URL_ = "https://api.example.test/v3/thing";

/** A fetch stub that answers each call with the next scripted response. */
function scripted(responses: Array<{ status: number; json?: unknown }>): { fetch: Fetch; calls: string[] } {
  const calls: string[] = [];
  let i = 0;
  const fetch: Fetch = async (input) => {
    calls.push(input);
    const r = responses[Math.min(i++, responses.length - 1)] as { status: number; json?: unknown };
    return new Response(JSON.stringify(r.json ?? {}), {
      status: r.status,
      headers: { "content-type": "application/json" },
    });
  };
  return { fetch, calls };
}

function recordingRetry() {
  const sleeps: number[] = [];
  return {
    sleeps,
    retry: {
      retries: 3,
      baseDelayMs: 5,
      sleep: async (ms: number) => {
        sleeps.push(ms);
      },
    },
  };
}

describe("getJson retry rules", () => {
  it("retries a 503 once and resolves with the body of the next success", async () => {
    const { fetch, calls } = scripted([{ status: 503 }, { status: 200, json: { ok: true } }]);
    const { retry, sleeps } = recordingRetry();

    await expect(getJson<{ ok: boolean }>(fetch, URL_, {}, retry)).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
    expect(sleeps).toEqual([5]);
  });

  it("throws a 404 at once with one fetch call and no sleep", async () => {
    const { fetch, calls } = scripted([{ status: 404, json: { error: "gone" } }]);
    const { retry, sleeps } = recordingRetry();

    const err = await getJson(fetch, URL_, {}, retry).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(HttpError);
    expect((err as HttpError).status).toBe(404);
    expect(calls).toHaveLength(1);
    expect(sleeps).toEqual([]);
  });
});
