import { describe, expect, it } from "vitest";
import { type Fetch, getJson, postJson, type RetryOptions } from "../src/http";

/** A fetch stand-in that answers with the given statuses in order, then 200 with `{ ok: true }`. */
function scripted(statuses: number[], headers: Record<string, string> = {}): Fetch {
  let call = 0;
  return async () => {
    const status = call < statuses.length ? (statuses[call] as number) : 200;
    call++;
    if (status === 200) return new Response(JSON.stringify({ ok: true }), { status, headers });
    return new Response(JSON.stringify({ error: "limited" }), { status, headers });
  };
}

/** Retry options whose sleep records each requested delay instead of waiting. */
function recording(baseDelayMs: number, retries = 4): { retry: RetryOptions; delays: number[] } {
  const delays: number[] = [];
  return {
    delays,
    retry: {
      retries,
      baseDelayMs,
      sleep: async (ms) => {
        delays.push(ms);
      },
    },
  };
}

describe("exponential backoff without Retry-After", () => {
  it("getJson doubles the wait on each 429 retry", async () => {
    const { retry, delays } = recording(100);
    await expect(getJson(scripted([429, 429, 429, 429]), "https://x/y", {}, retry)).resolves.toEqual({
      ok: true,
    });
    expect(delays).toEqual([100, 200, 400, 800]);
  });

  it("postJson doubles the wait on each 5xx retry", async () => {
    const { retry, delays } = recording(100);
    await expect(
      postJson(scripted([503, 500, 502, 503]), "https://x/rpc", { jsonrpc: "2.0" }, retry),
    ).resolves.toEqual({ ok: true });
    expect(delays).toEqual([100, 200, 400, 800]);
  });

  it("grows the wait from the configured base, not a fixed value", async () => {
    const { retry, delays } = recording(7, 3);
    await expect(getJson(scripted([429, 429, 429]), "https://x/y", {}, retry)).resolves.toEqual({
      ok: true,
    });
    expect(delays).toEqual([7, 14, 28]);
  });
});

describe("Retry-After header", () => {
  it("waits the header's seconds, converted to ms, on every retry", async () => {
    const { retry, delays } = recording(100);
    await expect(
      getJson(scripted([429, 429], { "retry-after": "3" }), "https://x/y", {}, retry),
    ).resolves.toEqual({ ok: true });
    expect(delays).toEqual([3000, 3000]);
  });

  it("uses the header instead of the exponential schedule for postJson too", async () => {
    const { retry, delays } = recording(100);
    await expect(
      postJson(scripted([429, 429], { "retry-after": "2" }), "https://x/rpc", {}, retry),
    ).resolves.toEqual({ ok: true });
    expect(delays).toEqual([2000, 2000]);
  });

  it("ignores a zero or non-numeric header and falls back to the schedule", async () => {
    const zero = recording(100);
    await getJson(scripted([429, 429], { "retry-after": "0" }), "https://x/y", {}, zero.retry);
    expect(zero.delays).toEqual([100, 200]);

    const junk = recording(100);
    await getJson(
      scripted([429, 429], { "retry-after": "Wed, 21 Oct 2026 07:28:00 GMT" }),
      "https://x/y",
      {},
      junk.retry,
    );
    expect(junk.delays).toEqual([100, 200]);
  });
});
