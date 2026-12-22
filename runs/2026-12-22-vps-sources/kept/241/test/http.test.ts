import { describe, expect, it } from "vitest";
import { type Fetch, getJson } from "../src/http";

const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

/** A fetch stub that records each request's headers and answers 200 with an empty JSON body. */
function recordingFetch(): { fetchFn: Fetch; seen: Array<Record<string, string>> } {
  const seen: Array<Record<string, string>> = [];
  const fetchFn: Fetch = async (_input, init) => {
    seen.push({ ...((init?.headers ?? {}) as Record<string, string>) });
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  };
  return { fetchFn, seen };
}

describe("getJson request headers", () => {
  it("sends accept: application/json when the caller passes no accept header", async () => {
    const { fetchFn, seen } = recordingFetch();
    await getJson(fetchFn, "https://example.test/a", {}, noWait);
    expect(seen).toHaveLength(1);
    expect(seen[0]?.accept).toBe("application/json");
  });

  it("keeps the caller's own accept header in place of the default", async () => {
    const { fetchFn, seen } = recordingFetch();
    await getJson(fetchFn, "https://example.test/a", { accept: "text/plain" }, noWait);
    expect(seen).toHaveLength(1);
    expect(seen[0]?.accept).toBe("text/plain");
  });

  it("still forwards other caller headers alongside the default accept", async () => {
    const { fetchFn, seen } = recordingFetch();
    await getJson(fetchFn, "https://example.test/a", { "x-cg-pro-api-key": "k" }, noWait);
    expect(seen[0]?.["x-cg-pro-api-key"]).toBe("k");
    expect(seen[0]?.accept).toBe("application/json");
  });
});
