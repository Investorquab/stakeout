import { afterEach, describe, expect, it } from "vitest";
import { getJson } from "../src/http";
import { type StandIn, standIn } from "./stand-in";

const noWait = { retries: 3, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("getJson retries server errors", () => {
  it("retries a 500 without a retry-after header, then resolves with the parsed JSON", async () => {
    let n = 0;
    server = await standIn(() =>
      ++n === 1 ? { status: 500, json: { error: "boom" } } : { json: { ok: true, value: 42 } },
    );
    const result = await getJson<{ ok: boolean; value: number }>(
      fetch,
      `${server.url}/data`,
      {},
      noWait,
    );
    expect(result).toEqual({ ok: true, value: 42 });
    expect(server.hits).toHaveLength(2);
  });
});
