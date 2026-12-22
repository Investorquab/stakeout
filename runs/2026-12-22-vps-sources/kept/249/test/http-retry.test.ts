import { afterEach, describe, expect, it } from "vitest";
import { getJson, HttpError, postJson } from "../src/http";
import { type StandIn, standIn } from "./stand-in";

const noWait = { retries: 3, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("retry on server errors", () => {
  it("retries a 503 once and resolves with the parsed body of the second response", async () => {
    let n = 0;
    server = await standIn(() =>
      ++n === 1 ? { status: 503, json: { error: "unavailable" } } : { json: { ok: true, rows: [1, 2] } },
    );
    const body = await getJson<{ ok: boolean; rows: number[] }>(fetch, `${server.url}/x`, {}, noWait);
    expect(body).toEqual({ ok: true, rows: [1, 2] });
    expect(server.hits).toHaveLength(2);
  });

  it("retries a 500 on POST the same way", async () => {
    let n = 0;
    server = await standIn(() =>
      ++n === 1 ? { status: 500, json: { error: "boom" } } : { json: { jsonrpc: "2.0", id: 1, result: 7 } },
    );
    const body = await postJson<{ result: number }>(fetch, `${server.url}/rpc`, { id: 1 }, noWait);
    expect(body.result).toBe(7);
    expect(server.hits).toHaveLength(2);
  });

  it("does not retry a 400 and throws at once", async () => {
    server = await standIn(() => ({ status: 400, json: { error: "bad request" } }));
    await expect(getJson(fetch, `${server.url}/x`, {}, noWait)).rejects.toBeInstanceOf(HttpError);
    expect(server.hits).toHaveLength(1);
  });
});
