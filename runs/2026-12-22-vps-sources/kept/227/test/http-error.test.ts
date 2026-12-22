import { describe, expect, it } from "vitest";
import { type Fetch, getJson, HttpError } from "../src/http";

const noWait = { retries: 2, baseDelayMs: 1, sleep: async () => {} };

describe("HTTP errors after giving up on rate limits", () => {
  it("names the status and the redacted URL, never the key value", async () => {
    const url = "https://api.example/v3/tokens?x_cg_demo_api_key=secret-value-123&a=1";
    let calls = 0;
    const fetchFn: Fetch = async () => {
      calls++;
      return new Response('{"error":"slow down"}', { status: 429 });
    };

    const err = await getJson(fetchFn, url, {}, noWait).catch((e: unknown) => e);

    expect(calls).toBe(3);
    expect(err).toBeInstanceOf(HttpError);
    const httpErr = err as HttpError;
    expect(httpErr.status).toBe(429);
    expect(httpErr.message).toContain("HTTP 429");
    expect(httpErr.message).toContain("REDACTED");
    expect(httpErr.message).toBe(
      "HTTP 429 from https://api.example/v3/tokens?x_cg_demo_api_key=REDACTED&a=1",
    );
    expect(httpErr.message).not.toContain("secret-value-123");
  });
});
