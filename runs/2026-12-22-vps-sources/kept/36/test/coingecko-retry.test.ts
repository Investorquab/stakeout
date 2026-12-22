import { describe, expect, it, vi } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { type Fetch, HttpError } from "../src/http";

const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";

/** A fake fetch that answers with the given statuses in order, then 200 once they run out. */
function scripted(...statuses: number[]) {
  const calls: string[] = [];
  const fetchFn: Fetch = async (url) => {
    calls.push(url);
    const status = statuses.shift() ?? 200;
    if (status === 200) {
      return new Response(JSON.stringify({ data: [] }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }
    return new Response("slow down", { status });
  };
  return { fetchFn, calls };
}

describe("CoinGecko retry policy", () => {
  it("uses the configured retry policy and its sleep, not the default", async () => {
    const sleep = vi.fn(async (_ms: number) => {});
    const { fetchFn, calls } = scripted(429, 200);
    const cg = new CoinGecko({
      apiKey: "k",
      plan: "pro",
      fetch: fetchFn,
      retry: { retries: 3, baseDelayMs: 7, sleep },
    });
    await expect(cg.tokens("solana", [BONK])).resolves.toEqual([]);
    expect(calls).toHaveLength(2);
    // One wait after the first 429, at the configured base delay (attempt 0).
    expect(sleep).toHaveBeenCalledTimes(1);
    expect(sleep).toHaveBeenCalledWith(7);
  });

  it("honours the configured retry count instead of the default", async () => {
    const sleep = vi.fn(async (_ms: number) => {});
    const { fetchFn, calls } = scripted(429, 200);
    const cg = new CoinGecko({
      apiKey: "k",
      plan: "pro",
      fetch: fetchFn,
      retry: { retries: 0, baseDelayMs: 1, sleep },
    });
    await expect(cg.tokens("solana", [BONK])).rejects.toBeInstanceOf(HttpError);
    expect(calls).toHaveLength(1);
    expect(sleep).not.toHaveBeenCalled();
  });

  it("still retries a rate limit successfully when no retry policy is set", async () => {
    const { fetchFn, calls } = scripted(429, 200);
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", fetch: fetchFn });
    await expect(cg.tokens("solana", [BONK])).resolves.toEqual([]);
    expect(calls).toHaveLength(2);
  }, 5000);
});
