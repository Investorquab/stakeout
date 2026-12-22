import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { type StandIn, standIn } from "./stand-in";

const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("CoinGecko get() query params", () => {
  it("omits params that are undefined and still sends defined ones", async () => {
    server = await standIn(() => ({ json: { data: [] } }));
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    await cg.get("/probe", { cursor: undefined, per_page: 300 });
    expect(server.hits).toHaveLength(1);
    const hit = server.hits[0];
    expect(hit?.query.has("cursor")).toBe(false);
    expect(hit?.query.toString()).not.toContain("undefined");
    expect(hit?.query.get("per_page")).toBe("300");
  });
});
