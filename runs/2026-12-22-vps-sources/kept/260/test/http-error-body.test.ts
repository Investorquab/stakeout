import { describe, expect, it } from "vitest";
import { getJson, HttpError } from "../src/http";
import { type StandIn, standIn } from "./stand-in";

const noWait = { retries: 3, baseDelayMs: 1, sleep: async () => {} };
const MARKER = "TAIL-MARKER-7f3a";

describe("HttpError body", () => {
  it("keeps at most 500 characters of a long non-retryable error body", async () => {
    let server: StandIn | undefined;
    try {
      server = await standIn(() => ({ status: 400, json: `${"x".repeat(2000)}${MARKER}` }));
      const error = await getJson(fetch, `${server.url}/v1/thing`, {}, noWait).then(
        () => {
          throw new Error("expected getJson to reject");
        },
        (e: unknown) => e,
      );
      expect(error).toBeInstanceOf(HttpError);
      const body = (error as HttpError).body;
      expect(body).not.toContain(MARKER);
      expect(body.length).toBeLessThanOrEqual(500);
      expect(body.length).toBeGreaterThan(0);
    } finally {
      await server?.close();
    }
  });
});
