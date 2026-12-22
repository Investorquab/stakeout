import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { type StandIn, standIn } from "./stand-in";

const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("tokens() batching", () => {
  it("sends no request for an empty address list", async () => {
    server = await standIn(() => ({ json: { data: [] } }));
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    await expect(cg.tokens("solana", [])).resolves.toEqual([]);
    expect(server.hits).toHaveLength(0);
    expect(cg.calls).toBe(0);
  });

  it("sends exactly one request carrying all 30 addresses", async () => {
    server = await standIn(() => ({ json: { data: [] } }));
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    const addresses = Array.from({ length: 30 }, (_, i) => `Token${String(i).padStart(2, "0")}`);
    await cg.tokens("solana", addresses);
    expect(server.hits).toHaveLength(1);
    const segments = server.hits[0]?.path.split("/") ?? [];
    const list = segments.at(-1)?.split(",") ?? [];
    expect(list).toEqual(addresses);
    expect(list.every((a) => a.length > 0)).toBe(true);
  });
});
