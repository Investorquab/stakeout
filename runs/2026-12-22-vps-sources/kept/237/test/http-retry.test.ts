import { describe, expect, it } from "vitest";
import { getJson, HttpError, type RetryOptions } from "../src/http";

const KEY = "secret-key";
const URL_WITH_KEY = `https://api.example.test/v1/trades?x_cg_pro_api_key=${KEY}&page=1`;
// Cap so a runaway retry loop (e.g. a broken attempt counter) fails fast instead of hanging.
const MAX_CALLS = 10;

describe("getJson retry budget and backoff", () => {
  for (const status of [429, 500]) {
    it(`retries a ${status} exactly retries times with doubling backoff, then throws HttpError without the key`, async () => {
      const calls: string[] = [];
      const fetchFn = async (input: string): Promise<Response> => {
        calls.push(input);
        if (calls.length > MAX_CALLS) throw new Error("retry loop did not stop");
        return new Response("rate limited", { status });
      };
      const sleeps: number[] = [];
      const retry: RetryOptions = {
        retries: 2,
        baseDelayMs: 100,
        sleep: async (ms) => {
          sleeps.push(ms);
        },
      };

      const err = await getJson(fetchFn, URL_WITH_KEY, {}, retry).catch((e: unknown) => e);

      expect(calls).toHaveLength(retry.retries + 1);
      expect(err).toBeInstanceOf(HttpError);
      const httpErr = err as HttpError;
      expect(httpErr.status).toBe(status);
      expect(httpErr.message).not.toContain(KEY);
      expect(httpErr.body).not.toContain(KEY);
      expect(sleeps).toEqual([retry.baseDelayMs * 2 ** 0, retry.baseDelayMs * 2 ** 1]);
    });
  }
});
