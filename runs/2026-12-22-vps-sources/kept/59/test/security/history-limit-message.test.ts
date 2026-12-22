// F-2 follow-up: the TooMuchHistory message names the page cap and the request path,
// so an operator can see which endpoint hit its limit.
import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko, TooMuchHistory } from "../../src";
import { type StandIn, standIn } from "../stand-in";

const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };
const W = "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU";
let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("history limit message", () => {
  it("names the page cap and the request path when paging never ends", async () => {
    let n = 0;
    server = await standIn(() => ({
      json: { data: [{ id: `t${n++}`, attributes: {} }], meta: { next_cursor: `c${n}` } },
    }));
    const cg = new CoinGecko({
      apiKey: "test",
      plan: "pro",
      baseUrl: server.url,
      retry: noWait,
      maxPagesPerWindow: 5,
    });
    const err = await cg.walletTrades("solana", W, 0, 86_400_000).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(TooMuchHistory);
    const message = (err as Error).message;
    expect(message).toMatch(/more than 5 pages at \/onchain\/networks\/solana\/wallets\/\S+\/trades$/);
    expect(message).toContain(`more than 5 pages at /onchain/networks/solana/wallets/${W}/trades`);
  }, 5000);
});
