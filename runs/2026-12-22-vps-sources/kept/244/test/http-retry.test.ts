import { describe, expect, it } from "vitest";
import { type Fetch, getJson, HttpError, postJson, type RetryOptions } from "../src/http";

function countingRetry(): { retry: RetryOptions; sleeps: number[] } {
  const sleeps: number[] = [];
  return {
    sleeps,
    retry: {
      retries: 4,
      baseDelayMs: 1,
      sleep: async (ms) => {
        sleeps.push(ms);
      },
    },
  };
}

function stubFetch(status: number): { fetch: Fetch; calls: () => number } {
  let calls = 0;
  return {
    calls: () => calls,
    fetch: async () => {
      calls++;
      return new Response(JSON.stringify({ error: "nope" }), {
        status,
        headers: { "content-type": "application/json" },
      });
    },
  };
}

describe("HTTP retry rules", () => {
  it.each([404, 400])("getJson does not retry a %i response", async (status) => {
    const stub = stubFetch(status);
    const { retry, sleeps } = countingRetry();
    const url = "https://example.test/x?x_cg_pro_api_key=secret";

    await expect(getJson(stub.fetch, url, {}, retry)).rejects.toBeInstanceOf(HttpError);
    expect(stub.calls()).toBe(1);
    expect(sleeps).toEqual([]);
  });

  it.each([404, 400])("postJson does not retry a %i response", async (status) => {
    const stub = stubFetch(status);
    const { retry, sleeps } = countingRetry();

    await expect(postJson(stub.fetch, "https://example.test/rpc", { id: 1 }, retry)).rejects.toBeInstanceOf(
      HttpError,
    );
    expect(stub.calls()).toBe(1);
    expect(sleeps).toEqual([]);
  });
});
