import { afterEach, describe, expect, it, vi } from "vitest";
import { defaultRetry, getJson, HttpError, type Fetch } from "../src/http";

const URL = "https://api.example.test/v1/price";

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("getJson with defaultRetry", () => {
  it("retries once after a 429 with an 800ms backoff, then returns the parsed JSON", async () => {
    vi.useFakeTimers();
    const timeout = vi.spyOn(globalThis, "setTimeout");
    const fetchFn = vi
      .fn<Fetch>()
      .mockResolvedValueOnce(jsonResponse(429, { error: "slow down" }))
      .mockResolvedValueOnce(jsonResponse(200, { data: [1, 2] }));

    const pending = getJson<{ data: number[] }>(fetchFn, URL, {}, defaultRetry);
    await vi.advanceTimersByTimeAsync(800);

    await expect(pending).resolves.toEqual({ data: [1, 2] });
    expect(fetchFn).toHaveBeenCalledTimes(2);
    expect(timeout).toHaveBeenCalledTimes(1);
    expect(timeout.mock.calls[0]?.[1]).toBe(800);
  });

  it("retries a 5xx four times, then throws HttpError on the fifth failure", async () => {
    vi.useFakeTimers();
    const fetchFn = vi.fn<Fetch>(async () => jsonResponse(503, { error: "down" }));

    const pending = expect(getJson(fetchFn, URL, {}, defaultRetry)).rejects.toBeInstanceOf(HttpError);
    await vi.advanceTimersByTimeAsync(60_000);

    await pending;
    expect(fetchFn).toHaveBeenCalledTimes(5);
  });
});
