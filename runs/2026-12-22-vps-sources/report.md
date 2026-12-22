# Night 2026-12-22-vps-sources

> Tests were kept for surviving mutants across the coingecko, group, http, pricing, rpc, snapshot, and normalize sources.
> No mutants remain uncaught, and the process did not crash overnight.
> (written by the crew's model)

Score: 62.6% → 89.6% (projected: 481 killed + 207 kept of 768)
Cost: $5.6575. Crashes: 0. Resumes: 0.

## Timeline

- 2026-12-22 07:19:07Z started
- 2026-12-22 10:59:41Z finished

## CAUGHT (207)

### src/coingecko.ts:109 EqualityOperator

Test: test/coingecko-windows.test.ts

```diff
--- a/src/coingecko.ts
+++ b/src/coingecko.ts
@@ -107,5 +107,5 @@
 export function windows(fromMs: number, toMs: number, days = 30): Array<[number, number]> {
   const out: Array<[number, number]> = [];
-  for (let start = fromMs; start < toMs; start += days * DAY_MS) {
+  for (let start = fromMs; start <= toMs; start += days * DAY_MS) {
     out.push([start, Math.min(start + days * DAY_MS, toMs)]);
   }
```

```js
import { describe, expect, it } from "vitest";
import { windows } from "../src/coingecko";

const DAY_MS = 86_400_000;

describe("windows boundaries", () => {
  it("returns exactly two 30-day windows for a 60-day span that is an exact multiple", () => {
    expect(windows(0, 60 * DAY_MS, 30)).toEqual([
      [0, 30 * DAY_MS],
      [30 * DAY_MS, 60 * DAY_MS],
    ]);
  });

  it("never emits an empty window ending exactly at the upper bound", () => {
    const w = windows(0, 60 * DAY_MS, 30);
    expect(w).toHaveLength(2);
    expect(w.some(([a, b]) => a === b)).toBe(false);
    expect(w.some(([a]) => a === 60 * DAY_MS)).toBe(false);
  });

  it("returns no windows for an empty span", () => {
    const t = Date.parse("2026-06-01T00:00:00Z");
    expect(windows(t, t)).toEqual([]);
    expect(windows(0, 0, 30)).toEqual([]);
  });
});
```

### src/coingecko.ts:132 StringLiteral

Test: test/coingecko-key.test.ts

```diff
--- a/src/coingecko.ts
+++ b/src/coingecko.ts
@@ -130,5 +130,5 @@
 
   constructor(config: CoinGeckoConfig) {
-    if (!config.apiKey) throw new Error("CoinGecko API key is missing");
+    if (!config.apiKey) throw new Error("");
     this.fetchFn = config.fetch ?? ((u, i) => fetch(u, i));
     this.base =
```

```js
import { describe, expect, it } from "vitest";
import { CoinGecko } from "../src/coingecko";

describe("CoinGecko API key guard", () => {
  it("refuses to start without a key, naming the missing key", () => {
    expect(() => new CoinGecko({ apiKey: "", plan: "pro" })).toThrow("CoinGecko API key is missing");
  });
});
```

### src/coingecko.ts:142 MethodExpression

Test: test/coingecko-concurrency.test.ts

```diff
--- a/src/coingecko.ts
+++ b/src/coingecko.ts
@@ -140,5 +140,5 @@
     this.maxPages = config.maxPagesPerWindow ?? 40;
     this.now = config.now ?? Date.now;
-    this.concurrency = Math.max(1, config.concurrency ?? 6);
+    this.concurrency = Math.min(1, config.concurrency ?? 6);
   }
 
```

```js
import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko, type CoinGeckoConfig } from "../src/coingecko";
import type { Fetch } from "../src/http";
import { type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

/** Wraps the real transport and holds each request open, recording the peak number in flight. */
function measuredFetch(base: Fetch): { fetch: Fetch; peak: () => number } {
  let open = 0;
  let most = 0;
  return {
    fetch: async (input, init) => {
      open++;
      most = Math.max(most, open);
      try {
        await new Promise((ok) => setTimeout(ok, 20));
        return await base(input, init);
      } finally {
        open--;
      }
    },
    peak: () => most,
  };
}

async function readWindows(config: Partial<CoinGeckoConfig>): Promise<{ rows: number; peak: number; windows: number }> {
  server = await standIn((url) => ({
    json: { data: [{ id: url.searchParams.get("from") ?? "", type: "trade", attributes: {} }] },
  }));
  const meter = measuredFetch((u, i) => fetch(u, i));
  const cg = new CoinGecko({
    apiKey: "k",
    plan: "pro",
    baseUrl: server.url,
    retry: noWait,
    now: () => Date.parse("2027-01-01T00:00:00Z"),
    fetch: meter.fetch,
    ...config,
  });
  const rows = await cg.walletTrades(
    "solana",
    MAIN,
    Date.parse("2026-01-01T00:00:00Z"),
    Date.parse("2026-12-01T00:00:00Z"),
  );
  return { rows: rows.length, peak: meter.peak(), windows: server.hits.length };
}

describe("CoinGecko window concurrency", () => {
  it("reads several windows at once by default, and never more than the window count", async () => {
    const r = await readWindows({});
    expect(r.rows).toBe(r.windows);
    expect(r.peak).toBeGreaterThan(1);
    expect(r.peak).toBeLessThanOrEqual(Math.min(6, r.windows));
  });

  it("never exceeds an explicit concurrency limit", async () => {
    const r = await readWindows({ concurrency: 2 });
    expect(r.rows).toBe(r.windows);
    expect(r.peak).toBeGreaterThanOrEqual(1);
    expect(r.peak).toBeLessThanOrEqual(2);
  });
});
```

### src/coingecko.ts:139 LogicalOperator

Test: test/coingecko-retry.test.ts

```diff
--- a/src/coingecko.ts
+++ b/src/coingecko.ts
@@ -137,5 +137,5 @@
     this.headers =
       config.plan === "pro" ? { "x-cg-pro-api-key": config.apiKey } : { "x-cg-demo-api-key": config.apiKey };
-    this.retry = config.retry ?? defaultRetry;
+    this.retry = config.retry && defaultRetry;
     this.maxPages = config.maxPagesPerWindow ?? 40;
     this.now = config.now ?? Date.now;
```

```js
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
```

### src/coingecko.ts:147 ConditionalExpression

Test: test/coingecko-optional-params.test.ts

```diff
--- a/src/coingecko.ts
+++ b/src/coingecko.ts
@@ -145,5 +145,5 @@
   async get<T>(path: string, params: Record<string, string | number | boolean | undefined> = {}): Promise<T> {
     const qs = new URLSearchParams();
-    for (const [k, v] of Object.entries(params)) if (v !== undefined) qs.set(k, String(v));
+    for (const [k, v] of Object.entries(params)) if (true) qs.set(k, String(v));
     const q = qs.toString();
     this.calls++;
```

```js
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
```

### src/coingecko.ts:161 StringLiteral

Test: test/security/history-limit-message.test.ts

```diff
--- a/src/coingecko.ts
+++ b/src/coingecko.ts
@@ -159,5 +159,5 @@
     let pages = 0;
     do {
-      if (pages++ >= this.maxPages) throw new TooMuchHistory(`more than ${this.maxPages} pages at ${path}`);
+      if (pages++ >= this.maxPages) throw new TooMuchHistory(``);
       const page = await this.get<Page<T>>(path, { ...params, cursor });
       out.push(...page.data);
```

```js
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
```

### src/coingecko.ts:185 BlockStatement

Test: test/wallet-transfers.test.ts

```diff
--- a/src/coingecko.ts
+++ b/src/coingecko.ts
@@ -183,12 +183,5 @@
     fromMs: number,
     toMs: number,
-  ): Promise<CgTransfer[]> {
-    return this.windowed<CgTransfer>(
-      `/onchain/networks/${network}/wallets/${address}/transfers`,
-      fromMs,
-      toMs,
-      {},
-    );
-  }
+  ): Promise<CgTransfer[]> {}
 
   private async windowed<T extends { id: string }>(
```

```js
import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko, type CgTransfer, isoMinute } from "../src/coingecko";
import { type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("CoinGecko walletTransfers", () => {
  it("returns the transfer items from the response and requests the wallet transfers window", async () => {
    const items: CgTransfer[] = [
      {
        id: "xfer-1",
        type: "transfer",
        attributes: {
          block_number: 100,
          tx_hash: "sigT1",
          direction: "in",
          token_address: "So11111111111111111111111111111111111111112",
          amount_raw: "1000000000",
          amount: "1",
          block_timestamp: "2026-01-02T00:00:00Z",
          from_address: "Other1111111111111111111111111111111111111",
          to_address: MAIN,
          name: "Wrapped SOL",
          symbol: "SOL",
          decimals: 9,
        },
      },
    ];
    server = await standIn(() => ({ json: { data: items, meta: { next_cursor: null } } }));
    const cg = new CoinGecko({
      apiKey: "k",
      plan: "pro",
      baseUrl: server.url,
      retry: noWait,
      now: () => Date.parse("2027-01-01T00:00:00Z"),
    });
    const from = Date.parse("2026-01-01T00:00:00Z");
    const to = from + 10 * 86_400_000;

    const transfers = await cg.walletTransfers("solana", MAIN, from, to);

    expect(transfers).toEqual(items);
    expect(server.hits).toHaveLength(1);
    expect(server.hits[0]?.path).toBe(`/onchain/networks/solana/wallets/${MAIN}/transfers`);
    expect(server.hits[0]?.query.get("from")).toBe(isoMinute(from));
    expect(server.hits[0]?.query.get("to")).toBe(isoMinute(to));
    expect(server.hits[0]?.query.get("per_page")).toBe("300");
  });
});
```

### src/coingecko.ts:187 StringLiteral

Test: test/coingecko-transfers.test.ts

```diff
--- a/src/coingecko.ts
+++ b/src/coingecko.ts
@@ -185,5 +185,5 @@
   ): Promise<CgTransfer[]> {
     return this.windowed<CgTransfer>(
-      `/onchain/networks/${network}/wallets/${address}/transfers`,
+      ``,
       fromMs,
       toMs,
```

```js
import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { type StandIn, standIn } from "./stand-in";

const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };
const MAIN = "MainWa11et1111111111111111111111111111111111";

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("CoinGecko walletTransfers request", () => {
  it("requests the wallet transfers path for the network and address, with the window applied", async () => {
    server = await standIn(() => ({ json: { data: [] } }));
    const cg = new CoinGecko({
      apiKey: "k",
      plan: "pro",
      baseUrl: server.url,
      retry: noWait,
      now: () => Date.parse("2027-01-01T00:00:00Z"),
    });
    const from = Date.parse("2026-01-01T00:00:00Z");
    await cg.walletTransfers("solana", MAIN, from, from + 10 * 86_400_000);

    // The mocked endpoint must actually have been called; an empty path would miss this.
    expect(server.hits).toHaveLength(1);
    expect(server.hits[0]?.path).toBe(`/onchain/networks/solana/wallets/${MAIN}/transfers`);
    expect(server.hits[0]?.query.get("from")).toBe("2026-01-01T00:00");
    expect(server.hits[0]?.query.get("to")).toBe("2026-01-11T00:00");
    expect(server.hits[0]?.query.get("per_page")).toBe("300");
    expect(server.hits[0]?.query.has("include_anomalous")).toBe(false);
  });
});
```

### src/coingecko.ts:220 MethodExpression

Test: test/coingecko-concurrency.test.ts

```diff
--- a/src/coingecko.ts
+++ b/src/coingecko.ts
@@ -218,5 +218,5 @@
       }
     };
-    await Promise.all(Array.from({ length: Math.min(this.concurrency, spans.length) }, worker));
+    await Promise.all(Array.from({ length: Math.max(this.concurrency, spans.length) }, worker));
     for (const rows of results) for (const r of rows) seen.set(r.id, r);
     return [...seen.values()];
```

```js
import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };
const sleep = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("CoinGecko window concurrency", () => {
  it("never has more requests in flight than its concurrency, and reaches it", async () => {
    server = await standIn(() => ({ json: { data: [] } }));
    const base = server.url;
    let inFlight = 0;
    let peak = 0;
    // Delay each request before it is sent so overlapping requests are observable.
    const delayedFetch = async (url: string, init?: RequestInit): Promise<Response> => {
      inFlight++;
      peak = Math.max(peak, inFlight);
      try {
        await sleep(25);
        return await fetch(url, init);
      } finally {
        inFlight--;
      }
    };
    const limit = 2;
    const cg = new CoinGecko({
      apiKey: "k",
      plan: "pro",
      baseUrl: base,
      retry: noWait,
      fetch: delayedFetch,
      now: () => Date.parse("2027-01-01T00:00:00Z"),
      concurrency: limit,
    });
    // 12 monthly-ish spans, well above the limit of 2.
    await cg.walletTrades(
      "solana",
      MAIN,
      Date.parse("2026-01-01T00:00:00Z"),
      Date.parse("2026-12-01T00:00:00Z"),
    );
    expect(server.hits).toHaveLength(12);
    expect(peak).toBeLessThanOrEqual(limit);
    expect(peak).toBe(limit);
  });
});
```

### src/coingecko.ts:234 LogicalOperator

Test: test/pool-candles-limit.test.ts

```diff
--- a/src/coingecko.ts
+++ b/src/coingecko.ts
@@ -232,5 +232,5 @@
       aggregate: 1,
       before_timestamp: opts.beforeTimestamp,
-      limit: opts.limit ?? 5,
+      limit: opts.limit && 5,
       currency: "usd",
       token: opts.token ?? "base",
```

```js
import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { type StandIn, standIn } from "./stand-in";

const POOL = "PoolBonkUsdc111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };
const emptyCandles = { data: { attributes: { ohlcv_list: [] } } };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("poolMinuteCandles limit query", () => {
  it("defaults the limit to 5 when the caller gives none", async () => {
    server = await standIn(() => ({ json: emptyCandles }));
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    await cg.poolMinuteCandles("solana", POOL, { beforeTimestamp: 1767348000, token: BONK });
    expect(server.hits).toHaveLength(1);
    expect(server.hits[0]?.path).toBe(`/onchain/networks/solana/pools/${POOL}/ohlcv/minute`);
    expect(server.hits[0]?.query.get("limit")).toBe("5");
  });

  it("sends an explicit limit unchanged", async () => {
    server = await standIn(() => ({ json: emptyCandles }));
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    await cg.poolMinuteCandles("solana", POOL, { beforeTimestamp: 1767348000, limit: 12, token: BONK });
    expect(server.hits).toHaveLength(1);
    expect(server.hits[0]?.query.get("limit")).toBe("12");
  });
});
```

### src/coingecko.ts:235 StringLiteral

Test: test/coingecko-ohlcv.test.ts

```diff
--- a/src/coingecko.ts
+++ b/src/coingecko.ts
@@ -233,5 +233,5 @@
       before_timestamp: opts.beforeTimestamp,
       limit: opts.limit ?? 5,
-      currency: "usd",
+      currency: "",
       token: opts.token ?? "base",
       include_empty_intervals: opts.includeEmpty ?? true,
```

```js
import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { type StandIn, standIn } from "./stand-in";

const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };
const POOL = "PoolBonkUsdc111111111111111111111111111111";

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("CoinGecko.poolMinuteCandles request", () => {
  it("requests the pool's minute OHLCV with USD pricing and the documented defaults", async () => {
    server = await standIn(() => ({ json: { data: { attributes: { ohlcv_list: [] } } } }));
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });

    await cg.poolMinuteCandles("solana", POOL, { beforeTimestamp: 1767348000 });

    expect(server.hits).toHaveLength(1);
    const hit = server.hits[0];
    expect(hit?.path).toContain(`/onchain/networks/solana/pools/${POOL}/ohlcv/minute`);
    expect(hit?.query.get("aggregate")).toBe("1");
    expect(hit?.query.get("currency")).toBe("usd");
    expect(hit?.query.get("token")).toBe("base");
    expect(hit?.query.get("include_empty_intervals")).toBe("true");
    expect(hit?.query.get("before_timestamp")).toBe("1767348000");
    expect(hit?.query.get("limit")).toBe("5");
  });

  it("passes an explicit token, limit and includeEmpty through to the query", async () => {
    server = await standIn(() => ({ json: { data: { attributes: { ohlcv_list: [] } } } }));
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });

    await cg.poolMinuteCandles("solana", POOL, {
      beforeTimestamp: 1767348000,
      limit: 10,
      token: "quote",
      includeEmpty: false,
    });

    const hit = server.hits[0];
    expect(hit?.query.get("currency")).toBe("usd");
    expect(hit?.query.get("token")).toBe("quote");
    expect(hit?.query.get("limit")).toBe("10");
    expect(hit?.query.get("include_empty_intervals")).toBe("false");
  });
});
```

### src/coingecko.ts:237 LogicalOperator

Test: test/coingecko-ohlcv.test.ts

```diff
--- a/src/coingecko.ts
+++ b/src/coingecko.ts
@@ -235,5 +235,5 @@
       currency: "usd",
       token: opts.token ?? "base",
-      include_empty_intervals: opts.includeEmpty ?? true,
+      include_empty_intervals: opts.includeEmpty && true,
     });
   }
```

```js
import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { type StandIn, standIn } from "./stand-in";

const POOL = "PoolBonkUsdc111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };
const emptyCandles = { data: { attributes: { ohlcv_list: [] } } };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("pool minute candles request", () => {
  it("asks for empty intervals when includeEmpty is not given", async () => {
    server = await standIn(() => ({ json: emptyCandles }));
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    await cg.poolMinuteCandles("solana", POOL, { beforeTimestamp: 1767348000, token: BONK });
    expect(server.hits).toHaveLength(1);
    expect(server.hits[0]?.query.get("include_empty_intervals")).toBe("true");
  });

  it("sends include_empty_intervals=true when includeEmpty is true", async () => {
    server = await standIn(() => ({ json: emptyCandles }));
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    await cg.poolMinuteCandles("solana", POOL, {
      beforeTimestamp: 1767348000,
      token: BONK,
      includeEmpty: true,
    });
    expect(server.hits[0]?.query.get("include_empty_intervals")).toBe("true");
  });

  it("sends include_empty_intervals=false when includeEmpty is false", async () => {
    server = await standIn(() => ({ json: emptyCandles }));
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    await cg.poolMinuteCandles("solana", POOL, {
      beforeTimestamp: 1767348000,
      token: BONK,
      includeEmpty: false,
    });
    expect(server.hits[0]?.query.get("include_empty_intervals")).toBe("false");
  });
});
```

### src/coingecko.ts:237 BooleanLiteral

Test: test/coingecko-empty-intervals.test.ts

```diff
--- a/src/coingecko.ts
+++ b/src/coingecko.ts
@@ -235,5 +235,5 @@
       currency: "usd",
       token: opts.token ?? "base",
-      include_empty_intervals: opts.includeEmpty ?? true,
+      include_empty_intervals: opts.includeEmpty ?? false,
     });
   }
```

```js
import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { fixture, type StandIn, standIn } from "./stand-in";

const POOL = "PoolBonkUsdc111111111111111111111111111111";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("pool minute candles: include_empty_intervals", () => {
  it("asks for empty intervals when includeEmpty is not given", async () => {
    server = await standIn(() => ({ json: fixture("ohlcv.json") }));
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    await cg.poolMinuteCandles("solana", POOL, { beforeTimestamp: 1767348000 });
    expect(server.hits).toHaveLength(1);
    expect(server.hits[0]?.query.get("include_empty_intervals")).toBe("true");
  });

  it("sends include_empty_intervals=false when includeEmpty is false", async () => {
    server = await standIn(() => ({ json: fixture("ohlcv.json") }));
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    await cg.poolMinuteCandles("solana", POOL, { beforeTimestamp: 1767348000, includeEmpty: false });
    expect(server.hits).toHaveLength(1);
    expect(server.hits[0]?.query.get("include_empty_intervals")).toBe("false");
  });
});
```

### src/coingecko.ts:244 EqualityOperator

Test: test/tokens-batch.test.ts

```diff
--- a/src/coingecko.ts
+++ b/src/coingecko.ts
@@ -242,5 +242,5 @@
   async tokens(network: string, addresses: string[]): Promise<CgToken[]> {
     const out: CgToken[] = [];
-    for (let i = 0; i < addresses.length; i += 30) {
+    for (let i = 0; i <= addresses.length; i += 30) {
       const batch = addresses.slice(i, i + 30);
       const res = await this.get<{ data: CgToken[] }>(
```

```js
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
```

### src/coingecko.ts:245 MethodExpression

Test: test/coingecko-token-batches.test.ts

```diff
--- a/src/coingecko.ts
+++ b/src/coingecko.ts
@@ -243,5 +243,5 @@
     const out: CgToken[] = [];
     for (let i = 0; i < addresses.length; i += 30) {
-      const batch = addresses.slice(i, i + 30);
+      const batch = addresses;
       const res = await this.get<{ data: CgToken[] }>(
         `/onchain/networks/${network}/tokens/multi/${batch.join(",")}`,
```

```js
import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { type StandIn, standIn } from "./stand-in";

const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

/** Addresses listed in a `/tokens/multi/<csv>` request path. */
const addressesIn = (path: string): string[] => (path.split("/").at(-1) ?? "").split(",");

describe("CoinGecko token lookups in batches of 30", () => {
  it("splits 65 addresses into 3 requests of at most 30, covering each address once", async () => {
    const input = Array.from({ length: 65 }, (_, i) => `Tok${String(i).padStart(3, "0")}`);
    server = await standIn((url) => {
      const batch = addressesIn(url.pathname);
      return {
        json: {
          data: batch.map((address) => ({
            id: address,
            attributes: { address, name: null, symbol: null, decimals: null },
          })),
        },
      };
    });
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });

    const tokens = await cg.tokens("solana", input);

    expect(server.hits).toHaveLength(3);
    for (const hit of server.hits) {
      expect(hit.path).toContain("/tokens/multi/");
      expect(addressesIn(hit.path).length).toBeLessThanOrEqual(30);
    }

    const requested = server.hits.flatMap((hit) => addressesIn(hit.path));
    expect(requested).toHaveLength(input.length);
    expect(new Set(requested).size).toBe(requested.length);
    expect([...requested].sort()).toEqual([...input].sort());

    // Each stub batch answers with one row per requested address, so the total matches the input.
    expect(tokens).toHaveLength(input.length);
    expect(new Set(tokens.map((t) => t.attributes.address))).toEqual(new Set(input));
  });
});
```

### src/coingecko.ts:247 StringLiteral

Test: test/tokens-batch.test.ts

```diff
--- a/src/coingecko.ts
+++ b/src/coingecko.ts
@@ -245,5 +245,5 @@
       const batch = addresses.slice(i, i + 30);
       const res = await this.get<{ data: CgToken[] }>(
-        `/onchain/networks/${network}/tokens/multi/${batch.join(",")}`,
+        `/onchain/networks/${network}/tokens/multi/${batch.join("")}`,
       );
       out.push(...res.data);
```

```js
import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { type StandIn, standIn } from "./stand-in";

const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("tokens() batch request", () => {
  it("joins several addresses with a comma in one request and returns tokens for each", async () => {
    server = await standIn((url) => {
      const addrs = (url.pathname.split("/tokens/multi/")[1] ?? "").split(",");
      return {
        json: {
          data: addrs.map((address) => ({
            id: address,
            attributes: { address, name: address, symbol: address.slice(0, 4), decimals: 6 },
          })),
        },
      };
    });
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    const tokens = await cg.tokens("solana", [BONK, USDC]);

    expect(server.hits).toHaveLength(1);
    expect(server.hits[0]?.path).toBe(`/onchain/networks/solana/tokens/multi/${BONK},${USDC}`);
    const addresses = tokens.map((t) => t.attributes.address);
    expect(addresses).toContain(BONK);
    expect(addresses).toContain(USDC);
    expect(tokens).toHaveLength(2);
  });
});
```

### src/group.ts:40 StringLiteral

Test: test/group-network.test.ts

```diff
--- a/src/group.ts
+++ b/src/group.ts
@@ -38,5 +38,5 @@
   opts: FetchOptions,
 ): Promise<RawWallet> {
-  const network = opts.network ?? "solana";
+  const network = opts.network ?? "";
   opts.onProgress?.({ wallet: address, step: "trades" });
   const trades = await cg.walletTrades(network, address, opts.fromMs, opts.toMs);
```

```js
import { describe, expect, it } from "vitest";
import type { CoinGecko } from "../src/coingecko";
import { fetchWallet } from "../src/group";

const MAIN = "MainWa11et1111111111111111111111111111111111";

/** A CoinGecko stand-in that records the network each wallet call was made for. */
function recordingCoinGecko() {
  const networks: Array<{ call: string; network: string }> = [];
  const cg = {
    async walletTrades(network: string) {
      networks.push({ call: "trades", network });
      return [];
    },
    async walletTransfers(network: string) {
      networks.push({ call: "transfers", network });
      return [];
    },
  };
  return { cg: cg as unknown as CoinGecko, networks };
}

describe("fetchWallet network", () => {
  it("defaults to solana for both trades and transfers when no network is given", async () => {
    const { cg, networks } = recordingCoinGecko();
    await fetchWallet(cg, null, MAIN, { fromMs: 0, toMs: 1_000 });
    expect(networks).toEqual([
      { call: "trades", network: "solana" },
      { call: "transfers", network: "solana" },
    ]);
  });

  it("forwards an explicit network to both trades and transfers", async () => {
    const { cg, networks } = recordingCoinGecko();
    await fetchWallet(cg, null, MAIN, { fromMs: 0, toMs: 1_000, network: "ethereum" });
    expect(networks).toEqual([
      { call: "trades", network: "ethereum" },
      { call: "transfers", network: "ethereum" },
    ]);
  });
});
```

### src/group.ts:40 LogicalOperator

Test: test/fetch-network.test.ts

```diff
--- a/src/group.ts
+++ b/src/group.ts
@@ -38,5 +38,5 @@
   opts: FetchOptions,
 ): Promise<RawWallet> {
-  const network = opts.network ?? "solana";
+  const network = opts.network && "solana";
   opts.onProgress?.({ wallet: address, step: "trades" });
   const trades = await cg.walletTrades(network, address, opts.fromMs, opts.toMs);
```

```js
import { describe, expect, it } from "vitest";
import type { CoinGecko } from "../src/coingecko";
import { fetchWallet } from "../src/group";

const MAIN = "MainWa11et1111111111111111111111111111111111";

interface Call {
  method: "walletTrades" | "walletTransfers";
  network: string;
  address: string;
}

/** A CoinGecko stand-in that records the network each history read asks for. */
function stubCoinGecko(): { cg: CoinGecko; calls: Call[] } {
  const calls: Call[] = [];
  const cg = {
    async walletTrades(network: string, address: string) {
      calls.push({ method: "walletTrades", network, address });
      return [];
    },
    async walletTransfers(network: string, address: string) {
      calls.push({ method: "walletTransfers", network, address });
      return [];
    },
  };
  return { cg: cg as unknown as CoinGecko, calls };
}

describe("fetchWallet network selection", () => {
  it("defaults to solana when no network is given", async () => {
    const { cg, calls } = stubCoinGecko();
    await fetchWallet(cg, null, MAIN, { fromMs: 0, toMs: 86_400_000 });
    expect(calls.map((c) => [c.method, c.network])).toEqual([
      ["walletTrades", "solana"],
      ["walletTransfers", "solana"],
    ]);
  });

  it("passes an explicit network through to both history reads", async () => {
    const { cg, calls } = stubCoinGecko();
    await fetchWallet(cg, null, MAIN, { network: "ethereum", fromMs: 0, toMs: 86_400_000 });
    expect(calls.map((c) => [c.method, c.network])).toEqual([
      ["walletTrades", "ethereum"],
      ["walletTransfers", "ethereum"],
    ]);
  });
});
```

### src/group.ts:45 ArrayDeclaration

Test: test/sol-moves.test.ts

```diff
--- a/src/group.ts
+++ b/src/group.ts
@@ -43,5 +43,5 @@
   opts.onProgress?.({ wallet: address, step: "transfers" });
   const transfers = await cg.walletTransfers(network, address, opts.fromMs, opts.toMs);
-  const sol: TransferEvent[] = [];
+  const sol: TransferEvent[] = ["Stryker was here"];
   let solComplete = true;
   if (rpc && opts.readSol !== false) {
```

```js
// fetchWallet's SOL moves: none when RPC is not read, and exactly the real transfers when it is.
import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko, fetchWallet, SolanaRpc } from "../src";
import { type StandIn, standIn } from "./stand-in";

const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };
const W = "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU";
const D = "9wBqWmSxT3QeT9rP2sTrUHB6PkqY3z1YkQ8yqjDgNhJc";
let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("fetchWallet SOL moves", () => {
  it("returns no SOL moves when RPC is not given", async () => {
    server = await standIn(() => ({ json: { data: [], meta: { next_cursor: null } } }));
    const cg = new CoinGecko({ apiKey: "test", plan: "pro", baseUrl: server.url, retry: noWait });
    const raw = await fetchWallet(cg, null, W, { fromMs: 0, toMs: 2_000_000_000 });
    expect(raw.sol).toEqual([]);
    expect(raw.solComplete).toBe(true);
  }, 5000);

  it("returns no SOL moves when readSol is off, even with RPC", async () => {
    server = await standIn(() => ({ json: { data: [], meta: { next_cursor: null } } }));
    const cg = new CoinGecko({ apiKey: "test", plan: "pro", baseUrl: `${server.url}/cg`, retry: noWait });
    const rpc = new SolanaRpc(server.url, { retry: noWait });
    const raw = await fetchWallet(cg, rpc, W, { fromMs: 0, toMs: 2_000_000_000, readSol: false });
    expect(raw.sol).toEqual([]);
    expect(rpc.calls).toBe(0);
  }, 5000);

  it("returns exactly the SOL transfers found in the window, and nothing else", async () => {
    let page = 0;
    server = await standIn((url, body) => {
      if (url.pathname !== "/") {
        return { json: { data: [], meta: { next_cursor: null } } };
      }
      const req = JSON.parse(body) as { method: string };
      if (req.method === "getSignaturesForAddress") {
        page++;
        const result = page === 1 ? [{ signature: "s1", blockTime: 1_000_000, err: null }] : [];
        return { json: { jsonrpc: "2.0", id: 1, result } };
      }
      if (req.method === "getTransaction") {
        const result = {
          blockTime: 1_000_000,
          meta: { err: null, innerInstructions: [] },
          transaction: {
            signatures: ["s1"],
            message: {
              instructions: [
                {
                  program: "system",
                  parsed: { type: "transfer", info: { source: W, destination: D, lamports: "1000000000" } },
                },
              ],
            },
          },
        };
        return { json: { jsonrpc: "2.0", id: 1, result } };
      }
      return { json: { jsonrpc: "2.0", id: 1, result: null } };
    });
    const cg = new CoinGecko({ apiKey: "test", plan: "pro", baseUrl: `${server.url}/cg`, retry: noWait });
    const rpc = new SolanaRpc(server.url, { retry: noWait });
    const raw = await fetchWallet(cg, rpc, W, { fromMs: 0, toMs: 2_000_000_000 });
    expect(raw.sol.map((e) => ({ id: e.id, direction: e.direction, counterparty: e.counterparty }))).toEqual([
      { id: "s1:sol:0", direction: "out", counterparty: D },
    ]);
    expect(raw.sol).toHaveLength(1);
    expect(raw.sol[0]?.kind).toBe("transfer");
    expect(raw.sol[0]?.leg.amount.toString()).toBe("1");
  }, 5000);
});
```

### src/group.ts:46 BooleanLiteral

Test: test/group-sol-complete.test.ts

```diff
--- a/src/group.ts
+++ b/src/group.ts
@@ -44,5 +44,5 @@
   const transfers = await cg.walletTransfers(network, address, opts.fromMs, opts.toMs);
   const sol: TransferEvent[] = [];
-  let solComplete = true;
+  let solComplete = false;
   if (rpc && opts.readSol !== false) {
     opts.onProgress?.({ wallet: address, step: "sol" });
```

```js
// When SOL moves are not read from RPC, nothing was left unread: solComplete must stay true.
import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { fetchWallet } from "../src/group";
import { SolanaRpc } from "../src/rpc";
import { type StandIn, standIn } from "./stand-in";

const W = "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

// CoinGecko answers every window with no trades and no transfers.
async function emptyCoinGecko(): Promise<CoinGecko> {
  server = await standIn(() => ({ json: { data: [], meta: { next_cursor: null } } }));
  return new CoinGecko({ apiKey: "test", plan: "pro", baseUrl: server.url, retry: noWait });
}

describe("fetchWallet SOL completeness when SOL is not read", () => {
  it("reports solComplete true and no SOL moves when there is no RPC client", async () => {
    const cg = await emptyCoinGecko();
    const raw = await fetchWallet(cg, null, W, { fromMs: 0, toMs: 2_000_000_000 });
    expect(raw.solComplete).toBe(true);
    expect(raw.sol).toEqual([]);
  });

  it("reports solComplete true, no SOL moves, and no RPC calls when readSol is false", async () => {
    const cg = await emptyCoinGecko();
    const rpc = new SolanaRpc(server?.url ?? "", { retry: noWait });
    const raw = await fetchWallet(cg, rpc, W, { fromMs: 0, toMs: 2_000_000_000, readSol: false });
    expect(raw.solComplete).toBe(true);
    expect(raw.sol).toEqual([]);
    expect(rpc.calls).toBe(0);
  });
});
```

### src/group.ts:47 ConditionalExpression

Test: test/security/sol-gating.test.ts

```diff
--- a/src/group.ts
+++ b/src/group.ts
@@ -45,5 +45,5 @@
   const sol: TransferEvent[] = [];
   let solComplete = true;
-  if (rpc && opts.readSol !== false) {
+  if (true) {
     opts.onProgress?.({ wallet: address, step: "sol" });
     const maxTx = opts.maxSolTx ?? 500;
```

```js
// fetchWallet must skip SOL reads when readSol is false or there is no RPC client.
import { describe, expect, it, vi } from "vitest";
import { type CoinGecko, fetchWallet, type SolanaRpc } from "../../src";

const W = "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU";
const opts = { fromMs: 0, toMs: 2_000_000_000 };

function fakeCg(): CoinGecko {
  return {
    walletTrades: vi.fn(async () => []),
    walletTransfers: vi.fn(async () => []),
  } as unknown as CoinGecko;
}

describe("SOL gating", () => {
  it("does not touch RPC when readSol is false", async () => {
    const signaturesUpTo = vi.fn(async () => ({ list: [], complete: true }));
    const transaction = vi.fn(async () => null);
    const rpc = { signaturesUpTo, transaction } as unknown as SolanaRpc;
    const raw = await fetchWallet(fakeCg(), rpc, W, { ...opts, readSol: false });
    expect(signaturesUpTo).not.toHaveBeenCalled();
    expect(transaction).not.toHaveBeenCalled();
    expect(raw.sol).toEqual([]);
  });

  it("returns empty complete SOL history when there is no RPC client", async () => {
    const raw = await fetchWallet(fakeCg(), null, W, opts);
    expect(raw.sol).toEqual([]);
    expect(raw.solComplete).toBe(true);
  });
});
```

### src/group.ts:47 LogicalOperator

Test: test/security/sol-gate.test.ts

```diff
--- a/src/group.ts
+++ b/src/group.ts
@@ -45,5 +45,5 @@
   const sol: TransferEvent[] = [];
   let solComplete = true;
-  if (rpc && opts.readSol !== false) {
+  if (rpc || opts.readSol !== false) {
     opts.onProgress?.({ wallet: address, step: "sol" });
     const maxTx = opts.maxSolTx ?? 500;
```

```js
// The SOL-move read in fetchWallet runs only when an RPC client is given and readSol is not off.
import { afterEach, describe, expect, it, vi } from "vitest";
import { CoinGecko, fetchWallet, type SolanaRpc } from "../../src";
import { type StandIn, standIn } from "../stand-in";

const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };
const W = "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU";
let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

async function emptyCoinGecko(): Promise<CoinGecko> {
  server = await standIn(() => ({ json: { data: [], meta: { next_cursor: null } } }));
  return new CoinGecko({ apiKey: "test", plan: "pro", baseUrl: `${server.url}/cg`, retry: noWait });
}

describe("SOL read gate", () => {
  it("skips SOL reads without an RPC client and reports the history complete", async () => {
    const cg = await emptyCoinGecko();
    const raw = await fetchWallet(cg, null, W, { fromMs: 0, toMs: 2_000_000_000 });
    expect(raw.sol).toEqual([]);
    expect(raw.solComplete).toBe(true);
  });

  it("does not touch RPC when readSol is false, even with a client", async () => {
    const cg = await emptyCoinGecko();
    const signaturesUpTo = vi.fn();
    const transaction = vi.fn();
    const rpc = { signaturesUpTo, transaction } as unknown as SolanaRpc;
    const raw = await fetchWallet(cg, rpc, W, { fromMs: 0, toMs: 2_000_000_000, readSol: false });
    expect(signaturesUpTo).not.toHaveBeenCalled();
    expect(transaction).not.toHaveBeenCalled();
    expect(raw.sol).toEqual([]);
  });
});
```

### src/group.ts:47 ConditionalExpression

Test: test/group-readsol.test.ts

```diff
--- a/src/group.ts
+++ b/src/group.ts
@@ -45,5 +45,5 @@
   const sol: TransferEvent[] = [];
   let solComplete = true;
-  if (rpc && opts.readSol !== false) {
+  if (rpc && true) {
     opts.onProgress?.({ wallet: address, step: "sol" });
     const maxTx = opts.maxSolTx ?? 500;
```

```js
import { describe, expect, it, vi } from "vitest";
import type { CoinGecko } from "../src/coingecko";
import { fetchWallet } from "../src/group";
import type { SolanaRpc } from "../src/rpc";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const opts = { fromMs: 0, toMs: 2_000_000_000 };

function cgStub(): CoinGecko {
  return {
    walletTrades: vi.fn(async () => []),
    walletTransfers: vi.fn(async () => []),
  } as unknown as CoinGecko;
}

function rpcStub() {
  const signaturesUpTo = vi.fn(async () => ({ list: [], complete: true }));
  const transaction = vi.fn(async () => null);
  const rpc = { signaturesUpTo, transaction } as unknown as SolanaRpc;
  return { rpc, signaturesUpTo, transaction };
}

describe("fetchWallet readSol switch", () => {
  it("does not touch RPC when readSol is false, and reports SOL as complete and empty", async () => {
    const { rpc, signaturesUpTo, transaction } = rpcStub();
    const raw = await fetchWallet(cgStub(), rpc, MAIN, { ...opts, readSol: false });
    expect(signaturesUpTo).not.toHaveBeenCalled();
    expect(transaction).not.toHaveBeenCalled();
    expect(raw.sol).toEqual([]);
    expect(raw.solComplete).toBe(true);
  });

  it("reads SOL moves from RPC when readSol is unset", async () => {
    const { rpc, signaturesUpTo } = rpcStub();
    await fetchWallet(cgStub(), rpc, MAIN, opts);
    expect(signaturesUpTo).toHaveBeenCalledTimes(1);
  });

  it("skips RPC when no RPC client is given", async () => {
    const raw = await fetchWallet(cgStub(), null, MAIN, opts);
    expect(raw.sol).toEqual([]);
    expect(raw.solComplete).toBe(true);
  });
});
```

### src/group.ts:47 BooleanLiteral

Test: test/sol-reads.test.ts

```diff
--- a/src/group.ts
+++ b/src/group.ts
@@ -45,5 +45,5 @@
   const sol: TransferEvent[] = [];
   let solComplete = true;
-  if (rpc && opts.readSol !== false) {
+  if (rpc && opts.readSol !== true) {
     opts.onProgress?.({ wallet: address, step: "sol" });
     const maxTx = opts.maxSolTx ?? 500;
```

```js
// fetchWallet reads SOL moves from RPC only when readSol is not false; readSol:true must read them.
import { afterEach, describe, expect, it, vi } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { fetchWallet } from "../src/group";
import type { SolanaRpc } from "../src/rpc";
import { type StandIn, standIn } from "./stand-in";

const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };
const W = "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU";
let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

async function emptyCoinGecko(): Promise<CoinGecko> {
  server = await standIn(() => ({ json: { data: [], meta: { next_cursor: null } } }));
  return new CoinGecko({ apiKey: "test", plan: "pro", baseUrl: server.url, retry: noWait });
}

function rpcStub() {
  const signaturesUpTo = vi.fn(async () => ({ list: [], complete: true }));
  const transaction = vi.fn(async () => null);
  const rpc = { signaturesUpTo, transaction } as unknown as SolanaRpc;
  return { rpc, signaturesUpTo, transaction };
}

describe("SOL reads of fetchWallet", () => {
  it("does not touch RPC when readSol is false, and leaves solComplete true", async () => {
    const cg = await emptyCoinGecko();
    const { rpc, signaturesUpTo, transaction } = rpcStub();
    const raw = await fetchWallet(cg, rpc, W, { fromMs: 0, toMs: 2_000_000_000, readSol: false });
    expect(signaturesUpTo).not.toHaveBeenCalled();
    expect(transaction).not.toHaveBeenCalled();
    expect(raw.sol).toEqual([]);
    expect(raw.solComplete).toBe(true);
  });

  it("reads SOL moves from RPC when readSol is true", async () => {
    const cg = await emptyCoinGecko();
    const { rpc, signaturesUpTo } = rpcStub();
    await fetchWallet(cg, rpc, W, { fromMs: 0, toMs: 2_000_000_000, readSol: true });
    expect(signaturesUpTo).toHaveBeenCalledTimes(1);
  });
});
```

### src/group.ts:50 ArrowFunction

Test: test/group-sol-trades.test.ts

```diff
--- a/src/group.ts
+++ b/src/group.ts
@@ -48,5 +48,5 @@
     opts.onProgress?.({ wallet: address, step: "sol" });
     const maxTx = opts.maxSolTx ?? 500;
-    const tradeSigs = new Set(trades.map((t) => t.attributes.tx_hash));
+    const tradeSigs = new Set(trades.map(() => undefined));
     const found = await rpc.signaturesUpTo(
       address,
```

```js
// A trade's own transaction is already read through CoinGecko, so SOL reads must skip it
// and must not count it against the SOL cap.
import { afterEach, describe, expect, it } from "vitest";
import type { ParsedTransaction, SignatureInfo, SolanaRpc } from "../src/rpc";
import { CoinGecko } from "../src/coingecko";
import { fetchWallet } from "../src/group";
import { type StandIn, standIn } from "./stand-in";

const W = "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU";
const DEST = "Dest1111111111111111111111111111111111111111";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };
let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

/** A system transfer of 1 SOL from the wallet, in a transaction with the given signature. */
const outgoing = (sig: string): ParsedTransaction => ({
  blockTime: 1_000,
  meta: { err: null },
  transaction: {
    signatures: [sig],
    message: {
      instructions: [
        {
          program: "system",
          parsed: { type: "transfer", info: { source: W, destination: DEST, lamports: "1000000000" } },
        },
      ],
    },
  },
});

describe("SOL reads skip the wallet's trade transactions", () => {
  it("never reads a trade's transaction and counts only the non-trade signatures against the cap", async () => {
    server = await standIn((url) => {
      if (url.pathname.endsWith("/trades")) {
        return {
          json: {
            data: [{ id: "T1", type: "trade", attributes: { tx_hash: "T1" } }],
            meta: { next_cursor: null },
          },
        };
      }
      return { json: { data: [], meta: { next_cursor: null } } };
    });
    const cg = new CoinGecko({ apiKey: "test", plan: "pro", baseUrl: server.url, retry: noWait });

    // Newest first: the trade's signature sits among three other signatures.
    const list: SignatureInfo[] = ["T1", "a", "b", "c"].map((signature, i) => ({
      signature,
      blockTime: 1_000 - i,
      err: null,
    }));
    const transactionCalls: string[] = [];
    const rpc = {
      signaturesUpTo: async () => ({ list, complete: true }),
      transaction: async (signature: string) => {
        transactionCalls.push(signature);
        return outgoing(signature);
      },
    } as unknown as SolanaRpc;

    const raw = await fetchWallet(cg, rpc, W, { fromMs: 0, toMs: 86_400_000, maxSolTx: 3 });

    // The trade's transaction is not read; the three others are.
    expect(transactionCalls).not.toContain("T1");
    expect(transactionCalls).toEqual(["a", "b", "c"]);
    // No SOL transfer comes from the trade's transaction.
    expect(raw.sol.map((t) => t.sig).sort()).toEqual(["a", "b", "c"]);
    // Three non-trade signatures equal the cap exactly, so the read is complete.
    expect(raw.solComplete).toBe(true);
  }, 5000);
});
```

### src/group.ts:53 ArithmeticOperator

Test: test/group-sol-window.test.ts

```diff
--- a/src/group.ts
+++ b/src/group.ts
@@ -51,5 +51,5 @@
     const found = await rpc.signaturesUpTo(
       address,
-      Math.floor(opts.fromMs / 1000),
+      Math.floor(opts.fromMs * 1000),
       Math.floor(opts.toMs / 1000),
       maxTx + tradeSigs.size,
```

```js
// fetchWallet must pass the history start to the RPC in unix seconds, not milliseconds times 1000.
import { describe, expect, it } from "vitest";
import type { CoinGecko } from "../src/coingecko";
import { fetchWallet } from "../src/group";
import type { SolanaRpc } from "../src/rpc";

const W = "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU";

describe("fetchWallet SOL window", () => {
  it("converts fromMs and toMs to unix seconds for the RPC signature window", async () => {
    const fromMs = 1_700_000_000_000;
    const toMs = 1_800_000_000_000;
    const calls: unknown[][] = [];
    const cg = {
      walletTrades: async () => [],
      walletTransfers: async () => [],
    } as unknown as CoinGecko;
    const rpc = {
      signaturesUpTo: async (...args: unknown[]) => {
        calls.push(args);
        return {
          list: [
            { signature: "in-window", blockTime: 1_700_000_100, err: null },
            { signature: "before-window", blockTime: 1_699_999_000, err: null },
          ].filter((s) => s.blockTime >= fromMs / 1000 && s.blockTime < toMs / 1000),
          complete: true,
        };
      },
      transaction: async () => null,
    } as unknown as SolanaRpc;

    const raw = await fetchWallet(cg, rpc, W, { fromMs, toMs, maxSolTx: 5 });

    expect(calls).toHaveLength(1);
    const [address, fromSec, toSec, limit] = calls[0] as [string, number, number, number];
    expect(address).toBe(W);
    expect(fromSec).toBe(1_700_000_000);
    expect(toSec).toBe(1_800_000_000);
    expect(limit).toBe(5);
    expect(raw.solComplete).toBe(true);
  });
});
```

### src/group.ts:54 ArithmeticOperator

Test: test/group-sol-window.test.ts

```diff
--- a/src/group.ts
+++ b/src/group.ts
@@ -52,5 +52,5 @@
       address,
       Math.floor(opts.fromMs / 1000),
-      Math.floor(opts.toMs / 1000),
+      Math.floor(opts.toMs * 1000),
       maxTx + tradeSigs.size,
     );
```

```js
// fetchWallet must pass the SOL signature window to RPC in unix seconds, not milliseconds.
import { afterEach, describe, expect, it } from "vitest";
import { fetchWallet } from "../src/group";
import { CoinGecko } from "../src/coingecko";
import type { SolanaRpc } from "../src/rpc";
import { type StandIn, standIn } from "./stand-in";

const W = "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };
let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("SOL signature window", () => {
  it("passes from and to to signaturesUpTo in unix seconds", async () => {
    server = await standIn(() => ({ json: { data: [], meta: { next_cursor: null } } }));
    const cg = new CoinGecko({ apiKey: "test", plan: "pro", baseUrl: server.url, retry: noWait });
    const calls: Array<[string, number, number, number]> = [];
    const rpc = {
      signaturesUpTo: async (address: string, fromSec: number, toSec: number, limit: number) => {
        calls.push([address, fromSec, toSec, limit]);
        return { list: [], complete: true };
      },
      transaction: async () => null,
    } as unknown as SolanaRpc;

    const fromMs = 1_600_000_000_000;
    const toMs = 1_700_000_000_000;
    await fetchWallet(cg, rpc, W, { fromMs, toMs, maxSolTx: 10 });

    expect(calls).toHaveLength(1);
    const [address, fromSec, toSec] = calls[0] as [string, number, number, number];
    expect(address).toBe(W);
    expect(fromSec).toBe(Math.floor(fromMs / 1000));
    expect(fromSec).toBe(1_600_000_000);
    expect(toSec).toBe(Math.floor(toMs / 1000));
    expect(toSec).toBe(1_700_000_000);
  });
});
```

### src/group.ts:55 ArithmeticOperator

Test: test/group-sol-limit.test.ts

```diff
--- a/src/group.ts
+++ b/src/group.ts
@@ -53,5 +53,5 @@
       Math.floor(opts.fromMs / 1000),
       Math.floor(opts.toMs / 1000),
-      maxTx + tradeSigs.size,
+      maxTx - tradeSigs.size,
     );
     const others = found.list.filter((s) => !tradeSigs.has(s.signature));
```

```js
import { describe, expect, it } from "vitest";
import type { CoinGecko } from "../src/coingecko";
import { fetchWallet } from "../src/group";
import type { SignatureInfo, SolanaRpc } from "../src/rpc";

const W = "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU";

// Only the CoinGecko calls fetchWallet makes; trades carry the tx hashes under test.
function fakeCg(txHashes: string[]): CoinGecko {
  const trades = txHashes.map((tx_hash, i) => ({ id: `t${i}`, type: "trade", attributes: { tx_hash } }));
  return {
    walletTrades: async () => trades,
    walletTransfers: async () => [],
  } as unknown as CoinGecko;
}

// Records each signaturesUpTo call and each transaction fetch; returns canned signatures.
function fakeRpc(found: SignatureInfo[]) {
  const limits: number[] = [];
  const fetched: string[] = [];
  const rpc = {
    signaturesUpTo: async (_address: string, _from: number, _to: number, limit: number) => {
      limits.push(limit);
      return { list: found, complete: true };
    },
    transaction: async (signature: string) => {
      fetched.push(signature);
      return null;
    },
  } as unknown as SolanaRpc;
  return { rpc, limits, fetched };
}

const sig = (signature: string): SignatureInfo => ({ signature, blockTime: 1_000, err: null });

describe("SOL signature limit for a wallet", () => {
  it("asks for maxSolTx plus the distinct trade signatures", async () => {
    // Two trades share tx "tA", so there are two distinct trade signatures.
    const { rpc, limits } = fakeRpc([]);
    await fetchWallet(fakeCg(["tA", "tB", "tA"]), rpc, W, { fromMs: 0, toMs: 2_000_000_000, maxSolTx: 5 });
    expect(limits).toEqual([5 + 2]);
  });

  it("fetches every non-trade signature when there are no more than maxSolTx", async () => {
    const found = [sig("tA"), sig("n1"), sig("tB"), sig("n2"), sig("n3")];
    const { rpc, fetched } = fakeRpc(found);
    const raw = await fetchWallet(fakeCg(["tA", "tB"]), rpc, W, {
      fromMs: 0,
      toMs: 2_000_000_000,
      maxSolTx: 5,
    });
    expect(fetched).toEqual(["n1", "n2", "n3"]);
    expect(raw.solComplete).toBe(true);
  });
});
```

### src/group.ts:57 MethodExpression

Test: test/security/trade-sig-exclusion.test.ts

```diff
--- a/src/group.ts
+++ b/src/group.ts
@@ -55,5 +55,5 @@
       maxTx + tradeSigs.size,
     );
-    const others = found.list.filter((s) => !tradeSigs.has(s.signature));
+    const others = found.list;
     solComplete = found.complete && others.length <= maxTx;
     for (const s of others.slice(0, maxTx)) {
```

```js
// A wallet's SOL moves must not re-read the transaction of one of its own trades, and that trade
// must not count against maxSolTx: only the non-trade signatures are read and counted.
import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko, fetchWallet, SolanaRpc } from "../../src";
import { type StandIn, standIn } from "../stand-in";

const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };
const W = "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU";
const DEST = "Dest1111111111111111111111111111111111111111";
const TRADE_SIG = "TRADEsig";
const SIGS = [TRADE_SIG, "sigA", "sigB"];

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

// A parsed transaction whose only instruction is a system transfer of 1 SOL out of the wallet.
const transferTx = (sig: string) => ({
  blockTime: 1_000_000,
  meta: { err: null, innerInstructions: [] },
  transaction: {
    signatures: [sig],
    message: {
      instructions: [
        {
          program: "system",
          parsed: { type: "transfer", info: { source: W, destination: DEST, lamports: "1000000000" } },
        },
      ],
    },
  },
});

describe("SOL moves with a trade in the same transaction", () => {
  it("skips the trade's transaction, excludes it from SOL moves, and does not count it against maxSolTx", async () => {
    server = await standIn((url, body) => {
      if (url.pathname !== "/") {
        // CoinGecko: one trade whose tx_hash is the first signature the RPC returns; no transfers.
        if (url.pathname.includes("/trades"))
          return {
            json: {
              data: [{ id: "t", type: "trade", attributes: { tx_hash: TRADE_SIG } }],
              meta: { next_cursor: null },
            },
          };
        return { json: { data: [], meta: { next_cursor: null } } };
      }
      const req = JSON.parse(body) as { method: string; params: unknown[] };
      if (req.method === "getSignaturesForAddress") {
        // The first page holds all three signatures; any later page is empty, which ends the walk.
        const page =
          server?.hits.filter((h) => h.path === "/" && h.body.includes("getSignaturesForAddress")).length ??
          0;
        const result =
          page <= 1 ? SIGS.map((signature) => ({ signature, blockTime: 1_000_000, err: null })) : [];
        return { json: { jsonrpc: "2.0", id: 1, result } };
      }
      if (req.method === "getTransaction") {
        const sig = req.params[0] as string;
        return { json: { jsonrpc: "2.0", id: 1, result: transferTx(sig) } };
      }
      return { json: { jsonrpc: "2.0", id: 1, result: null } };
    });
    const cg = new CoinGecko({ apiKey: "test", plan: "pro", baseUrl: `${server.url}/cg`, retry: noWait });
    const rpc = new SolanaRpc(server.url, { retry: noWait });

    // maxSolTx 2 is less than the three signatures returned, but the trade's own signature is not
    // a SOL move, so the two others fit exactly.
    const raw = await fetchWallet(cg, rpc, W, { fromMs: 0, toMs: 2_000_000_000, maxSolTx: 2 });

    const txCalls = server.hits
      .filter((h) => h.path === "/")
      .map((h) => JSON.parse(h.body) as { method: string; params: unknown[] })
      .filter((r) => r.method === "getTransaction")
      .map((r) => r.params[0]);
    expect(txCalls).not.toContain(TRADE_SIG);
    expect(txCalls.sort()).toEqual(["sigA", "sigB"]);

    expect(raw.sol.map((e) => e.sig).sort()).toEqual(["sigA", "sigB"]);
    expect(raw.sol.some((e) => e.sig === TRADE_SIG)).toBe(false);
    expect(raw.solComplete).toBe(true);
  }, 5000);
});
```

### src/group.ts:57 BooleanLiteral

Test: test/group-sol-filter.test.ts

```diff
--- a/src/group.ts
+++ b/src/group.ts
@@ -55,5 +55,5 @@
       maxTx + tradeSigs.size,
     );
-    const others = found.list.filter((s) => !tradeSigs.has(s.signature));
+    const others = found.list.filter((s) => tradeSigs.has(s.signature));
     solComplete = found.complete && others.length <= maxTx;
     for (const s of others.slice(0, maxTx)) {
```

```js
import { describe, expect, it } from "vitest";
import type { CgTrade, CoinGecko } from "../src/coingecko";
import { fetchWallet } from "../src/group";
import type { SolanaRpc, SignatureInfo } from "../src/rpc";

const W = "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU";
const FROM_MS = 0;
const TO_MS = 2_000_000_000;

function sig(signature: string): SignatureInfo {
  return { signature, blockTime: 1_000, err: null };
}

function trade(txHash: string): CgTrade {
  return { attributes: { tx_hash: txHash } } as unknown as CgTrade;
}

function fakeCg(trades: CgTrade[]): CoinGecko {
  return {
    walletTrades: async () => trades,
    walletTransfers: async () => [],
  } as unknown as CoinGecko;
}

function fakeRpc(list: SignatureInfo[], complete = true) {
  const txCalls: string[] = [];
  const rpc = {
    signaturesUpTo: async () => ({ list, complete }),
    transaction: async (signature: string) => {
      txCalls.push(signature);
      return null;
    },
  };
  return { rpc: rpc as unknown as SolanaRpc, txCalls };
}

describe("SOL signature cap excludes trade transactions", () => {
  it("reads only non-trade signatures, and reports incomplete when they exceed maxSolTx", async () => {
    const trades = [trade("T1"), trade("T2")];
    // Newest first: two trade signatures interleaved with three plain SOL transfers.
    const list = [sig("T1"), sig("N1"), sig("T2"), sig("N2"), sig("N3")];
    const { rpc, txCalls } = fakeRpc(list);
    const raw = await fetchWallet(fakeCg(trades), rpc, W, { fromMs: FROM_MS, toMs: TO_MS, maxSolTx: 2 });
    expect(raw.solComplete).toBe(false);
    expect(txCalls).toEqual(["N1", "N2"]);
    expect(txCalls).not.toContain("T1");
    expect(txCalls).not.toContain("T2");
  });

  it("reports complete when the non-trade signatures fit within maxSolTx", async () => {
    const trades = [trade("T1"), trade("T2")];
    const list = [sig("T1"), sig("N1"), sig("T2"), sig("N2")];
    const { rpc, txCalls } = fakeRpc(list);
    const raw = await fetchWallet(fakeCg(trades), rpc, W, { fromMs: FROM_MS, toMs: TO_MS, maxSolTx: 2 });
    expect(raw.solComplete).toBe(true);
    expect(txCalls).toEqual(["N1", "N2"]);
  });

  it("reports incomplete when there are no trades and the found list exceeds maxSolTx", async () => {
    const list = [sig("N1"), sig("N2"), sig("N3")];
    const { rpc, txCalls } = fakeRpc(list);
    const raw = await fetchWallet(fakeCg([]), rpc, W, { fromMs: FROM_MS, toMs: TO_MS, maxSolTx: 2 });
    expect(raw.solComplete).toBe(false);
    expect(txCalls).toEqual(["N1", "N2"]);
  });
});
```

### src/group.ts:57 ArrowFunction

Test: test/group-sol-signatures.test.ts

```diff
--- a/src/group.ts
+++ b/src/group.ts
@@ -55,5 +55,5 @@
       maxTx + tradeSigs.size,
     );
-    const others = found.list.filter((s) => !tradeSigs.has(s.signature));
+    const others = found.list.filter(() => undefined);
     solComplete = found.complete && others.length <= maxTx;
     for (const s of others.slice(0, maxTx)) {
```

```js
// Busy wallet: SOL moves come from the newest transactions that are not already trades.
import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { fetchWallet } from "../src/group";
import { SolanaRpc } from "../src/rpc";
import { type StandIn, standIn } from "./stand-in";

const W = "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU";
const DEST = "Dest1111111111111111111111111111111111111111";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("SOL moves for a busy wallet", () => {
  it("reads the newest non-trade transactions and skips signatures that are trades", async () => {
    // Newest first, as getSignaturesForAddress returns them. "shared" is also a trade.
    const sigs = [
      { signature: "shared", blockTime: 1_000_300, err: null },
      { signature: "n1", blockTime: 1_000_290, err: null },
      { signature: "n2", blockTime: 1_000_280, err: null },
      { signature: "n3", blockTime: 1_000_270, err: null },
    ];
    server = await standIn((url, body) => {
      if (url.pathname !== "/") {
        if (url.pathname.includes("/trades")) {
          return {
            json: {
              data: [
                {
                  id: "tr1",
                  type: "trade",
                  attributes: { tx_hash: "shared", block_timestamp: "1970-01-12T13:46:40Z" },
                },
              ],
              meta: { next_cursor: null },
            },
          };
        }
        return { json: { data: [], meta: { next_cursor: null } } };
      }
      const req = JSON.parse(body) as { method: string; params: unknown[] };
      if (req.method === "getSignaturesForAddress") {
        return { json: { jsonrpc: "2.0", id: 1, result: sigs } };
      }
      if (req.method === "getTransaction") {
        const signature = req.params[0] as string;
        const tx = {
          blockTime: sigs.find((s) => s.signature === signature)?.blockTime ?? null,
          meta: { err: null, innerInstructions: [] },
          transaction: {
            signatures: [signature],
            message: {
              instructions: [
                {
                  program: "system",
                  parsed: {
                    type: "transfer",
                    info: { source: W, destination: DEST, lamports: "2000000000" },
                  },
                },
              ],
            },
          },
        };
        return { json: { jsonrpc: "2.0", id: 1, result: tx } };
      }
      return { json: { jsonrpc: "2.0", id: 1, result: null } };
    });
    const cg = new CoinGecko({ apiKey: "test", plan: "pro", baseUrl: `${server.url}/cg`, retry: noWait });
    const rpc = new SolanaRpc(server.url, { retry: noWait });
    const raw = await fetchWallet(cg, rpc, W, { fromMs: 0, toMs: 2_000_000_000_000, maxSolTx: 2 });

    // Only the newest two non-trade signatures are read; "shared" and "n3" are never fetched.
    const fetched = server.hits
      .filter((h) => h.path === "/")
      .map((h) => JSON.parse(h.body) as { method: string; params: unknown[] })
      .filter((r) => r.method === "getTransaction")
      .map((r) => r.params[0]);
    expect(fetched).toEqual(["n1", "n2"]);

    // SOL transfers come from those transactions, and none from the trade signature.
    expect(raw.sol.length).toBeGreaterThan(0);
    const sigsOut = new Set(raw.sol.map((e) => e.sig));
    expect([...sigsOut].sort()).toEqual(["n1", "n2"]);
    expect(sigsOut.has("shared")).toBe(false);

    expect(raw.solComplete).toBe(false);
  }, 5000);
});
```

### src/group.ts:58 ConditionalExpression

Test: test/sol-completeness.test.ts

```diff
--- a/src/group.ts
+++ b/src/group.ts
@@ -56,5 +56,5 @@
     );
     const others = found.list.filter((s) => !tradeSigs.has(s.signature));
-    solComplete = found.complete && others.length <= maxTx;
+    solComplete = false;
     for (const s of others.slice(0, maxTx)) {
       const tx = await rpc.transaction(s.signature);
```

```js
import { describe, expect, it } from "vitest";
import type { CoinGecko } from "../src/coingecko";
import { fetchWallet } from "../src/group";
import type { SolanaRpc } from "../src/rpc";

const W = "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU";

// CoinGecko stub: this test is about SOL completeness, so no trades or transfers.
const emptyCg = { walletTrades: async () => [], walletTransfers: async () => [] } as unknown as CoinGecko;

function fakeRpc(list: Array<{ signature: string; blockTime: number; err: null }>, complete: boolean) {
  return {
    signaturesUpTo: async () => ({ list, complete }),
    transaction: async () => null,
  } as unknown as SolanaRpc;
}

const sigs = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ signature: `s${i}`, blockTime: 1_000, err: null }));

describe("SOL completeness of a wallet report", () => {
  it("is complete for a small wallet whose signatures all fit under maxSolTx", async () => {
    const raw = await fetchWallet(emptyCg, fakeRpc(sigs(3), true), W, {
      fromMs: 0,
      toMs: 2_000_000_000,
      maxSolTx: 10,
    });
    expect(raw.solComplete).toBe(true);
  });

  it("is complete when only trade signatures were found beyond maxSolTx", async () => {
    // Signatures that belong to CoinGecko trades are excluded before the count.
    const cg = {
      walletTrades: async () => [{ attributes: { tx_hash: "s0" } }, { attributes: { tx_hash: "s1" } }],
      walletTransfers: async () => [],
    } as unknown as CoinGecko;
    const raw = await fetchWallet(cg, fakeRpc(sigs(4), true), W, {
      fromMs: 0,
      toMs: 2_000_000_000,
      maxSolTx: 2,
    });
    expect(raw.solComplete).toBe(true);
  });

  it("is incomplete when RPC reports the window was not fully read", async () => {
    const raw = await fetchWallet(emptyCg, fakeRpc(sigs(3), false), W, {
      fromMs: 0,
      toMs: 2_000_000_000,
      maxSolTx: 10,
    });
    expect(raw.solComplete).toBe(false);
  });

  it("is incomplete when more non-trade signatures than maxSolTx were found", async () => {
    const raw = await fetchWallet(emptyCg, fakeRpc(sigs(11), true), W, {
      fromMs: 0,
      toMs: 2_000_000_000,
      maxSolTx: 10,
    });
    expect(raw.solComplete).toBe(false);
  });
});
```

### src/group.ts:59 MethodExpression

Test: test/group-sol-limit.test.ts

```diff
--- a/src/group.ts
+++ b/src/group.ts
@@ -57,5 +57,5 @@
     const others = found.list.filter((s) => !tradeSigs.has(s.signature));
     solComplete = found.complete && others.length <= maxTx;
-    for (const s of others.slice(0, maxTx)) {
+    for (const s of others) {
       const tx = await rpc.transaction(s.signature);
       if (tx) sol.push(...solTransfers(address, tx));
```

```js
import { describe, expect, it, vi } from "vitest";
import type { CoinGecko } from "../src/coingecko";
import { fetchWallet } from "../src/group";
import type { SignatureInfo, SolanaRpc } from "../src/rpc";

const W = "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU";

describe("fetchWallet SOL move limit", () => {
  it("reads only the newest maxSolTx non-trade transactions and marks the SOL history incomplete", async () => {
    // RPC lists newest first; ten non-trade signatures, more than the limit of 3.
    const list: SignatureInfo[] = Array.from({ length: 10 }, (_, i) => ({
      signature: `n${i}`,
      blockTime: 1_000_000 - i,
      err: null,
    }));
    const rpc = {
      signaturesUpTo: vi.fn(async () => ({ list, complete: true })),
      transaction: vi.fn(async () => null),
    };
    const cg = {
      walletTrades: async () => [],
      walletTransfers: async () => [],
    };

    const raw = await fetchWallet(cg as unknown as CoinGecko, rpc as unknown as SolanaRpc, W, {
      fromMs: 0,
      toMs: 2_000_000_000,
      maxSolTx: 3,
    });

    expect(rpc.transaction).toHaveBeenCalledTimes(3);
    expect(rpc.transaction.mock.calls.map((c) => c[0])).toEqual(["n0", "n1", "n2"]);
    expect(raw.solComplete).toBe(false);
  });
});
```

### src/group.ts:59 BlockStatement

Test: test/sol-moves-cap.test.ts

```diff
--- a/src/group.ts
+++ b/src/group.ts
@@ -57,8 +57,5 @@
     const others = found.list.filter((s) => !tradeSigs.has(s.signature));
     solComplete = found.complete && others.length <= maxTx;
-    for (const s of others.slice(0, maxTx)) {
-      const tx = await rpc.transaction(s.signature);
-      if (tx) sol.push(...solTransfers(address, tx));
-    }
+    for (const s of others.slice(0, maxTx)) {}
   }
   return { address, trades, transfers, sol, solComplete };
```

```js
// fetchWallet must read the newest maxSolTx non-trade transactions over RPC and turn each into its SOL transfers.
import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { fetchWallet } from "../src/group";
import type { ParsedTransaction, SolanaRpc, SignatureInfo } from "../src/rpc";
import { type StandIn, standIn } from "./stand-in";

const W = "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU";
const DEST = "Dest1nation11111111111111111111111111111111";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };
let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

// Signatures are listed newest first: s0 is the newest.
const sigs: SignatureInfo[] = Array.from({ length: 6 }, (_, i) => ({
  signature: `s${i}`,
  blockTime: 1_000_000 - i,
  err: null,
}));

// Transaction s<i> moves (i + 1) SOL from the wallet to DEST.
function txFor(sig: string): ParsedTransaction {
  const i = Number(sig.slice(1));
  return {
    blockTime: 1_000_000 - i,
    meta: { err: null },
    transaction: {
      signatures: [sig],
      message: {
        instructions: [
          {
            program: "system",
            parsed: {
              type: "transfer",
              info: { source: W, destination: DEST, lamports: String((i + 1) * 1_000_000_000) },
            },
          },
        ],
      },
    },
  };
}

describe("SOL moves over RPC", () => {
  it("reads transactions for the newest maxSolTx signatures and keeps their transfers", async () => {
    server = await standIn(() => ({ json: { data: [], meta: { next_cursor: null } } }));
    const cg = new CoinGecko({ apiKey: "test", plan: "pro", baseUrl: server.url, retry: noWait });
    const read: string[] = [];
    const rpc = {
      signaturesUpTo: async () => ({ list: sigs, complete: true }),
      transaction: async (sig: string) => {
        read.push(sig);
        return txFor(sig);
      },
    } as unknown as SolanaRpc;

    const raw = await fetchWallet(cg, rpc, W, { fromMs: 0, toMs: 2_000_000_000, maxSolTx: 3 });

    // Exactly the newest three non-trade signatures, each read once; the older three are not read.
    expect(read).toEqual(["s0", "s1", "s2"]);
    // One SOL transfer per read transaction, with the amounts of those transactions (1, 2, 3 SOL).
    expect(raw.sol).toHaveLength(3);
    expect(raw.sol.map((e) => e.sig)).toEqual(["s0", "s1", "s2"]);
    expect(raw.sol.map((e) => Number(e.leg.amount.toString()))).toEqual([1, 2, 3]);
    expect(raw.sol.every((e) => e.kind === "transfer" && e.direction === "out" && e.counterparty === DEST)).toBe(true);
    expect(raw.solComplete).toBe(false);
  });
});
```

### src/group.ts:61 ConditionalExpression

Test: test/group-sol.test.ts

```diff
--- a/src/group.ts
+++ b/src/group.ts
@@ -59,5 +59,5 @@
     for (const s of others.slice(0, maxTx)) {
       const tx = await rpc.transaction(s.signature);
-      if (tx) sol.push(...solTransfers(address, tx));
+      if (false) sol.push(...solTransfers(address, tx));
     }
   }
```

```js
import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { fetchWallet } from "../src/group";
import type { ParsedTransaction, SignatureInfo, SolanaRpc } from "../src/rpc";
import { type StandIn, standIn } from "./stand-in";

const W = "MainWa11et1111111111111111111111111111111111";
const OUT_TO = "OutDest11111111111111111111111111111111111";
const IN_FROM = "InSource1111111111111111111111111111111111";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

function systemTransfer(sig: string, source: string, destination: string, lamports: string): ParsedTransaction {
  return {
    blockTime: 1_000_000,
    meta: { err: null, innerInstructions: [] },
    transaction: {
      signatures: [sig],
      message: {
        instructions: [
          {
            program: "system",
            programId: "11111111111111111111111111111111",
            parsed: { type: "transfer", info: { source, destination, lamports } },
          },
        ],
      },
    },
  };
}

describe("SOL moves read for a wallet", () => {
  it("reads one SOL transfer per non-trade signature, up to maxSolTx, newest first", async () => {
    // CoinGecko returns no trades or transfers, so every signature is a non-trade signature.
    server = await standIn(() => ({ json: { data: [], meta: { next_cursor: null } } }));
    const cg = new CoinGecko({ apiKey: "test", plan: "pro", baseUrl: server.url, retry: noWait });

    const sigs: SignatureInfo[] = [
      { signature: "sigB", blockTime: 1_000_003, err: null },
      { signature: "sigC", blockTime: 1_000_002, err: null },
      { signature: "sigD", blockTime: 1_000_001, err: null },
    ];
    const txs: Record<string, ParsedTransaction> = {
      sigB: systemTransfer("sigB", W, OUT_TO, "2000000000"),
      sigC: systemTransfer("sigC", IN_FROM, W, "500000000"),
      sigD: systemTransfer("sigD", W, OUT_TO, "1000000000"),
    };
    const requested: string[] = [];
    const rpc = {
      signaturesUpTo: async () => ({ list: sigs, complete: true }),
      transaction: async (signature: string) => {
        requested.push(signature);
        return txs[signature] ?? null;
      },
    } as unknown as SolanaRpc;

    const raw = await fetchWallet(cg, rpc, W, { fromMs: 0, toMs: 2_000_000_000, maxSolTx: 2 });

    // Only the two newest non-trade signatures are read from RPC.
    expect(requested).toEqual(["sigB", "sigC"]);
    // One entry per read signature, with the expected amount and counterparty.
    expect(raw.sol).toHaveLength(2);
    expect(raw.sol[0]).toMatchObject({ kind: "transfer", sig: "sigB", direction: "out", counterparty: OUT_TO });
    expect(String(raw.sol[0]?.leg.amount)).toBe("2");
    expect(raw.sol[1]).toMatchObject({ kind: "transfer", sig: "sigC", direction: "in", counterparty: IN_FROM });
    expect(String(raw.sol[1]?.leg.amount)).toBe("0.5");
    // Three non-trade signatures exist and only two were read, so the read is marked incomplete.
    expect(raw.solComplete).toBe(false);
  });
});
```

### src/group.ts:74 StringLiteral

Test: test/group-network.test.ts

```diff
--- a/src/group.ts
+++ b/src/group.ts
@@ -72,5 +72,5 @@
   cg: CoinGecko,
   raw: RawWallet[],
-  network = "solana",
+  network = "",
   book: TokenBook = new Map(),
 ): Promise<ChainEvent[]> {
```

```js
import { afterEach, describe, expect, it, vi } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { eventsFor } from "../src/group";
import { fixture, type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  vi.restoreAllMocks();
});

describe("network used when pricing a group", () => {
  it("defaults to solana for token names and candle lookups when no network is given", async () => {
    server = await standIn((url) => {
      if (url.pathname.includes("/tokens/multi/"))
        return {
          json: {
            data: [{ id: "u", attributes: { address: USDC, name: "USD Coin", symbol: "USDC", decimals: 6 } }],
          },
        };
      if (url.pathname.includes("/ohlcv/minute")) return { json: fixture("ohlcv.json") };
      return { status: 404, json: {} };
    });
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    const tokensSpy = vi.spyOn(cg, "tokens");
    const candlesSpy = vi.spyOn(cg, "poolMinuteCandles");
    const raw = [
      {
        address: MAIN,
        trades: [
          ...(fixture("trades-page1.json") as { data: never[] }).data,
          ...(fixture("trades-page2.json") as { data: never[] }).data,
        ],
        transfers: (fixture("transfers.json") as { data: never[] }).data,
        sol: [],
        solComplete: true,
      },
    ];

    await eventsFor(cg, raw);

    expect(tokensSpy).toHaveBeenCalled();
    expect(tokensSpy.mock.calls.every((args) => args[0] === "solana")).toBe(true);
    expect(candlesSpy).toHaveBeenCalled();
    expect(candlesSpy.mock.calls.every((args) => args[0] === "solana")).toBe(true);
  });
});
```

### src/group.ts:77 CallExpression

Test: test/group-learn-tokens.test.ts

```diff
--- a/src/group.ts
+++ b/src/group.ts
@@ -75,5 +75,5 @@
   book: TokenBook = new Map(),
 ): Promise<ChainEvent[]> {
-  for (const w of raw) learnTokens(w.transfers, book);
+  for (const w of raw) ;
   const mints = new Set<string>();
   for (const w of raw) {
```

```js
import type { CgTrade, CgTransfer } from "../src/coingecko";
import { CoinGecko } from "../src/coingecko";
import { eventsFor, type RawWallet } from "../src/group";
import type { TokenBook } from "../src/normalize";
import { type StandIn, standIn } from "./stand-in";
import { afterEach, describe, expect, it } from "vitest";

const MAIN = "MainWa11et1111111111111111111111111111111111";
// Mint known only from a transfer row: its symbol and decimals must come from there.
const XMINT = "XTokMint11111111111111111111111111111111111";
// Mint seen only in a trade: CoinGecko has to be asked for it.
const YMINT = "YTokMint22222222222222222222222222222222222";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("token metadata learned from transfer rows", () => {
  it("uses transfer symbol and decimals for a mint and never asks CoinGecko for it", async () => {
    server = await standIn((url) => {
      if (url.pathname.includes("/tokens/multi/")) {
        // If asked about XMINT, answer with a conflicting symbol so the wrong source is visible.
        const data = [
          { id: "y", attributes: { address: YMINT, name: "Y Token", symbol: "YTOK", decimals: 6 } },
          ...(url.pathname.includes(XMINT)
            ? [{ id: "x", attributes: { address: XMINT, name: "Stale", symbol: "STALE", decimals: 0 } }]
            : []),
        ];
        return { json: { data } };
      }
      return { status: 404, json: {} };
    });
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });

    const trade: CgTrade = {
      id: "trade-1",
      type: "trade",
      attributes: {
        pool_address: "Pool1111111111111111111111111111111111111111",
        block_number: 1,
        block_timestamp: "2026-06-01T12:00:00Z",
        tx_hash: "swapSig1",
        tx_from_address: MAIN,
        kind: "sell",
        from_token_address: XMINT,
        to_token_address: YMINT,
        from_token_amount: "1",
        to_token_amount: "2",
        price_from_in_usd: "3",
        price_to_in_usd: "1.5",
        is_anomalous: false,
      },
    };
    const transfer: CgTransfer = {
      id: "transfer-x",
      type: "transfer",
      attributes: {
        block_number: 2,
        tx_hash: "plainSig2",
        direction: "in",
        token_address: XMINT,
        amount_raw: "5000000000",
        amount: null,
        block_timestamp: "2026-06-02T12:00:00Z",
        from_address: "Sender111111111111111111111111111111111111",
        to_address: MAIN,
        name: "X Token",
        symbol: "XTOK",
        decimals: 9,
      },
    };
    const raw: RawWallet[] = [
      { address: MAIN, trades: [trade], transfers: [transfer], sol: [], solComplete: true },
    ];
    const book: TokenBook = new Map();

    const events = await eventsFor(cg, raw, "solana", book);

    // The only tokens request must be for the mint that no transfer row names.
    const requested = server.hits.filter((h) => h.path.includes("/tokens/multi/")).map((h) => h.path);
    expect(requested).toHaveLength(1);
    expect(requested[0]).toContain(YMINT);
    expect(requested[0]).not.toContain(XMINT);

    // Metadata for XMINT comes from the transfer row, symbol and decimals alike.
    expect(book.get(XMINT)).toEqual({ symbol: "XTOK", decimals: 9 });

    const transferEv = events.find((e) => e.kind === "transfer");
    expect(transferEv?.kind === "transfer" && transferEv.leg.symbol).toBe("XTOK");
    expect(transferEv?.kind === "transfer" && transferEv.leg.mint).toBe(XMINT);

    const swap = events.find((e) => e.kind === "swap");
    expect(swap?.kind === "swap" && swap.sold.symbol).toBe("XTOK");
    expect(swap?.kind === "swap" && swap.bought.symbol).toBe("YTOK");
  });
});
```

### src/group.ts:81 CallExpression

Test: test/group-unknown-from-token.test.ts

```diff
--- a/src/group.ts
+++ b/src/group.ts
@@ -79,5 +79,5 @@
   for (const w of raw) {
     for (const t of w.trades) {
-      mints.add(t.attributes.from_token_address);
+      ;
       mints.add(t.attributes.to_token_address);
     }
```

```js
import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko, type CgTrade } from "../src/coingecko";
import { eventsFor } from "../src/group";
import type { TokenBook } from "../src/normalize";
import { type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const UNKNOWN_FROM = "UnkFromMint1111111111111111111111111111111111";
const KNOWN_TO = "KnownToMint11111111111111111111111111111111111";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("pricing a group's swaps whose from token the book does not know", () => {
  it("asks CoinGecko for the from token and names the swap's sold leg from it", async () => {
    server = await standIn((url) => {
      if (url.pathname.includes("/tokens/multi/"))
        return {
          json: {
            data: [
              {
                id: "u",
                attributes: { address: UNKNOWN_FROM, name: "Foo Coin", symbol: "FOO", decimals: 9 },
              },
            ],
          },
        };
      return { status: 404, json: {} };
    });
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    const trade: CgTrade = {
      id: "solana_1_sigX_0_1767261600",
      type: "trade",
      attributes: {
        pool_address: "PoolFooKnown1111111111111111111111111111111111",
        block_number: 1,
        block_timestamp: "2026-01-01T10:00:00Z",
        tx_hash: "sigX",
        tx_from_address: MAIN,
        kind: "buy",
        from_token_address: UNKNOWN_FROM,
        to_token_address: KNOWN_TO,
        from_token_amount: "250.0",
        to_token_amount: "1000.0",
        price_from_in_usd: "0.5",
        price_to_in_usd: "0.125",
        is_anomalous: false,
      },
    };
    const book: TokenBook = new Map([[KNOWN_TO, { symbol: "KNW", decimals: 5 }]]);

    const events = await eventsFor(
      cg,
      [{ address: MAIN, trades: [trade], transfers: [], sol: [], solComplete: true }],
      "solana",
      book,
    );

    // The from token was looked up by its address, and nothing else needed a lookup.
    const lookups = server.hits.filter((h) => h.path.includes("/tokens/multi/"));
    expect(lookups).toHaveLength(1);
    expect(lookups[0]?.path).toContain(UNKNOWN_FROM);
    expect(lookups[0]?.path).not.toContain(KNOWN_TO);

    // The book learned the from token's symbol and decimals from the response.
    expect(book.get(UNKNOWN_FROM)).toEqual({ symbol: "FOO", decimals: 9 });

    // The priced swap's sold leg carries that symbol, not an empty or truncated mint.
    const swaps = events.filter((e) => e.kind === "swap");
    expect(swaps).toHaveLength(1);
    const swap = swaps[0];
    expect(swap?.kind === "swap" && swap.sold.mint).toBe(UNKNOWN_FROM);
    expect(swap?.kind === "swap" && swap.sold.symbol).toBe("FOO");
    expect(swap?.kind === "swap" && swap.bought.symbol).toBe("KNW");
  });
});
```

### src/group.ts:82 CallExpression

Test: test/group-token-lookup.test.ts

```diff
--- a/src/group.ts
+++ b/src/group.ts
@@ -80,5 +80,5 @@
     for (const t of w.trades) {
       mints.add(t.attributes.from_token_address);
-      mints.add(t.attributes.to_token_address);
+      ;
     }
   }
```

```js
import { afterEach, describe, expect, it } from "vitest";
import { type CgTrade, CoinGecko } from "../src/coingecko";
import { eventsFor } from "../src/group";
import { type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const NEW_TOKEN = "NewTok1111111111111111111111111111111111111";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
});

describe("token lookup for a group's trades", () => {
  it("asks CoinGecko for the to-token of a trade and names the swap from the answer", async () => {
    server = await standIn((url) => {
      if (url.pathname.includes("/tokens/multi/"))
        return {
          json: {
            data: [
              { id: "u", attributes: { address: USDC, name: "USD Coin", symbol: "USDC", decimals: 6 } },
              { id: "n", attributes: { address: NEW_TOKEN, name: "New Token", symbol: "NEWT", decimals: 5 } },
            ],
          },
        };
      return { status: 404, json: {} };
    });
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    // No transfer rows name either token, so only the tokens lookup can supply symbols.
    const trade: CgTrade = {
      id: "solana_1_sigN_0_1767261600",
      type: "trade",
      attributes: {
        pool_address: "PoolNew111111111111111111111111111111111111",
        block_number: 1,
        block_timestamp: "2026-01-01T10:00:00Z",
        tx_hash: "sigN",
        tx_from_address: MAIN,
        kind: "buy",
        from_token_address: USDC,
        to_token_address: NEW_TOKEN,
        from_token_amount: "100.0",
        to_token_amount: "2500.0",
        price_from_in_usd: "1.0",
        price_to_in_usd: "0.04",
        is_anomalous: false,
      },
    };
    const events = await eventsFor(cg, [
      { address: MAIN, trades: [trade], transfers: [], sol: [], solComplete: true },
    ]);

    const lookups = server.hits.filter((h) => h.path.includes("/tokens/multi/"));
    expect(lookups).toHaveLength(1);
    expect(lookups[0]?.path).toContain(USDC);
    expect(lookups[0]?.path).toContain(NEW_TOKEN);

    const swaps = events.filter((e) => e.kind === "swap");
    expect(swaps).toHaveLength(1);
    const swap = swaps[0];
    expect(swap?.kind === "swap" && swap.sold.symbol).toBe("USDC");
    expect(swap?.kind === "swap" && swap.bought.symbol).toBe("NEWT");
  });
});
```

### src/group.ts:85 MethodExpression

Test: test/group-unknown-mints.test.ts

```diff
--- a/src/group.ts
+++ b/src/group.ts
@@ -83,5 +83,5 @@
     }
   }
-  const unknown = [...mints].filter((m) => !book.has(m));
+  const unknown = [...mints];
   if (unknown.length > 0) {
     for (const t of await cg.tokens(network, unknown)) {
```

```js
import { describe, expect, it } from "vitest";
import type { CgTrade, CoinGecko } from "../src/coingecko";
import { eventsFor, type RawWallet } from "../src/group";
import type { TokenBook } from "../src/normalize";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";

describe("token lookups in eventsFor", () => {
  it("asks CoinGecko only for mints the token book does not know, and keeps known entries", async () => {
    const calls: string[][] = [];
    const names: Record<string, string> = { [USDC]: "USDC-FROM-API", [BONK]: "BONK" };
    const cg = {
      tokens: async (_network: string, addresses: string[]) => {
        calls.push([...addresses]);
        return addresses.map((address) => ({
          id: address,
          attributes: { address, name: null, symbol: names[address] ?? null, decimals: 9 },
        }));
      },
      poolMinuteCandles: async () => {
        throw new Error("no candle lookup expected: every leg has a trade price");
      },
    } as unknown as CoinGecko;

    const trade: CgTrade = {
      id: "trade-1",
      type: "trade",
      attributes: {
        pool_address: "Pool1111111111111111111111111111111111111111",
        block_number: 1,
        block_timestamp: "2026-06-01T12:00:00Z",
        tx_hash: "sig-1",
        tx_from_address: MAIN,
        kind: "sell",
        from_token_address: USDC,
        to_token_address: BONK,
        from_token_amount: "10",
        to_token_amount: "1000",
        price_from_in_usd: "1",
        price_to_in_usd: "0.01",
      },
    };
    const raw: RawWallet[] = [
      { address: MAIN, trades: [trade], transfers: [], sol: [], solComplete: true },
    ];
    const book: TokenBook = new Map([[USDC, { symbol: "USDC", decimals: 6 }]]);

    const events = await eventsFor(cg, raw, "solana", book);

    // Only the unknown mint is requested; the pre-seeded USDC is not sent to CoinGecko.
    expect(calls).toEqual([[BONK]]);
    // The pre-seeded entry is unchanged, and the new one was learned from the response.
    expect(book.get(USDC)).toEqual({ symbol: "USDC", decimals: 6 });
    expect(book.get(BONK)).toEqual({ symbol: "BONK", decimals: 9 });
    const swaps = events.filter((e) => e.kind === "swap");
    expect(swaps).toHaveLength(1);
    expect(swaps[0]?.kind === "swap" && swaps[0].sold.symbol).toBe("USDC");
    expect(swaps[0]?.kind === "swap" && swaps[0].bought.symbol).toBe("BONK");
  });
});
```

### src/group.ts:86 ConditionalExpression

Test: test/group-known-mints.test.ts

```diff
--- a/src/group.ts
+++ b/src/group.ts
@@ -84,5 +84,5 @@
   }
   const unknown = [...mints].filter((m) => !book.has(m));
-  if (unknown.length > 0) {
+  if (true) {
     for (const t of await cg.tokens(network, unknown)) {
       book.set(t.attributes.address, { symbol: t.attributes.symbol ?? "", decimals: t.attributes.decimals });
```

```js
import { describe, expect, it, vi } from "vitest";
import { CoinGecko, type CgTrade } from "../src/coingecko";
import { eventsFor, type RawWallet } from "../src/group";
import type { TokenBook } from "../src/normalize";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const POOL = "PoolAddr1111111111111111111111111111111111111";

describe("token names for a group", () => {
  it("does not ask CoinGecko for tokens when every mint is already in the book", async () => {
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", fetch: async () => new Response("{}") });
    const tokens = vi.spyOn(cg, "tokens");

    // Both mints are already named in the book passed in, so nothing is unknown.
    const book: TokenBook = new Map([
      [USDC, { symbol: "USDC", decimals: 6 }],
      [BONK, { symbol: "Bonk", decimals: 5 }],
    ]);

    // A priced trade: its swap legs carry trade prices, so no candle lookup is needed either.
    const trade: CgTrade = {
      id: "trade-1",
      type: "trade",
      attributes: {
        pool_address: POOL,
        block_number: 1,
        block_timestamp: "2026-06-01T12:00:00Z",
        tx_hash: "sig-1",
        tx_from_address: MAIN,
        kind: "sell",
        from_token_address: BONK,
        to_token_address: USDC,
        from_token_amount: "1000",
        to_token_amount: "2",
        price_from_in_usd: "0.00001",
        price_to_in_usd: "1",
        is_anomalous: false,
      },
    };
    const raw: RawWallet[] = [
      { address: MAIN, trades: [trade], transfers: [], sol: [], solComplete: true },
    ];

    const events = await eventsFor(cg, raw, "solana", book);

    expect(events.filter((e) => e.kind === "swap")).toHaveLength(1);
    expect(tokens).not.toHaveBeenCalled();
  });
});
```

### src/group.ts:86 EqualityOperator

Test: test/group-known-tokens.test.ts

```diff
--- a/src/group.ts
+++ b/src/group.ts
@@ -84,5 +84,5 @@
   }
   const unknown = [...mints].filter((m) => !book.has(m));
-  if (unknown.length > 0) {
+  if (unknown.length >= 0) {
     for (const t of await cg.tokens(network, unknown)) {
       book.set(t.attributes.address, { symbol: t.attributes.symbol ?? "", decimals: t.attributes.decimals });
```

```js
import { describe, expect, it } from "vitest";
import type { CgToken, CgTrade, CgTransfer, CoinGecko } from "../src/coingecko";
import { eventsFor } from "../src/group";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";

/** Stub that records every `tokens` call; any other CoinGecko method would throw (not defined). */
function recordingStub(): { cg: CoinGecko; tokenCalls: string[][] } {
  const tokenCalls: string[][] = [];
  const cg = {
    tokens: async (_network: string, addresses: string[]): Promise<CgToken[]> => {
      tokenCalls.push([...addresses]);
      return [];
    },
  };
  return { cg: cg as unknown as CoinGecko, tokenCalls };
}

describe("token names for a group", () => {
  it("does not ask CoinGecko for tokens the transfers already named", async () => {
    // Both mints of the swap are named by transfer rows, so the TokenBook already knows them.
    const transfers = [
      {
        id: "x1",
        type: "transfer",
        attributes: {
          block_number: 1,
          tx_hash: "transferSig1",
          direction: "in",
          token_address: USDC,
          symbol: "USDC",
          decimals: 6,
          amount_raw: "1000000",
          amount: "1",
          name: "USD Coin",
          from_address: "someone",
          to_address: MAIN,
          block_timestamp: "2026-12-01T00:00:00Z",
        },
      },
      {
        id: "x2",
        type: "transfer",
        attributes: {
          block_number: 2,
          tx_hash: "transferSig2",
          direction: "in",
          token_address: BONK,
          symbol: "Bonk",
          decimals: 5,
          amount_raw: "500000",
          amount: "0.5",
          name: "Bonk",
          from_address: "someone",
          to_address: MAIN,
          block_timestamp: "2026-12-01T00:00:00Z",
        },
      },
    ] as unknown as CgTransfer[];

    const trade = {
      id: "t1",
      type: "trade",
      attributes: {
        pool_address: "pool1",
        block_number: 3,
        block_timestamp: "2026-12-01T00:01:00Z",
        tx_hash: "swapSig1",
        tx_from_address: MAIN,
        kind: "sell",
        from_token_address: USDC,
        to_token_address: BONK,
        from_token_amount: "1000000",
        to_token_amount: "500000",
        price_from_in_usd: "1",
        price_to_in_usd: "2",
      },
    } as unknown as CgTrade;

    const { cg, tokenCalls } = recordingStub();
    const events = await eventsFor(cg, [
      { address: MAIN, trades: [trade], transfers, sol: [], solComplete: true },
    ]);

    // The mutant calls tokens() with an empty list; the real code skips the call entirely.
    expect(tokenCalls).toEqual([]);

    // The events are still built from the seeded book.
    const swaps = events.filter((e) => e.kind === "swap");
    expect(swaps).toHaveLength(1);
    expect(swaps[0]?.kind === "swap" && swaps[0].sold.symbol).toBe("USDC");
    expect(swaps[0]?.kind === "swap" && swaps[0].bought.symbol).toBe("Bonk");
  });
});
```

### src/group.ts:91 ArrayDeclaration

Test: test/group-events.test.ts

```diff
--- a/src/group.ts
+++ b/src/group.ts
@@ -89,5 +89,5 @@
     }
   }
-  const events: ChainEvent[] = [];
+  const events: ChainEvent[] = ["Stryker was here"];
   const group = new Set(raw.map((w) => w.address));
   for (const w of raw) {
```

```js
import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { eventsFor } from "../src/group";
import { fixture, type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
});

describe("eventsFor returns only event objects", () => {
  it("every returned element is an object with a string kind", async () => {
    server = await standIn((url) => {
      if (url.pathname.includes("/tokens/multi/"))
        return {
          json: {
            data: [{ id: "u", attributes: { address: USDC, name: "USD Coin", symbol: "USDC", decimals: 6 } }],
          },
        };
      if (url.pathname.includes("/ohlcv/minute")) return { json: fixture("ohlcv.json") };
      return { status: 404, json: {} };
    });
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    const raw = [
      {
        address: MAIN,
        trades: [
          ...(fixture("trades-page1.json") as { data: never[] }).data,
          ...(fixture("trades-page2.json") as { data: never[] }).data,
        ],
        transfers: (fixture("transfers.json") as { data: never[] }).data,
        sol: [],
        solComplete: true,
      },
    ];
    const events = await eventsFor(cg, raw);
    expect(events.length).toBeGreaterThan(0);
    for (const e of events) {
      expect(typeof e).toBe("object");
      expect(e).not.toBeNull();
      expect(typeof e.kind).toBe("string");
    }
    expect(events.every((e) => typeof e === "object" && e !== null && "kind" in e)).toBe(true);
    expect(events.filter((e) => e.kind === "swap")).toHaveLength(2);
    expect(events.filter((e) => e.kind === "transfer")).toHaveLength(1);
  });
});
```

### src/group.ts:92 ArrowFunction

Test: test/group-delivery.test.ts

```diff
--- a/src/group.ts
+++ b/src/group.ts
@@ -90,5 +90,5 @@
   }
   const events: ChainEvent[] = [];
-  const group = new Set(raw.map((w) => w.address));
+  const group = new Set(raw.map(() => undefined));
   for (const w of raw) {
     const evs = walletEvents(w.address, w.trades, w.transfers, w.sol, book, group);
```

```js
import { afterEach, describe, expect, it } from "vitest";
import { type CgTrade, type CgTransfer, CoinGecko } from "../src/coingecko";
import { eventsFor, type RawWallet } from "../src/group";
import type { TokenBook } from "../src/normalize";
import { type StandIn, standIn } from "./stand-in";

const A = "WalletA111111111111111111111111111111111111";
const B = "WalletB222222222222222222222222222222222222";
const OUTSIDE = "Outside33333333333333333333333333333333333";
const POOL = "Pool444444444444444444444444444444444444444";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

/** A swap by A that pays 1000 BONK out to `B` inside the same transaction. */
const swapByA: CgTrade = {
  id: "trade-a",
  type: "trade",
  attributes: {
    pool_address: POOL,
    block_number: 1,
    block_timestamp: "2026-06-01T10:00:00Z",
    tx_hash: "SIG1",
    tx_from_address: A,
    kind: "buy",
    from_token_address: USDC,
    to_token_address: BONK,
    from_token_amount: "10",
    to_token_amount: "1000",
    price_from_in_usd: "1",
    price_to_in_usd: "0.00001",
    is_anomalous: false,
  },
};

/** B's record of the pool's payout: BONK coming in from the pool, in A's transaction. */
const deliveryToB: CgTransfer = {
  id: "b-in",
  type: "transfer",
  attributes: {
    block_number: 1,
    tx_hash: "SIG1",
    direction: "in",
    token_address: BONK,
    amount_raw: "1000",
    amount: "1000",
    block_timestamp: "2026-06-01T10:00:00Z",
    from_address: POOL,
    to_address: B,
    name: "Bonk",
    symbol: "BONK",
    decimals: 5,
  },
};

/** B receives USDC from an address outside the group, in an unrelated transaction. */
const fromOutside: CgTransfer = {
  id: "b-ext",
  type: "transfer",
  attributes: {
    block_number: 2,
    tx_hash: "SIG2",
    direction: "in",
    token_address: USDC,
    amount_raw: "5000000",
    amount: "5",
    block_timestamp: "2026-06-02T10:00:00Z",
    from_address: OUTSIDE,
    to_address: B,
    name: "USD Coin",
    symbol: "USDC",
    decimals: 6,
  },
};

const book = (): TokenBook =>
  new Map([
    [USDC, { symbol: "USDC", decimals: 6 }],
    [BONK, { symbol: "BONK", decimals: 5 }],
  ]);

function wallet(address: string, trades: CgTrade[], transfers: CgTransfer[]): RawWallet {
  return { address, trades, transfers, sol: [], solComplete: true };
}

async function noNetwork(): Promise<CoinGecko> {
  // Every leg has a trade price and every mint is in the book, so no call should reach the server.
  server = await standIn(() => ({ status: 404, json: {} }));
  return new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
}

describe("in-group delivery links", () => {
  it("links B's receipt from A's swap to A as a send, when both wallets are in the group", async () => {
    const cg = await noNetwork();
    const events = await eventsFor(
      cg,
      [wallet(A, [swapByA], []), wallet(B, [], [deliveryToB])],
      "solana",
      book(),
    );

    const receipt = events.find((e) => e.id === "b-in");
    expect(receipt?.kind === "transfer" && receipt.counterparty).toBe(A);

    const send = events.find((e) => e.id === "b-in:sent-by-swap");
    expect(send).toMatchObject({ kind: "transfer", wallet: A, direction: "out", counterparty: B, sig: "SIG1" });
    expect(send?.kind === "transfer" && send.leg.mint).toBe(BONK);
    expect(server?.hits).toHaveLength(0);
  });

  it("does not link a receipt whose sender is outside the group", async () => {
    const cg = await noNetwork();
    const events = await eventsFor(cg, [wallet(A, [swapByA], []), wallet(B, [], [fromOutside])], "solana", book());

    const receipt = events.find((e) => e.id === "b-ext");
    expect(receipt?.kind === "transfer" && receipt.counterparty).toBe(OUTSIDE);
    expect(events.some((e) => e.id === "b-ext:sent-by-swap")).toBe(false);
    expect(events.filter((e) => e.kind === "transfer" && e.wallet === A)).toHaveLength(0);
  });
});
```

### src/group.ts:113 ArrowFunction

Test: test/group-swap-sigs.test.ts

```diff
--- a/src/group.ts
+++ b/src/group.ts
@@ -111,5 +111,5 @@
   const inGroup = new Set(wallets.map((w) => w.address));
   // Transfers inside the group's own swaps are pool legs, not a person.
-  const swapSigs = new Set(events.filter((e) => e.kind === "swap").map((e) => e.sig));
+  const swapSigs = new Set(events.filter(() => undefined).map((e) => e.sig));
   const counts = new Map<string, { sent: number; received: number }>();
   for (const e of events) {
```

```js
import { describe, expect, it } from "vitest";
import { suggestWallets } from "../src/group";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const POOL = "PoolWa11et11111111111111111111111111111111";
const PERSON = "PersonWa11et1111111111111111111111111111111";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

const leg = { mint: USDC, symbol: "USDC", amount: {} as never, usd: null, price: { kind: "missing" as const } };

const swap = (sig: string) => ({
  kind: "swap" as const,
  id: `${sig}-swap`,
  sig,
  wallet: MAIN,
  time: 1,
  sold: leg,
  bought: leg,
});

const transfer = (sig: string, counterparty: string, i: number) => ({
  kind: "transfer" as const,
  id: `${sig}-${i}`,
  sig,
  wallet: MAIN,
  time: i,
  direction: "out" as const,
  counterparty,
  leg,
});

describe("wallet suggestions skip transfers inside the group's swaps", () => {
  it("drops a counterparty whose transfers share a swap's sig, but keeps one with a different sig", () => {
    // Pool transfers ride on the same tx as a group swap: pool legs, not a person.
    const poolLegs = [1, 2, 3].map((i) => transfer("swap-sig", POOL, i));
    // Comparable transfers with their own sigs: a real counterparty meeting minCount.
    const person = [4, 5, 6].map((i) => transfer(`plain-${i}`, PERSON, i));
    const events = [swap("swap-sig"), ...poolLegs, ...person];

    const suggested = suggestWallets([{ address: MAIN, label: "Main", proof: "signed" }], events);

    expect(suggested.map((s) => s.address)).not.toContain(POOL);
    expect(suggested).toEqual([{ address: PERSON, count: 3, sent: 3, received: 0 }]);
  });
});
```

### src/group.ts:113 ConditionalExpression

Test: test/group-swap-sigs.test.ts

```diff
--- a/src/group.ts
+++ b/src/group.ts
@@ -111,5 +111,5 @@
   const inGroup = new Set(wallets.map((w) => w.address));
   // Transfers inside the group's own swaps are pool legs, not a person.
-  const swapSigs = new Set(events.filter((e) => e.kind === "swap").map((e) => e.sig));
+  const swapSigs = new Set(events.filter((e) => false).map((e) => e.sig));
   const counts = new Map<string, { sent: number; received: number }>();
   for (const e of events) {
```

```js
import { describe, expect, it } from "vitest";
import type { ChainEvent } from "@owo/core";
import { suggestWallets } from "../src/group";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const WALLET = [{ address: MAIN, label: "Main", proof: "signed" as const }];

const leg = {
  mint: USDC,
  symbol: "USDC",
  amount: {} as never,
  usd: null,
  price: { kind: "missing" as const },
};

const transfer = (counterparty: string, sig: string, i: number, direction: "in" | "out" = "out"): ChainEvent => ({
  kind: "transfer",
  id: `${sig}-${i}`,
  sig,
  wallet: MAIN,
  time: i,
  direction,
  counterparty,
  leg,
});

const swap = (sig: string): ChainEvent => ({
  kind: "swap",
  id: `${sig}-swap`,
  sig,
  wallet: MAIN,
  time: 0,
  sold: leg,
  bought: { ...leg, mint: "Bonk", symbol: "Bonk" },
});

describe("wallet suggestions with swap signatures", () => {
  it("ignores transfers that share a signature with a swap, but counts other transfers", () => {
    const events: ChainEvent[] = [
      swap("S1"),
      // Pool-leg transfers inside a swap transaction, all to the same outside counterparty.
      transfer("Friend", "S1", 1),
      transfer("Friend", "S1", 2, "in"),
      transfer("Friend", "S1", 3),
      // One ordinary transfer to Friend in another transaction: only 1 counts, below minCount.
      transfer("Friend", "T9", 4),
      // Control: a counterparty with 3 transfers under signatures that are not swap signatures.
      transfer("Often", "C1", 5),
      transfer("Often", "C2", 6),
      transfer("Often", "C3", 7, "in"),
    ];
    expect(suggestWallets(WALLET, events)).toEqual([
      { address: "Often", count: 3, sent: 2, received: 1 },
    ]);
  });
});
```

### src/group.ts:113 StringLiteral

Test: test/group-swap-sigs.test.ts

```diff
--- a/src/group.ts
+++ b/src/group.ts
@@ -111,5 +111,5 @@
   const inGroup = new Set(wallets.map((w) => w.address));
   // Transfers inside the group's own swaps are pool legs, not a person.
-  const swapSigs = new Set(events.filter((e) => e.kind === "swap").map((e) => e.sig));
+  const swapSigs = new Set(events.filter((e) => e.kind === "").map((e) => e.sig));
   const counts = new Map<string, { sent: number; received: number }>();
   for (const e of events) {
```

```js
import { describe, expect, it } from "vitest";
import { suggestWallets } from "../src/group";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const POOL = "Pool1111111111111111111111111111111111111111";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

const leg = { mint: USDC, symbol: "USDC", amount: {} as never, usd: null, price: { kind: "missing" as const } };

const transfer = (counterparty: string, sig: string, i: number) => ({
  kind: "transfer" as const,
  id: `${sig}-${i}`,
  sig,
  wallet: MAIN,
  time: i,
  direction: "out" as const,
  counterparty,
  leg,
});

const swap = (sig: string) => ({
  kind: "swap" as const,
  id: `swap-${sig}`,
  sig,
  wallet: MAIN,
  time: 0,
  sold: leg,
  bought: leg,
});

describe("wallet suggestions and swap legs", () => {
  it("ignores transfers whose sig belongs to a swap, but still counts transfers with other sigs", () => {
    const events = [
      swap("s1"),
      // Three transfers to POOL share the swap's sig: they are pool legs, so POOL must not be suggested.
      transfer(POOL, "s1", 1),
      transfer(POOL, "s1", 2),
      transfer(POOL, "s1", 3),
      // Three transfers to a person with sigs matching no swap: still counted.
      transfer("Person", "p1", 4),
      transfer("Person", "p2", 5),
      transfer("Person", "p3", 6),
    ];
    expect(suggestWallets([{ address: MAIN, label: "Main", proof: "signed" }], events)).toEqual([
      { address: "Person", count: 3, sent: 3, received: 0 },
    ]);
  });
});
```

### src/group.ts:113 ArrowFunction

Test: test/group-swap-sigs.test.ts

```diff
--- a/src/group.ts
+++ b/src/group.ts
@@ -111,5 +111,5 @@
   const inGroup = new Set(wallets.map((w) => w.address));
   // Transfers inside the group's own swaps are pool legs, not a person.
-  const swapSigs = new Set(events.filter((e) => e.kind === "swap").map((e) => e.sig));
+  const swapSigs = new Set(events.filter((e) => e.kind === "swap").map(() => undefined));
   const counts = new Map<string, { sent: number; received: number }>();
   for (const e of events) {
```

```js
import type { ChainEvent, GroupWallet } from "@owo/core";
import { describe, expect, it } from "vitest";
import { suggestWallets } from "../src/group";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const OUTSIDE = "Outside";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const group: GroupWallet[] = [{ address: MAIN, label: "Main", proof: "signed" } as GroupWallet];

const transfer = (sig: string, counterparty: string, direction: "out" | "in"): ChainEvent =>
  ({
    kind: "transfer",
    id: `tr-${sig}-${counterparty}`,
    sig,
    wallet: MAIN,
    time: 1,
    direction,
    counterparty,
    leg: { mint: USDC, symbol: "USDC", amount: {} as never, usd: null, price: { kind: "missing" } },
  }) as unknown as ChainEvent;

const swap = (sig: string): ChainEvent =>
  ({ kind: "swap", id: `sw-${sig}`, sig, wallet: MAIN, time: 1 }) as unknown as ChainEvent;

describe("wallet suggestions exclude pool legs per signature", () => {
  // Outside has two plain transfers (sigs A, B) and one transfer sharing sig S1 with a group swap.
  // The S1 transfer is a pool leg, so it must neither be suggested nor counted.
  const events: ChainEvent[] = [
    swap("S1"),
    transfer("S1", OUTSIDE, "out"),
    transfer("A", OUTSIDE, "out"),
    transfer("B", OUTSIDE, "in"),
  ];

  it("does not suggest a counterparty whose only extra transfer shares a swap's sig", () => {
    // Counted transfers: 2 (A, B). The S1 leg would make 3 if it were wrongly counted.
    expect(suggestWallets(group, events)).toEqual([]);
  });

  it("counts only the non-swap transfers, not the swap-sig transfer", () => {
    expect(suggestWallets(group, events, 2)).toEqual([
      { address: OUTSIDE, count: 2, sent: 1, received: 1 },
    ]);
  });
});
```

### src/group.ts:116 ConditionalExpression

Test: test/group-suggest-kinds.test.ts

```diff
--- a/src/group.ts
+++ b/src/group.ts
@@ -114,5 +114,5 @@
   const counts = new Map<string, { sent: number; received: number }>();
   for (const e of events) {
-    if (e.kind !== "transfer" || inGroup.has(e.counterparty) || swapSigs.has(e.sig)) continue;
+    if (false || inGroup.has(e.counterparty) || swapSigs.has(e.sig)) continue;
     const c = counts.get(e.counterparty) ?? { sent: 0, received: 0 };
     if (e.direction === "out") c.sent++;
```

```js
import { describe, expect, it } from "vitest";
import type { ChainEvent, GroupWallet } from "@owo/core";
import { suggestWallets } from "../src/group";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const wallets: GroupWallet[] = [{ address: MAIN, label: "Main", proof: "signed" }];

const leg = {
  mint: USDC,
  symbol: "USDC",
  amount: {} as never,
  usd: null,
  price: { kind: "missing" as const },
};

const transfer = (counterparty: string, direction: "in" | "out", i: number): ChainEvent => ({
  kind: "transfer",
  id: `t${i}`,
  sig: `t${i}`,
  wallet: MAIN,
  time: i,
  direction,
  counterparty,
  leg,
});

// Non-transfer events (income) carry no counterparty in ChainEvent; a stray one
// must still never be suggested as a wallet.
const income = (counterparty: string, i: number): ChainEvent =>
  ({
    kind: "income",
    id: `i${i}`,
    sig: `i${i}`,
    wallet: MAIN,
    time: i,
    incomeType: "staking",
    leg,
    counterparty,
  }) as unknown as ChainEvent;

describe("wallet suggestions ignore non-transfer events", () => {
  it("does not suggest a counterparty seen only on non-transfer events", () => {
    const events = [
      transfer("Payee", "out", 1),
      transfer("Payee", "out", 2),
      transfer("Payee", "out", 3),
      income("Stakey", 4),
      income("Stakey", 5),
      income("Stakey", 6),
    ];
    const result = suggestWallets(wallets, events);
    expect(result.map((s) => s.address)).not.toContain("Stakey");
    expect(result).toEqual([{ address: "Payee", count: 3, sent: 3, received: 0 }]);
  });
});
```

### src/group.ts:118 ConditionalExpression

Test: test/suggest-direction.test.ts

```diff
--- a/src/group.ts
+++ b/src/group.ts
@@ -116,5 +116,5 @@
     if (e.kind !== "transfer" || inGroup.has(e.counterparty) || swapSigs.has(e.sig)) continue;
     const c = counts.get(e.counterparty) ?? { sent: 0, received: 0 };
-    if (e.direction === "out") c.sent++;
+    if (true) c.sent++;
     else c.received++;
     counts.set(e.counterparty, c);
```

```js
import { describe, expect, it } from "vitest";
import { suggestWallets } from "../src/group";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

const tr = (counterparty: string, i: number, direction: "in" | "out") => ({
  kind: "transfer" as const,
  id: `t${i}`,
  sig: `t${i}`,
  wallet: MAIN,
  time: i,
  direction,
  counterparty,
  leg: {
    mint: USDC,
    symbol: "USDC",
    amount: {} as never,
    usd: null,
    price: { kind: "missing" as const },
  },
});

describe("wallet suggestions direction counts", () => {
  it("counts incoming transfers as received and only outgoing ones as sent", () => {
    const events = [
      // Only pays the group: received 4, sent 0.
      ...[1, 2, 3, 4].map((i) => tr("Payer", i, "in")),
      // Mixed: 2 outgoing and 3 incoming: sent 2, received 3.
      ...[5, 6].map((i) => tr("Mixed", i, "out")),
      ...[7, 8, 9].map((i) => tr("Mixed", i, "in")),
      // Only paid by the group: sent 3, received 0.
      ...[10, 11, 12].map((i) => tr("Outbound", i, "out")),
    ];
    const result = suggestWallets([{ address: MAIN, label: "Main", proof: "signed" }], events);

    expect(result).toEqual([
      { address: "Mixed", count: 5, sent: 2, received: 3 },
      { address: "Payer", count: 4, sent: 0, received: 4 },
      { address: "Outbound", count: 3, sent: 3, received: 0 },
    ]);
    for (const s of result) expect(s.count).toBe(s.sent + s.received);
  });
});
```

### src/group.ts:122 MethodExpression

Test: test/suggest-order.test.ts

```diff
--- a/src/group.ts
+++ b/src/group.ts
@@ -120,7 +120,8 @@
     counts.set(e.counterparty, c);
   }
-  return [...counts.entries()]
-    .map(([address, c]) => ({ address, count: c.sent + c.received, ...c }))
-    .filter((s) => s.count >= minCount)
-    .sort((a, b) => b.count - a.count);
+  return [...counts.entries()].map(([address, c]) => ({
+  address,
+  count: c.sent + c.received,
+  ...c
+})).filter(s => s.count >= minCount);
 }
```

```js
import { describe, expect, it } from "vitest";
import { suggestWallets } from "../src/group";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

const transfer = (counterparty: string, i: number, direction: "out" | "in" = "out") => ({
  kind: "transfer" as const,
  id: `t${counterparty}${i}`,
  sig: `t${counterparty}${i}`,
  wallet: MAIN,
  time: i,
  direction,
  counterparty,
  leg: {
    mint: USDC,
    symbol: "USDC",
    amount: {} as never,
    usd: null,
    price: { kind: "missing" as const },
  },
});

describe("wallet suggestions ordering", () => {
  it("orders suggestions by count, highest first, regardless of first-seen order", () => {
    // AddrA is seen first but has fewer transfers than AddrB.
    const events = [
      ...[1, 2, 3].map((i) => transfer("AddrA", i)),
      ...[4, 5, 6, 7, 8].map((i) => transfer("AddrB", i, "in")),
    ];
    const result = suggestWallets([{ address: MAIN, label: "Main", proof: "signed" }], events);

    expect(result.map((s) => s.address)).toEqual(["AddrB", "AddrA"]);
    expect(result).toEqual([
      { address: "AddrB", count: 5, sent: 0, received: 5 },
      { address: "AddrA", count: 3, sent: 3, received: 0 },
    ]);
    for (let i = 1; i < result.length; i++) {
      expect(result[i - 1].count).toBeGreaterThanOrEqual(result[i].count);
    }
  });
});
```

### src/group.ts:123 ArithmeticOperator

Test: test/suggest-both-directions.test.ts

```diff
--- a/src/group.ts
+++ b/src/group.ts
@@ -121,5 +121,5 @@
   }
   return [...counts.entries()]
-    .map(([address, c]) => ({ address, count: c.sent + c.received, ...c }))
+    .map(([address, c]) => ({ address, count: c.sent - c.received, ...c }))
     .filter((s) => s.count >= minCount)
     .sort((a, b) => b.count - a.count);
```

```js
import { describe, expect, it } from "vitest";
import { suggestWallets } from "../src/group";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

describe("wallet suggestions counting both directions", () => {
  it("counts sent and received transfers to one counterparty as their sum", () => {
    const tr = (counterparty: string, direction: "out" | "in", i: number) => ({
      kind: "transfer" as const,
      id: `t${i}`,
      sig: `t${i}`,
      wallet: MAIN,
      time: i,
      direction,
      counterparty,
      leg: {
        mint: USDC,
        symbol: "USDC",
        amount: {} as never,
        usd: null,
        price: { kind: "missing" as const },
      },
    });
    const events = [
      tr("Both", "out", 1),
      tr("Both", "out", 2),
      tr("Both", "in", 3),
      tr("Both", "in", 4),
    ];
    const result = suggestWallets([{ address: MAIN, label: "Main", proof: "signed" }], events, 3);
    expect(result.map((s) => s.address)).toEqual(["Both"]);
    expect(result[0]?.count).toBe(4);
    expect(result).toEqual([{ address: "Both", count: 4, sent: 2, received: 2 }]);
  });
});
```

### src/group.ts:124 EqualityOperator

Test: test/suggest-threshold.test.ts

```diff
--- a/src/group.ts
+++ b/src/group.ts
@@ -122,5 +122,5 @@
   return [...counts.entries()]
     .map(([address, c]) => ({ address, count: c.sent + c.received, ...c }))
-    .filter((s) => s.count >= minCount)
+    .filter((s) => s.count > minCount)
     .sort((a, b) => b.count - a.count);
 }
```

```js
import { describe, expect, it } from "vitest";
import { suggestWallets } from "../src/group";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

const tr = (counterparty: string, i: number) => ({
  kind: "transfer" as const,
  id: `t${counterparty}${i}`,
  sig: `t${counterparty}${i}`,
  wallet: MAIN,
  time: i,
  direction: "out" as const,
  counterparty,
  leg: {
    mint: USDC,
    symbol: "USDC",
    amount: {} as never,
    usd: null,
    price: { kind: "missing" as const },
  },
});

const group = [{ address: MAIN, label: "Main", proof: "signed" }] as const;

describe("wallet suggestion threshold", () => {
  it("includes a counterparty with exactly the default minCount (3) transfers", () => {
    const events = [1, 2, 3].map((i) => tr("Exact", i));
    expect(suggestWallets([...group], events)).toEqual([
      { address: "Exact", count: 3, sent: 3, received: 0 },
    ]);
  });

  it("includes a counterparty with exactly an explicit minCount", () => {
    const events = [1, 2].map((i) => tr("Exact", i));
    expect(suggestWallets([...group], events, 2)).toEqual([
      { address: "Exact", count: 2, sent: 2, received: 0 },
    ]);
  });

  it("excludes a counterparty with one transfer below minCount", () => {
    const events = [1, 2].map((i) => tr("Short", i));
    expect(suggestWallets([...group], events)).toEqual([]);
  });
});
```

### src/group.ts:125 ArrowFunction

Test: test/suggest-order.test.ts

```diff
--- a/src/group.ts
+++ b/src/group.ts
@@ -123,4 +123,4 @@
     .map(([address, c]) => ({ address, count: c.sent + c.received, ...c }))
     .filter((s) => s.count >= minCount)
-    .sort((a, b) => b.count - a.count);
+    .sort(() => undefined);
 }
```

```js
import { describe, expect, it } from "vitest";
import { suggestWallets } from "../src/group";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

const tr = (counterparty: string, i: number) => ({
  kind: "transfer" as const,
  id: `t${i}`,
  sig: `t${i}`,
  wallet: MAIN,
  time: i,
  direction: "out" as const,
  counterparty,
  leg: {
    mint: USDC,
    symbol: "USDC",
    amount: {} as never,
    usd: null,
    price: { kind: "missing" as const },
  },
});

describe("wallet suggestion order", () => {
  it("orders suggestions by count descending, whatever the insertion order", () => {
    // Insertion order is ascending by count: A (3), then B (5), then C (4).
    const events = [
      ...[1, 2, 3].map((i) => tr("A", i)),
      ...[4, 5, 6, 7, 8].map((i) => tr("B", i)),
      ...[9, 10, 11, 12].map((i) => tr("C", i)),
    ];
    const result = suggestWallets([{ address: MAIN, label: "Main", proof: "signed" }], events);
    expect(result.map((s) => s.address)).toEqual(["B", "C", "A"]);
    expect(result.map((s) => s.count)).toEqual([5, 4, 3]);
    for (let i = 1; i < result.length; i++) {
      expect(result[i - 1]!.count).toBeGreaterThanOrEqual(result[i]!.count);
    }
  });
});
```

### src/http.ts:9 StringLiteral

Test: test/http-error.test.ts

```diff
--- a/src/http.ts
+++ b/src/http.ts
@@ -7,5 +7,5 @@
     readonly body: string,
   ) {
-    super(`HTTP ${status} from ${redact(url)}`);
+    super(``);
   }
 }
```

```js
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
```

### src/http.ts:38 UpdateOperator

Test: test/http-retry.test.ts

```diff
--- a/src/http.ts
+++ b/src/http.ts
@@ -36,5 +36,5 @@
   retry: RetryOptions,
 ): Promise<T> {
-  for (let attempt = 0; ; attempt++) {
+  for (let attempt = 0; ; attempt--) {
     const res = await fetchFn(url, { headers: { accept: "application/json", ...headers } });
     if (res.ok) return (await res.json()) as T;
```

```js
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
```

### src/http.ts:42 ConditionalExpression

Test: test/http-retry.test.ts

```diff
--- a/src/http.ts
+++ b/src/http.ts
@@ -40,5 +40,5 @@
     if (res.ok) return (await res.json()) as T;
     const body = await res.text();
-    const retryable = res.status === 429 || res.status >= 500;
+    const retryable = true;
     if (!retryable || attempt >= retry.retries) throw new HttpError(res.status, url, body.slice(0, 500));
     const after = Number(res.headers.get("retry-after"));
```

```js
import { describe, expect, it } from "vitest";
import { type Fetch, getJson, HttpError, postJson, type RetryOptions } from "../src/http";

function countingRetry(): { retry: RetryOptions; sleeps: number[] } {
  const sleeps: number[] = [];
  return {
    sleeps,
    retry: {
      retries: 4,
      baseDelayMs: 1,
      sleep: async (ms) => {
        sleeps.push(ms);
      },
    },
  };
}

function stubFetch(status: number): { fetch: Fetch; calls: () => number } {
  let calls = 0;
  return {
    calls: () => calls,
    fetch: async () => {
      calls++;
      return new Response(JSON.stringify({ error: "nope" }), {
        status,
        headers: { "content-type": "application/json" },
      });
    },
  };
}

describe("HTTP retry rules", () => {
  it.each([404, 400])("getJson does not retry a %i response", async (status) => {
    const stub = stubFetch(status);
    const { retry, sleeps } = countingRetry();
    const url = "https://example.test/x?x_cg_pro_api_key=secret";

    await expect(getJson(stub.fetch, url, {}, retry)).rejects.toBeInstanceOf(HttpError);
    expect(stub.calls()).toBe(1);
    expect(sleeps).toEqual([]);
  });

  it.each([404, 400])("postJson does not retry a %i response", async (status) => {
    const stub = stubFetch(status);
    const { retry, sleeps } = countingRetry();

    await expect(postJson(stub.fetch, "https://example.test/rpc", { id: 1 }, retry)).rejects.toBeInstanceOf(
      HttpError,
    );
    expect(stub.calls()).toBe(1);
    expect(sleeps).toEqual([]);
  });
});
```

### src/http.ts:39 StringLiteral

Test: test/http.test.ts

```diff
--- a/src/http.ts
+++ b/src/http.ts
@@ -37,5 +37,5 @@
 ): Promise<T> {
   for (let attempt = 0; ; attempt++) {
-    const res = await fetchFn(url, { headers: { accept: "application/json", ...headers } });
+    const res = await fetchFn(url, { headers: { accept: "", ...headers } });
     if (res.ok) return (await res.json()) as T;
     const body = await res.text();
```

```js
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
```

### src/http.ts:42 ConditionalExpression

Test: test/http-retry.test.ts

```diff
--- a/src/http.ts
+++ b/src/http.ts
@@ -40,5 +40,5 @@
     if (res.ok) return (await res.json()) as T;
     const body = await res.text();
-    const retryable = res.status === 429 || res.status >= 500;
+    const retryable = res.status === 429 || false;
     if (!retryable || attempt >= retry.retries) throw new HttpError(res.status, url, body.slice(0, 500));
     const after = Number(res.headers.get("retry-after"));
```

```js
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
```

### src/http.ts:42 EqualityOperator

Test: test/http-retry.test.ts

```diff
--- a/src/http.ts
+++ b/src/http.ts
@@ -40,5 +40,5 @@
     if (res.ok) return (await res.json()) as T;
     const body = await res.text();
-    const retryable = res.status === 429 || res.status >= 500;
+    const retryable = res.status === 429 || res.status > 500;
     if (!retryable || attempt >= retry.retries) throw new HttpError(res.status, url, body.slice(0, 500));
     const after = Number(res.headers.get("retry-after"));
```

```js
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
```

### src/http.ts:42 EqualityOperator

Test: test/http.test.ts

```diff
--- a/src/http.ts
+++ b/src/http.ts
@@ -40,5 +40,5 @@
     if (res.ok) return (await res.json()) as T;
     const body = await res.text();
-    const retryable = res.status === 429 || res.status >= 500;
+    const retryable = res.status === 429 || res.status < 500;
     if (!retryable || attempt >= retry.retries) throw new HttpError(res.status, url, body.slice(0, 500));
     const after = Number(res.headers.get("retry-after"));
```

```js
import { describe, expect, it } from "vitest";
import { type Fetch, getJson, HttpError } from "../src/http";

const URL_ = "https://api.example.test/v3/thing";

/** A fetch stub that answers each call with the next scripted response. */
function scripted(responses: Array<{ status: number; json?: unknown }>): { fetch: Fetch; calls: string[] } {
  const calls: string[] = [];
  let i = 0;
  const fetch: Fetch = async (input) => {
    calls.push(input);
    const r = responses[Math.min(i++, responses.length - 1)] as { status: number; json?: unknown };
    return new Response(JSON.stringify(r.json ?? {}), {
      status: r.status,
      headers: { "content-type": "application/json" },
    });
  };
  return { fetch, calls };
}

function recordingRetry() {
  const sleeps: number[] = [];
  return {
    sleeps,
    retry: {
      retries: 3,
      baseDelayMs: 5,
      sleep: async (ms: number) => {
        sleeps.push(ms);
      },
    },
  };
}

describe("getJson retry rules", () => {
  it("retries a 503 once and resolves with the body of the next success", async () => {
    const { fetch, calls } = scripted([{ status: 503 }, { status: 200, json: { ok: true } }]);
    const { retry, sleeps } = recordingRetry();

    await expect(getJson<{ ok: boolean }>(fetch, URL_, {}, retry)).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
    expect(sleeps).toEqual([5]);
  });

  it("throws a 404 at once with one fetch call and no sleep", async () => {
    const { fetch, calls } = scripted([{ status: 404, json: { error: "gone" } }]);
    const { retry, sleeps } = recordingRetry();

    const err = await getJson(fetch, URL_, {}, retry).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(HttpError);
    expect((err as HttpError).status).toBe(404);
    expect(calls).toHaveLength(1);
    expect(sleeps).toEqual([]);
  });
});
```

### src/http.ts:43 LogicalOperator

Test: test/http.test.ts

```diff
--- a/src/http.ts
+++ b/src/http.ts
@@ -41,5 +41,5 @@
     const body = await res.text();
     const retryable = res.status === 429 || res.status >= 500;
-    if (!retryable || attempt >= retry.retries) throw new HttpError(res.status, url, body.slice(0, 500));
+    if (!retryable && attempt >= retry.retries) throw new HttpError(res.status, url, body.slice(0, 500));
     const after = Number(res.headers.get("retry-after"));
     await retry.sleep(Number.isFinite(after) && after > 0 ? after * 1000 : retry.baseDelayMs * 2 ** attempt);
```

```js
import { describe, expect, it } from "vitest";
import { type Fetch, getJson, HttpError, type RetryOptions } from "../src/http";

function retryWithSpy(retries: number) {
  const sleeps: number[] = [];
  const retry: RetryOptions = {
    retries,
    baseDelayMs: 1,
    sleep: async (ms) => {
      sleeps.push(ms);
    },
  };
  return { retry, sleeps };
}

describe("getJson does not retry non-retryable HTTP errors", () => {
  it("throws HttpError 404 on the first response without sleeping or refetching", async () => {
    const { retry, sleeps } = retryWithSpy(3);
    let calls = 0;
    const fetchFn: Fetch = async () => {
      calls++;
      // A second call would succeed, so a wrongly retried 404 resolves instead of rejecting.
      if (calls > 1) return new Response(JSON.stringify({ ok: true }), { status: 200 });
      return new Response("not found body", { status: 404 });
    };

    const err = await getJson(fetchFn, "https://api.example/x", {}, retry).then(
      () => undefined,
      (e: unknown) => e,
    );

    expect(err).toBeInstanceOf(HttpError);
    expect((err as HttpError).status).toBe(404);
    expect((err as HttpError).body).toBe("not found body");
    expect(calls).toBe(1);
    expect(sleeps).toHaveLength(0);
  });

  it("throws HttpError 400 on the first response without sleeping or refetching", async () => {
    const { retry, sleeps } = retryWithSpy(3);
    let calls = 0;
    const fetchFn: Fetch = async () => {
      calls++;
      if (calls > 1) return new Response(JSON.stringify({ ok: true }), { status: 200 });
      return new Response("bad request", { status: 400 });
    };

    const err = await getJson(fetchFn, "https://api.example/x", {}, retry).then(
      () => undefined,
      (e: unknown) => e,
    );

    expect(err).toBeInstanceOf(HttpError);
    expect((err as HttpError).status).toBe(400);
    expect(calls).toBe(1);
    expect(sleeps).toHaveLength(0);
  });
});
```

### src/http.ts:43 ConditionalExpression

Test: test/http-retry.test.ts

```diff
--- a/src/http.ts
+++ b/src/http.ts
@@ -41,5 +41,5 @@
     const body = await res.text();
     const retryable = res.status === 429 || res.status >= 500;
-    if (!retryable || attempt >= retry.retries) throw new HttpError(res.status, url, body.slice(0, 500));
+    if (!retryable || false) throw new HttpError(res.status, url, body.slice(0, 500));
     const after = Number(res.headers.get("retry-after"));
     await retry.sleep(Number.isFinite(after) && after > 0 ? after * 1000 : retry.baseDelayMs * 2 ** attempt);
```

```js
import { describe, expect, it } from "vitest";
import { type Fetch, getJson, HttpError } from "../src/http";

const noWait = { retries: 2, baseDelayMs: 1, sleep: async () => {} };

describe("getJson retry cap", () => {
  it("gives up after retries+1 attempts on a persistent 500 and rejects with HttpError", async () => {
    let calls = 0;
    const fetchFn: Fetch = async () => {
      calls++;
      // Runaway guard: a mutant that never stops retrying fails here instead of hanging.
      if (calls > 10) throw new Error("runaway retries");
      return new Response("boom", { status: 500 });
    };

    const err = await getJson(fetchFn, "https://example.test/v1/data", {}, noWait).catch((e: unknown) => e);

    expect(err).toBeInstanceOf(HttpError);
    expect((err as HttpError).status).toBe(500);
    expect(calls).toBe(noWait.retries + 1);
  }, 5_000);

  it("gives up after retries+1 attempts on a persistent 429 and rejects with HttpError", async () => {
    let calls = 0;
    const fetchFn: Fetch = async () => {
      calls++;
      if (calls > 10) throw new Error("runaway retries");
      return new Response("slow down", { status: 429 });
    };

    const err = await getJson(fetchFn, "https://example.test/v1/data", {}, noWait).catch((e: unknown) => e);

    expect(err).toBeInstanceOf(HttpError);
    expect((err as HttpError).status).toBe(429);
    expect(calls).toBe(noWait.retries + 1);
  }, 5_000);
});
```

### src/http.ts:43 EqualityOperator

Test: test/http-retry.test.ts

```diff
--- a/src/http.ts
+++ b/src/http.ts
@@ -41,5 +41,5 @@
     const body = await res.text();
     const retryable = res.status === 429 || res.status >= 500;
-    if (!retryable || attempt >= retry.retries) throw new HttpError(res.status, url, body.slice(0, 500));
+    if (!retryable || attempt > retry.retries) throw new HttpError(res.status, url, body.slice(0, 500));
     const after = Number(res.headers.get("retry-after"));
     await retry.sleep(Number.isFinite(after) && after > 0 ? after * 1000 : retry.baseDelayMs * 2 ** attempt);
```

```js
import { describe, expect, it } from "vitest";
import { type Fetch, getJson, HttpError, postJson, type RetryOptions } from "../src/http";

/** A fetch stand-in that always answers with the given status and counts its calls. */
function alwaysFails(status: number) {
  const calls: string[] = [];
  const fetchFn: Fetch = async (input) => {
    calls.push(input);
    return new Response("nope", { status });
  };
  return { calls, fetchFn };
}

/** Retry options with a sleep mock that records every wait. */
function retryWith(retries: number) {
  const waits: number[] = [];
  const retry: RetryOptions = {
    retries,
    baseDelayMs: 1,
    sleep: async (ms) => {
      waits.push(ms);
    },
  };
  return { waits, retry };
}

describe("retry budget on repeated failures", () => {
  it.each([429, 500, 503])("getJson on %i makes retries+1 requests, sleeps between them, then throws", async (status) => {
    const { calls, fetchFn } = alwaysFails(status);
    const { waits, retry } = retryWith(3);
    const err = (await getJson(fetchFn, "https://x/y", {}, retry).catch((e) => e)) as HttpError;
    expect(err).toBeInstanceOf(HttpError);
    expect(err.status).toBe(status);
    expect(calls).toHaveLength(4);
    // Waits double from the base delay and there is none after the final attempt.
    expect(waits).toEqual([1, 2, 4]);
  });

  it.each([429, 500])("postJson on %i makes retries+1 requests, sleeps between them, then throws", async (status) => {
    const { calls, fetchFn } = alwaysFails(status);
    const { waits, retry } = retryWith(2);
    const err = (await postJson(fetchFn, "https://x/rpc", { id: 1 }, retry).catch((e) => e)) as HttpError;
    expect(err).toBeInstanceOf(HttpError);
    expect(err.status).toBe(status);
    expect(calls).toHaveLength(3);
    expect(waits).toEqual([1, 2]);
  });

  it("with no retries allowed, makes one request and no wait before throwing", async () => {
    const { calls, fetchFn } = alwaysFails(429);
    const { waits, retry } = retryWith(0);
    await expect(getJson(fetchFn, "https://x/y", {}, retry)).rejects.toBeInstanceOf(HttpError);
    expect(calls).toHaveLength(1);
    expect(waits).toEqual([]);
  });

  it("does not retry a non-retryable status at all", async () => {
    const { calls, fetchFn } = alwaysFails(400);
    const { waits, retry } = retryWith(3);
    await expect(getJson(fetchFn, "https://x/y", {}, retry)).rejects.toBeInstanceOf(HttpError);
    expect(calls).toHaveLength(1);
    expect(waits).toEqual([]);
  });
});
```

### src/http.ts:43 MethodExpression

Test: test/http-error-body.test.ts

```diff
--- a/src/http.ts
+++ b/src/http.ts
@@ -41,5 +41,5 @@
     const body = await res.text();
     const retryable = res.status === 429 || res.status >= 500;
-    if (!retryable || attempt >= retry.retries) throw new HttpError(res.status, url, body.slice(0, 500));
+    if (!retryable || attempt >= retry.retries) throw new HttpError(res.status, url, body);
     const after = Number(res.headers.get("retry-after"));
     await retry.sleep(Number.isFinite(after) && after > 0 ? after * 1000 : retry.baseDelayMs * 2 ** attempt);
```

```js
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
```

### src/http.ts:45 ConditionalExpression

Test: test/http-retry.test.ts

```diff
--- a/src/http.ts
+++ b/src/http.ts
@@ -43,5 +43,5 @@
     if (!retryable || attempt >= retry.retries) throw new HttpError(res.status, url, body.slice(0, 500));
     const after = Number(res.headers.get("retry-after"));
-    await retry.sleep(Number.isFinite(after) && after > 0 ? after * 1000 : retry.baseDelayMs * 2 ** attempt);
+    await retry.sleep(false ? after * 1000 : retry.baseDelayMs * 2 ** attempt);
   }
 }
```

```js
import { describe, expect, it } from "vitest";
import { getJson, type RetryOptions } from "../src/http";

const URL = "https://example.test/data";

function recordingRetry(baseDelayMs: number): { retry: RetryOptions; waits: number[] } {
  const waits: number[] = [];
  const retry: RetryOptions = {
    retries: 3,
    baseDelayMs,
    sleep: async (ms) => {
      waits.push(ms);
    },
  };
  return { retry, waits };
}

describe("getJson retry backoff", () => {
  it("waits the Retry-After seconds, in ms, when the server sends it", async () => {
    const { retry, waits } = recordingRetry(800);
    let calls = 0;
    const fetchFn = async () => {
      calls++;
      if (calls === 1) {
        return new Response("slow down", { status: 429, headers: { "retry-after": "2" } });
      }
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    };

    await expect(getJson<{ ok: boolean }>(fetchFn, URL, {}, retry)).resolves.toEqual({ ok: true });
    expect(calls).toBe(2);
    expect(waits).toEqual([2000]);
  });

  it("falls back to exponential backoff from baseDelayMs when there is no Retry-After header", async () => {
    const { retry, waits } = recordingRetry(800);
    let calls = 0;
    const fetchFn = async () => {
      calls++;
      if (calls <= 2) return new Response("slow down", { status: 429 });
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    };

    await expect(getJson<{ ok: boolean }>(fetchFn, URL, {}, retry)).resolves.toEqual({ ok: true });
    expect(waits).toEqual([800 * 2 ** 0, 800 * 2 ** 1]);
  });
});
```

### src/http.ts:45 ConditionalExpression

Test: test/http-retry.test.ts

```diff
--- a/src/http.ts
+++ b/src/http.ts
@@ -43,5 +43,5 @@
     if (!retryable || attempt >= retry.retries) throw new HttpError(res.status, url, body.slice(0, 500));
     const after = Number(res.headers.get("retry-after"));
-    await retry.sleep(Number.isFinite(after) && after > 0 ? after * 1000 : retry.baseDelayMs * 2 ** attempt);
+    await retry.sleep(true ? after * 1000 : retry.baseDelayMs * 2 ** attempt);
   }
 }
```

```js
import { describe, expect, it } from "vitest";
import { type Fetch, getJson, postJson, type RetryOptions } from "../src/http";

// Scripted responses: each call to fetch takes the next entry.
function scripted(responses: Array<{ status: number; headers?: Record<string, string>; json?: unknown }>): {
  fetch: Fetch;
  calls: number;
} {
  const state = { fetch: undefined as unknown as Fetch, calls: 0 };
  state.fetch = async () => {
    const r = responses[state.calls++];
    if (!r) throw new Error("unexpected extra request");
    const body = r.status === 200 ? JSON.stringify(r.json ?? { ok: true }) : "rate limited";
    return new Response(body, { status: r.status, headers: r.headers });
  };
  return state;
}

function recordingRetry(retries = 3, baseDelayMs = 100): { retry: RetryOptions; sleeps: number[] } {
  const sleeps: number[] = [];
  return {
    sleeps,
    retry: {
      retries,
      baseDelayMs,
      sleep: async (ms) => {
        sleeps.push(ms);
      },
    },
  };
}

describe("retry backoff when Retry-After is missing or unusable", () => {
  for (const status of [429, 500]) {
    it(`doubles the base delay after a ${status} with no Retry-After header`, async () => {
      const s = scripted([{ status }, { status }, { status }, { status: 200 }]);
      const { retry, sleeps } = recordingRetry(3, 100);
      await getJson(s.fetch, "https://x/y", {}, retry);
      expect(sleeps).toEqual([100, 200, 400]);
    });
  }

  it("ignores a non-numeric Retry-After such as 'soon' and doubles the base delay", async () => {
    const s = scripted([
      { status: 429, headers: { "retry-after": "soon" } },
      { status: 429, headers: { "retry-after": "soon" } },
      { status: 200 },
    ]);
    const { retry, sleeps } = recordingRetry(3, 100);
    await getJson(s.fetch, "https://x/y", {}, retry);
    expect(sleeps).toEqual([100, 200]);
  });

  it("ignores a zero Retry-After and falls back to the doubled base delay", async () => {
    const s = scripted([{ status: 503, headers: { "retry-after": "0" } }, { status: 200 }]);
    const { retry, sleeps } = recordingRetry(3, 100);
    await getJson(s.fetch, "https://x/y", {}, retry);
    expect(sleeps).toEqual([100]);
  });

  it("uses a valid Retry-After in seconds instead of the backoff", async () => {
    const s = scripted([{ status: 429, headers: { "retry-after": "2" } }, { status: 200 }]);
    const { retry, sleeps } = recordingRetry(3, 100);
    await getJson(s.fetch, "https://x/y", {}, retry);
    expect(sleeps).toEqual([2000]);
  });

  it("applies the same rules in postJson", async () => {
    const s = scripted([
      { status: 500 },
      { status: 429, headers: { "retry-after": "soon" } },
      { status: 200 },
    ]);
    const { retry, sleeps } = recordingRetry(3, 100);
    await postJson(s.fetch, "https://x/rpc", { method: "ping" }, retry);
    expect(sleeps).toEqual([100, 200]);
  });
});
```

### src/http.ts:45 LogicalOperator

Test: test/retry-backoff.test.ts

```diff
--- a/src/http.ts
+++ b/src/http.ts
@@ -43,5 +43,5 @@
     if (!retryable || attempt >= retry.retries) throw new HttpError(res.status, url, body.slice(0, 500));
     const after = Number(res.headers.get("retry-after"));
-    await retry.sleep(Number.isFinite(after) && after > 0 ? after * 1000 : retry.baseDelayMs * 2 ** attempt);
+    await retry.sleep(Number.isFinite(after) || after > 0 ? after * 1000 : retry.baseDelayMs * 2 ** attempt);
   }
 }
```

```js
import { describe, expect, it } from "vitest";
import { type Fetch, getJson, postJson, type RetryOptions } from "../src/http";

const URL = "https://api.example.test/v3/tokens";

/** Answers `failures` rate-limited (429) responses, then a 200 JSON body. */
function flaky(failures: number, headers: Record<string, string> = {}): Fetch {
  let calls = 0;
  return async () => {
    calls++;
    if (calls <= failures) return new Response("slow down", { status: 429, headers });
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  };
}

function recordingRetry(): { retry: RetryOptions; waits: number[] } {
  const waits: number[] = [];
  return {
    waits,
    retry: {
      retries: 5,
      baseDelayMs: 800,
      sleep: async (ms) => {
        waits.push(ms);
      },
    },
  };
}

describe("retry backoff when Retry-After is absent or unusable", () => {
  it("getJson waits baseDelayMs * 2 ** attempt when a 429 has no Retry-After", async () => {
    const { retry, waits } = recordingRetry();
    await getJson(flaky(3), URL, {}, retry);
    expect(waits).toEqual([800, 1600, 3200]);
  });

  it("getJson ignores a negative Retry-After and backs off instead", async () => {
    const { retry, waits } = recordingRetry();
    await getJson(flaky(1, { "retry-after": "-5" }), URL, {}, retry);
    expect(waits).toEqual([800]);
  });

  it("postJson waits baseDelayMs * 2 ** attempt when a 429 has no Retry-After", async () => {
    const { retry, waits } = recordingRetry();
    await postJson(flaky(2), URL, { id: 1 }, retry);
    expect(waits).toEqual([800, 1600]);
  });

  it("postJson ignores a negative Retry-After and backs off instead", async () => {
    const { retry, waits } = recordingRetry();
    await postJson(flaky(1, { "retry-after": "-5" }), URL, { id: 1 }, retry);
    expect(waits).toEqual([800]);
  });

  it("honours a positive Retry-After in seconds", async () => {
    const { retry, waits } = recordingRetry();
    await getJson(flaky(1, { "retry-after": "2" }), URL, {}, retry);
    expect(waits).toEqual([2000]);
  });
});
```

### src/http.ts:45 ConditionalExpression

Test: test/http-retry.test.ts

```diff
--- a/src/http.ts
+++ b/src/http.ts
@@ -43,5 +43,5 @@
     if (!retryable || attempt >= retry.retries) throw new HttpError(res.status, url, body.slice(0, 500));
     const after = Number(res.headers.get("retry-after"));
-    await retry.sleep(Number.isFinite(after) && after > 0 ? after * 1000 : retry.baseDelayMs * 2 ** attempt);
+    await retry.sleep(Number.isFinite(after) && true ? after * 1000 : retry.baseDelayMs * 2 ** attempt);
   }
 }
```

```js
import { describe, expect, it } from "vitest";
import { type Fetch, getJson, postJson, type RetryOptions } from "../src/http";

type Step = { status: number; headers?: Record<string, string> };

/** A fetch that replays each step in order, repeating the last one once they run out. */
function scripted(steps: Step[]): Fetch {
  let i = 0;
  return async () => {
    const step = steps[Math.min(i, steps.length - 1)];
    i++;
    if (!step) throw new Error("no scripted response");
    const body = step.status === 200 ? JSON.stringify({ ok: true }) : JSON.stringify({ error: "x" });
    return new Response(body, { status: step.status, headers: step.headers });
  };
}

function retryRecording(sleeps: number[]): RetryOptions {
  return {
    retries: 4,
    baseDelayMs: 100,
    sleep: async (ms) => {
      sleeps.push(ms);
    },
  };
}

describe("retry waits when the server gives no usable Retry-After", () => {
  it("getJson doubles the base delay per attempt on 429 with no Retry-After header", async () => {
    const sleeps: number[] = [];
    const result = await getJson<{ ok: boolean }>(
      scripted([{ status: 429 }, { status: 429 }, { status: 503 }, { status: 200 }]),
      "https://x/y",
      {},
      retryRecording(sleeps),
    );
    expect(result).toEqual({ ok: true });
    // attempt 0, 1, 2 => baseDelayMs * 2 ** attempt
    expect(sleeps).toEqual([100 * 2 ** 0, 100 * 2 ** 1, 100 * 2 ** 2]);
  });

  it("getJson falls back to exponential backoff when Retry-After is 0", async () => {
    const sleeps: number[] = [];
    await getJson(
      scripted([{ status: 429, headers: { "retry-after": "0" } }, { status: 429, headers: { "retry-after": "0" } }, { status: 200 }]),
      "https://x/y",
      {},
      retryRecording(sleeps),
    );
    expect(sleeps).toEqual([100 * 2 ** 0, 100 * 2 ** 1]);
    expect(sleeps.every((ms) => ms > 0)).toBe(true);
  });

  it("getJson honours a positive Retry-After in seconds", async () => {
    const sleeps: number[] = [];
    await getJson(
      scripted([{ status: 429, headers: { "retry-after": "2" } }, { status: 200 }]),
      "https://x/y",
      {},
      retryRecording(sleeps),
    );
    expect(sleeps).toEqual([2000]);
  });

  it("postJson doubles the base delay per attempt on 429 with no Retry-After header", async () => {
    const sleeps: number[] = [];
    const result = await postJson<{ ok: boolean }>(
      scripted([{ status: 429 }, { status: 429 }, { status: 200 }]),
      "https://x/rpc",
      { jsonrpc: "2.0", id: 1, method: "getSignaturesForAddress", params: [] },
      retryRecording(sleeps),
    );
    expect(result).toEqual({ ok: true });
    expect(sleeps).toEqual([100 * 2 ** 0, 100 * 2 ** 1]);
  });

  it("postJson falls back to exponential backoff when Retry-After is 0", async () => {
    const sleeps: number[] = [];
    await postJson(
      scripted([{ status: 429, headers: { "retry-after": "0" } }, { status: 200 }]),
      "https://x/rpc",
      {},
      retryRecording(sleeps),
    );
    expect(sleeps).toEqual([100 * 2 ** 0]);
  });
});
```

### src/http.ts:45 EqualityOperator

Test: test/http-retry.test.ts

```diff
--- a/src/http.ts
+++ b/src/http.ts
@@ -43,5 +43,5 @@
     if (!retryable || attempt >= retry.retries) throw new HttpError(res.status, url, body.slice(0, 500));
     const after = Number(res.headers.get("retry-after"));
-    await retry.sleep(Number.isFinite(after) && after > 0 ? after * 1000 : retry.baseDelayMs * 2 ** attempt);
+    await retry.sleep(Number.isFinite(after) && after >= 0 ? after * 1000 : retry.baseDelayMs * 2 ** attempt);
   }
 }
```

```js
import { describe, expect, it } from "vitest";
import { type Fetch, getJson, postJson, type RetryOptions } from "../src/http";

const URL = "https://example.test/v1/thing";

/** Fetch stub: answers 429 (with optional headers) until the last scripted reply, which is 200 JSON. */
function scripted(replies: Array<{ status: number; headers?: Record<string, string> }>): Fetch {
  let i = 0;
  return async () => {
    const r = replies[Math.min(i++, replies.length - 1)] ?? { status: 200 };
    if (r.status === 200) return new Response(JSON.stringify({ ok: true }), { status: 200 });
    return new Response("slow down", { status: r.status, headers: r.headers });
  };
}

function recorder(baseDelayMs: number, retries = 3): { retry: RetryOptions; delays: number[] } {
  const delays: number[] = [];
  const retry: RetryOptions = {
    retries,
    baseDelayMs,
    sleep: async (ms) => {
      delays.push(ms);
    },
  };
  return { retry, delays };
}

describe("429 backoff when Retry-After is absent or zero", () => {
  it("getJson backs off exponentially with no Retry-After header", async () => {
    const { retry, delays } = recorder(250);
    const fetchFn = scripted([{ status: 429 }, { status: 429 }, { status: 429 }, { status: 200 }]);
    await expect(getJson(fetchFn, URL, {}, retry)).resolves.toEqual({ ok: true });
    expect(delays).toEqual([250 * 2 ** 0, 250 * 2 ** 1, 250 * 2 ** 2]);
    expect(delays.every((d) => d > 0)).toBe(true);
  });

  it("getJson backs off exponentially when Retry-After is 0", async () => {
    const { retry, delays } = recorder(100);
    const fetchFn = scripted([{ status: 429, headers: { "retry-after": "0" } }, { status: 200 }]);
    await expect(getJson(fetchFn, URL, {}, retry)).resolves.toEqual({ ok: true });
    expect(delays).toEqual([100 * 2 ** 0]);
    expect(delays[0]).not.toBe(0);
  });

  it("postJson backs off exponentially with no Retry-After header", async () => {
    const { retry, delays } = recorder(300);
    const fetchFn = scripted([{ status: 429 }, { status: 429 }, { status: 200 }]);
    await expect(postJson(fetchFn, URL, { id: 1 }, retry)).resolves.toEqual({ ok: true });
    expect(delays).toEqual([300 * 2 ** 0, 300 * 2 ** 1]);
  });

  it("postJson backs off exponentially when Retry-After is 0", async () => {
    const { retry, delays } = recorder(50);
    const fetchFn = scripted([{ status: 429, headers: { "retry-after": "0" } }, { status: 200 }]);
    await expect(postJson(fetchFn, URL, { id: 1 }, retry)).resolves.toEqual({ ok: true });
    expect(delays).toEqual([50 * 2 ** 0]);
    expect(delays[0]).not.toBe(0);
  });

  it("honours a positive Retry-After in seconds", async () => {
    const { retry, delays } = recorder(800);
    const fetchFn = scripted([{ status: 429, headers: { "retry-after": "2" } }, { status: 200 }]);
    await expect(getJson(fetchFn, URL, {}, retry)).resolves.toEqual({ ok: true });
    expect(delays).toEqual([2000]);
  });
});
```

### src/http.ts:45 EqualityOperator

Test: test/retry-after.test.ts

```diff
--- a/src/http.ts
+++ b/src/http.ts
@@ -43,5 +43,5 @@
     if (!retryable || attempt >= retry.retries) throw new HttpError(res.status, url, body.slice(0, 500));
     const after = Number(res.headers.get("retry-after"));
-    await retry.sleep(Number.isFinite(after) && after > 0 ? after * 1000 : retry.baseDelayMs * 2 ** attempt);
+    await retry.sleep(Number.isFinite(after) && after <= 0 ? after * 1000 : retry.baseDelayMs * 2 ** attempt);
   }
 }
```

```js
import { describe, expect, it } from "vitest";
import { type Fetch, getJson, type RetryOptions } from "../src/http";

const URL_ = "https://api.example.test/v1/items";

/** A fetch stub that replays the given responses in order. */
function replay(responses: Response[]): Fetch {
  const queue = [...responses];
  return async () => {
    const next = queue.shift();
    if (!next) throw new Error("fetch called more times than scripted");
    return next;
  };
}

function rateLimited(headers: Record<string, string> = {}): Response {
  return new Response("slow down", { status: 429, headers });
}

function ok(): Response {
  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

function recordingRetry(baseDelayMs: number): { retry: RetryOptions; sleeps: number[] } {
  const sleeps: number[] = [];
  const retry: RetryOptions = {
    retries: 5,
    baseDelayMs,
    sleep: async (ms) => {
      sleeps.push(ms);
    },
  };
  return { retry, sleeps };
}

describe("getJson waits for Retry-After on 429", () => {
  it("sleeps for the Retry-After seconds, converted to ms", async () => {
    const { retry, sleeps } = recordingRetry(800);
    const fetchFn = replay([rateLimited({ "retry-after": "2" }), ok()]);
    await expect(getJson(fetchFn, URL_, {}, retry)).resolves.toEqual({ ok: true });
    expect(sleeps).toEqual([2000]);
  });

  it("falls back to exponential backoff when Retry-After is absent", async () => {
    const { retry, sleeps } = recordingRetry(100);
    const fetchFn = replay([rateLimited(), rateLimited(), ok()]);
    await getJson(fetchFn, URL_, {}, retry);
    expect(sleeps).toEqual([100, 200]);
  });

  it("falls back to exponential backoff when Retry-After is zero", async () => {
    const { retry, sleeps } = recordingRetry(100);
    const fetchFn = replay([rateLimited({ "retry-after": "0" }), ok()]);
    await getJson(fetchFn, URL_, {}, retry);
    expect(sleeps).toEqual([100]);
  });
});
```

### src/http.ts:45 ArithmeticOperator

Test: test/http-backoff.test.ts

```diff
--- a/src/http.ts
+++ b/src/http.ts
@@ -43,5 +43,5 @@
     if (!retryable || attempt >= retry.retries) throw new HttpError(res.status, url, body.slice(0, 500));
     const after = Number(res.headers.get("retry-after"));
-    await retry.sleep(Number.isFinite(after) && after > 0 ? after * 1000 : retry.baseDelayMs * 2 ** attempt);
+    await retry.sleep(Number.isFinite(after) && after > 0 ? after * 1000 : retry.baseDelayMs / 2 ** attempt);
   }
 }
```

```js
import { describe, expect, it } from "vitest";
import { type Fetch, getJson, postJson, type RetryOptions } from "../src/http";

/** A fetch stand-in that answers with the given statuses in order, then 200 with `{ ok: true }`. */
function scripted(statuses: number[], headers: Record<string, string> = {}): Fetch {
  let call = 0;
  return async () => {
    const status = call < statuses.length ? (statuses[call] as number) : 200;
    call++;
    if (status === 200) return new Response(JSON.stringify({ ok: true }), { status, headers });
    return new Response(JSON.stringify({ error: "limited" }), { status, headers });
  };
}

/** Retry options whose sleep records each requested delay instead of waiting. */
function recording(baseDelayMs: number, retries = 4): { retry: RetryOptions; delays: number[] } {
  const delays: number[] = [];
  return {
    delays,
    retry: {
      retries,
      baseDelayMs,
      sleep: async (ms) => {
        delays.push(ms);
      },
    },
  };
}

describe("exponential backoff without Retry-After", () => {
  it("getJson doubles the wait on each 429 retry", async () => {
    const { retry, delays } = recording(100);
    await expect(getJson(scripted([429, 429, 429, 429]), "https://x/y", {}, retry)).resolves.toEqual({
      ok: true,
    });
    expect(delays).toEqual([100, 200, 400, 800]);
  });

  it("postJson doubles the wait on each 5xx retry", async () => {
    const { retry, delays } = recording(100);
    await expect(
      postJson(scripted([503, 500, 502, 503]), "https://x/rpc", { jsonrpc: "2.0" }, retry),
    ).resolves.toEqual({ ok: true });
    expect(delays).toEqual([100, 200, 400, 800]);
  });

  it("grows the wait from the configured base, not a fixed value", async () => {
    const { retry, delays } = recording(7, 3);
    await expect(getJson(scripted([429, 429, 429]), "https://x/y", {}, retry)).resolves.toEqual({
      ok: true,
    });
    expect(delays).toEqual([7, 14, 28]);
  });
});

describe("Retry-After header", () => {
  it("waits the header's seconds, converted to ms, on every retry", async () => {
    const { retry, delays } = recording(100);
    await expect(
      getJson(scripted([429, 429], { "retry-after": "3" }), "https://x/y", {}, retry),
    ).resolves.toEqual({ ok: true });
    expect(delays).toEqual([3000, 3000]);
  });

  it("uses the header instead of the exponential schedule for postJson too", async () => {
    const { retry, delays } = recording(100);
    await expect(
      postJson(scripted([429, 429], { "retry-after": "2" }), "https://x/rpc", {}, retry),
    ).resolves.toEqual({ ok: true });
    expect(delays).toEqual([2000, 2000]);
  });

  it("ignores a zero or non-numeric header and falls back to the schedule", async () => {
    const zero = recording(100);
    await getJson(scripted([429, 429], { "retry-after": "0" }), "https://x/y", {}, zero.retry);
    expect(zero.delays).toEqual([100, 200]);

    const junk = recording(100);
    await getJson(
      scripted([429, 429], { "retry-after": "Wed, 21 Oct 2026 07:28:00 GMT" }),
      "https://x/y",
      {},
      junk.retry,
    );
    expect(junk.delays).toEqual([100, 200]);
  });
});
```

### src/http.ts:59 ObjectLiteral

Test: test/http-post.test.ts

```diff
--- a/src/http.ts
+++ b/src/http.ts
@@ -57,5 +57,5 @@
     const res = await fetchFn(url, {
       method: "POST",
-      headers: { "content-type": "application/json", accept: "application/json" },
+      headers: {},
       body: JSON.stringify(body),
     });
```

```js
import { describe, expect, it } from "vitest";
import { type Fetch, postJson } from "../src/http";

const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

describe("postJson request headers", () => {
  it("sends a JSON POST carrying content-type and accept headers", async () => {
    const calls: { url: string; init?: RequestInit }[] = [];
    const fetchFn: Fetch = async (url, init) => {
      calls.push({ url, init });
      return new Response(JSON.stringify({ result: 1 }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    };

    const out = await postJson<{ result: number }>(
      fetchFn,
      "https://rpc.example/x",
      { jsonrpc: "2.0", id: 1 },
      noWait,
    );

    expect(out).toEqual({ result: 1 });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://rpc.example/x");
    const init = calls[0]?.init;
    expect(init?.method).toBe("POST");
    expect(init?.body).toBe(JSON.stringify({ jsonrpc: "2.0", id: 1 }));
    const headers = new Headers(init?.headers);
    expect(headers.get("content-type")).toBe("application/json");
    expect(headers.get("accept")).toBe("application/json");
  });
});
```

### src/http.ts:59 StringLiteral

Test: test/http.test.ts

```diff
--- a/src/http.ts
+++ b/src/http.ts
@@ -57,5 +57,5 @@
     const res = await fetchFn(url, {
       method: "POST",
-      headers: { "content-type": "application/json", accept: "application/json" },
+      headers: { "content-type": "", accept: "application/json" },
       body: JSON.stringify(body),
     });
```

```js
import { describe, expect, it } from "vitest";
import { type Fetch, postJson } from "../src/http";

const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

describe("postJson request headers", () => {
  it("sends content-type and accept as application/json", async () => {
    let seen: RequestInit | undefined;
    const fetchFn: Fetch = async (_input, init) => {
      seen = init;
      return new Response(JSON.stringify({ result: 1 }), { status: 200 });
    };
    const out = await postJson<{ result: number }>(fetchFn, "https://rpc.example/x", { a: 1 }, noWait);
    expect(out).toEqual({ result: 1 });
    expect(seen?.method).toBe("POST");
    const headers = seen?.headers as Record<string, string>;
    expect(headers["content-type"]).toBe("application/json");
    expect(headers.accept).toBe("application/json");
    expect(seen?.body).toBe(JSON.stringify({ a: 1 }));
  });
});
```

### src/http.ts:59 StringLiteral

Test: test/http.test.ts

```diff
--- a/src/http.ts
+++ b/src/http.ts
@@ -57,5 +57,5 @@
     const res = await fetchFn(url, {
       method: "POST",
-      headers: { "content-type": "application/json", accept: "application/json" },
+      headers: { "content-type": "application/json", accept: "" },
       body: JSON.stringify(body),
     });
```

```js
import { describe, expect, it } from "vitest";
import { type Fetch, postJson } from "../src/http";

const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

describe("postJson request headers", () => {
  it("sends JSON content-type and asks for a JSON accept header", async () => {
    let seenInit: RequestInit | undefined;
    const fetchFn: Fetch = async (_input, init) => {
      seenInit = init;
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    };
    const result = await postJson<{ ok: boolean }>(
      fetchFn,
      "https://example.test/rpc",
      { jsonrpc: "2.0", id: 1, method: "ping" },
      noWait,
    );
    expect(result).toEqual({ ok: true });
    expect(seenInit?.method).toBe("POST");
    const headers = seenInit?.headers as Record<string, string>;
    expect(headers.accept).toBe("application/json");
    expect(headers["content-type"]).toBe("application/json");
  });
});
```

### src/http.ts:62 ConditionalExpression

Test: test/http-post.test.ts

```diff
--- a/src/http.ts
+++ b/src/http.ts
@@ -60,5 +60,5 @@
       body: JSON.stringify(body),
     });
-    if (res.ok) return (await res.json()) as T;
+    if (true) return (await res.json()) as T;
     const text = await res.text();
     const retryable = res.status === 429 || res.status >= 500;
```

```js
import { describe, expect, it } from "vitest";
import { type Fetch, HttpError, postJson } from "../src/http";

const noWait = { retries: 3, baseDelayMs: 1, sleep: async () => {} };
const URL = "https://rpc.example/solana";

/** A stub fetch that answers each call with the next queued response. */
function queued(responses: Response[]): { fetch: Fetch; calls: number } {
  const state = { fetch: undefined as unknown as Fetch, calls: 0 };
  state.fetch = async () => {
    const res = responses[state.calls];
    state.calls++;
    if (!res) throw new Error("unexpected extra fetch call");
    return res;
  };
  return state;
}

describe("postJson retry rules", () => {
  it("retries a 503 and resolves to the success body from the second try", async () => {
    const stub = queued([
      new Response(JSON.stringify({ error: "unavailable" }), {
        status: 503,
        headers: { "content-type": "application/json" },
      }),
      new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, result: 42 }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    ]);
    const result = await postJson<{ result: number }>(stub.fetch, URL, { method: "ping" }, noWait);
    expect(result).toEqual({ jsonrpc: "2.0", id: 1, result: 42 });
    expect(stub.calls).toBe(2);
  });

  it("retries a 429 and resolves to the success body from the second try", async () => {
    const stub = queued([
      new Response(JSON.stringify({ error: "slow down" }), { status: 429 }),
      new Response(JSON.stringify({ ok: true }), { status: 200 }),
    ]);
    await expect(postJson(stub.fetch, URL, {}, noWait)).resolves.toEqual({ ok: true });
    expect(stub.calls).toBe(2);
  });

  it("rejects a 400 with HttpError carrying the status, without retrying", async () => {
    const stub = queued([
      new Response(JSON.stringify({ error: "bad request" }), { status: 400 }),
      new Response(JSON.stringify({ ok: true }), { status: 200 }),
    ]);
    const err = await postJson(stub.fetch, URL, {}, noWait).then(
      () => undefined,
      (e: unknown) => e,
    );
    expect(err).toBeInstanceOf(HttpError);
    expect((err as HttpError).status).toBe(400);
    expect((err as HttpError).body).toContain("bad request");
    expect(stub.calls).toBe(1);
  });
});
```

### src/http.ts:25 ObjectLiteral

Test: test/http-default-retry.test.ts

```diff
--- a/src/http.ts
+++ b/src/http.ts
@@ -23,9 +23,5 @@
 }
 
-export const defaultRetry: RetryOptions = {
-  retries: 4,
-  baseDelayMs: 800,
-  sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
-};
+export const defaultRetry: RetryOptions = {};
 
 /** GET JSON, retrying rate limits (429) and server errors (5xx) with backoff. Other errors throw at once. */
```

```js
import { afterEach, describe, expect, it, vi } from "vitest";
import { defaultRetry, getJson, HttpError, type Fetch } from "../src/http";

const URL = "https://api.example.test/v1/price";

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("getJson with defaultRetry", () => {
  it("retries once after a 429 with an 800ms backoff, then returns the parsed JSON", async () => {
    vi.useFakeTimers();
    const timeout = vi.spyOn(globalThis, "setTimeout");
    const fetchFn = vi
      .fn<Fetch>()
      .mockResolvedValueOnce(jsonResponse(429, { error: "slow down" }))
      .mockResolvedValueOnce(jsonResponse(200, { data: [1, 2] }));

    const pending = getJson<{ data: number[] }>(fetchFn, URL, {}, defaultRetry);
    await vi.advanceTimersByTimeAsync(800);

    await expect(pending).resolves.toEqual({ data: [1, 2] });
    expect(fetchFn).toHaveBeenCalledTimes(2);
    expect(timeout).toHaveBeenCalledTimes(1);
    expect(timeout.mock.calls[0]?.[1]).toBe(800);
  });

  it("retries a 5xx four times, then throws HttpError on the fifth failure", async () => {
    vi.useFakeTimers();
    const fetchFn = vi.fn<Fetch>(async () => jsonResponse(503, { error: "down" }));

    const pending = expect(getJson(fetchFn, URL, {}, defaultRetry)).rejects.toBeInstanceOf(HttpError);
    await vi.advanceTimersByTimeAsync(60_000);

    await pending;
    expect(fetchFn).toHaveBeenCalledTimes(5);
  });
});
```

### src/http.ts:28 ArrowFunction

Test: test/http-retry.test.ts

```diff
--- a/src/http.ts
+++ b/src/http.ts
@@ -26,5 +26,5 @@
   retries: 4,
   baseDelayMs: 800,
-  sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
+  sleep: () => undefined,
 };
 
```

```js
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defaultRetry } from "../src/http";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("defaultRetry.sleep", () => {
  it("returns a promise that resolves only after the requested delay", async () => {
    const pending = defaultRetry.sleep(800);
    expect(typeof (pending as Promise<void>).then).toBe("function");

    let resolved = false;
    const done = pending.then(() => {
      resolved = true;
    });

    await vi.advanceTimersByTimeAsync(799);
    expect(resolved).toBe(false);

    await vi.advanceTimersByTimeAsync(1);
    await done;
    expect(resolved).toBe(true);
  });
});
```

### src/pricing.ts:6 ArithmeticOperator

Test: test/pricing.test.ts

```diff
--- a/src/pricing.ts
+++ b/src/pricing.ts
@@ -4,5 +4,5 @@
 /** The candle whose minute contains `time`, from a newest-first list. */
 export function candleAt(list: Candle[], time: number): Candle | undefined {
-  const minute = time - (time % 60);
+  const minute = time + time % 60;
   return list.find((c) => c[0] === minute) ?? list.find((c) => c[0] <= time);
 }
```

```js
import { describe, expect, it } from "vitest";
import type { Candle } from "../src/coingecko";
import { candleAt } from "../src/pricing";

const candle = (ts: number, close: number): Candle => [ts, close, close, close, close, 1];

describe("candleAt", () => {
  // Newest first, as the API returns them.
  const list: Candle[] = [candle(130, 13), candle(120, 12), candle(60, 6)];

  it("returns the candle of the floor minute, not a later one", () => {
    expect(candleAt(list, 125)?.[0]).toBe(120);
    expect(candleAt(list, 125)?.[4]).toBe(12);
  });

  it("returns that minute's candle when the time is exactly on a minute boundary", () => {
    expect(candleAt(list, 120)?.[0]).toBe(120);
    expect(candleAt(list, 60)?.[0]).toBe(60);
  });

  it("falls back to the newest candle at or before the time when the minute is missing", () => {
    expect(candleAt(list, 95)?.[0]).toBe(60);
  });
});
```

### src/pricing.ts:6 ArithmeticOperator

Test: test/candle-at.test.ts

```diff
--- a/src/pricing.ts
+++ b/src/pricing.ts
@@ -4,5 +4,5 @@
 /** The candle whose minute contains `time`, from a newest-first list. */
 export function candleAt(list: Candle[], time: number): Candle | undefined {
-  const minute = time - (time % 60);
+  const minute = time - (time * 60);
   return list.find((c) => c[0] === minute) ?? list.find((c) => c[0] <= time);
 }
```

```js
import { describe, expect, it } from "vitest";
import type { Candle } from "../src/coingecko";
import { candleAt } from "../src/pricing";

describe("candleAt picks the candle of the minute containing the time", () => {
  it("returns the minute-start candle, not a newer candle inside the same minute", () => {
    // Newest first, as the API returns it: 1040 is inside the minute that starts at 1020.
    const list: Candle[] = [
      [1040, 2, 2, 2, 2, 1],
      [1020, 1, 1, 1, 1, 1],
    ];
    expect(candleAt(list, 1050)?.[0]).toBe(1020);
  });

  it("falls back to the newest candle at or before the time when the minute is missing", () => {
    const list: Candle[] = [
      [1040, 2, 2, 2, 2, 1],
      [960, 1, 1, 1, 1, 1],
    ];
    expect(candleAt(list, 1050)?.[0]).toBe(1040);
  });
});
```

### src/pricing.ts:7 LogicalOperator

Test: test/pricing.test.ts

```diff
--- a/src/pricing.ts
+++ b/src/pricing.ts
@@ -5,5 +5,5 @@
 export function candleAt(list: Candle[], time: number): Candle | undefined {
   const minute = time - (time % 60);
-  return list.find((c) => c[0] === minute) ?? list.find((c) => c[0] <= time);
+  return list.find(c => c[0] === minute) && list.find(c => c[0] <= time);
 }
 
```

```js
import { describe, expect, it } from "vitest";
import type { Candle } from "../src/coingecko";
import { candleAt } from "../src/pricing";

const candle = (minute: number, close: number): Candle => [minute, close, close, close, close, 1];

describe("candleAt", () => {
  it("falls back to the nearest earlier candle when the minute has no exact match", () => {
    // Newest first: no candle at minute 120, so the 60 candle is the latest one before 150.
    const list = [candle(60, 2), candle(0, 1)];
    expect(candleAt(list, 150)?.[0]).toBe(60);
  });

  it("returns the candle of the event's own minute, not an earlier one", () => {
    // The earlier candle comes first in the array, so a looser search would pick it.
    const list = [candle(0, 1), candle(60, 2)];
    const found = candleAt(list, 60);
    expect(found?.[0]).toBe(60);
    expect(found?.[4]).toBe(2);
  });

  it("returns undefined when no candle is at or before the time", () => {
    expect(candleAt([candle(120, 3)], 60)).toBeUndefined();
    expect(candleAt([], 60)).toBeUndefined();
  });
});
```

### src/pricing.ts:7 ArrowFunction

Test: test/pricing.test.ts

```diff
--- a/src/pricing.ts
+++ b/src/pricing.ts
@@ -5,5 +5,5 @@
 export function candleAt(list: Candle[], time: number): Candle | undefined {
   const minute = time - (time % 60);
-  return list.find((c) => c[0] === minute) ?? list.find((c) => c[0] <= time);
+  return list.find(() => undefined) ?? list.find((c) => c[0] <= time);
 }
 
```

```js
import { describe, expect, it } from "vitest";
import type { Candle } from "../src/coingecko";
import { candleAt } from "../src/pricing";

describe("candleAt picks the candle of the event's minute", () => {
  it("returns the exact-minute candle, not an earlier one, when both are listed", () => {
    const minute = 1767348000;
    const earlier: Candle = [minute - 60, 1, 1.1, 0.9, 1, 100];
    const exact: Candle = [minute, 2, 2.2, 1.8, 2, 200];
    // Ascending by timestamp: the earlier candle comes first.
    const list = [earlier, exact];
    const found = candleAt(list, minute + 30);
    expect(found).toBe(exact);
    expect(found?.[0]).toBe(minute);
  });
});
```

### src/pricing.ts:7 ConditionalExpression

Test: test/candle-at.test.ts

```diff
--- a/src/pricing.ts
+++ b/src/pricing.ts
@@ -5,5 +5,5 @@
 export function candleAt(list: Candle[], time: number): Candle | undefined {
   const minute = time - (time % 60);
-  return list.find((c) => c[0] === minute) ?? list.find((c) => c[0] <= time);
+  return list.find((c) => false) ?? list.find((c) => c[0] <= time);
 }
 
```

```js
import { describe, expect, it } from "vitest";
import type { Candle } from "../src/coingecko";
import { candleAt } from "../src/pricing";

const minute = 1767348000;

describe("candleAt picks the candle of the event's own minute", () => {
  it("returns the minute candle even when an earlier candle is listed first", () => {
    // The minute-120 candle comes before the event's minute in the list; the
    // event time sits inside the event's minute.
    const list: Candle[] = [
      [minute - 120, 1, 1, 1, 1, 10],
      [minute, 2, 2, 2, 2, 20],
      [minute - 60, 3, 3, 3, 3, 30],
    ];
    const c = candleAt(list, minute + 30);
    expect(c?.[0]).toBe(minute);
    expect(c?.[4]).toBe(2);
  });

  it("returns the minute candle at the exact minute boundary, not the one before", () => {
    const list: Candle[] = [
      [minute - 120, 1, 1, 1, 1, 10],
      [minute - 60, 3, 3, 3, 3, 30],
      [minute, 2, 2, 2, 2, 20],
    ];
    expect(candleAt(list, minute)?.[0]).toBe(minute);
    expect(candleAt(list, minute + 59)?.[0]).toBe(minute);
  });
});
```

### src/pricing.ts:7 ArrowFunction

Test: test/pricing.test.ts

```diff
--- a/src/pricing.ts
+++ b/src/pricing.ts
@@ -5,5 +5,5 @@
 export function candleAt(list: Candle[], time: number): Candle | undefined {
   const minute = time - (time % 60);
-  return list.find((c) => c[0] === minute) ?? list.find((c) => c[0] <= time);
+  return list.find((c) => c[0] === minute) ?? list.find(() => undefined);
 }
 
```

```js
import { describe, expect, it } from "vitest";
import type { Candle } from "../src/coingecko";
import { candleAt } from "../src/pricing";

const candle = (t: number): Candle => [t, 1, 1, 1, 1, 1];

describe("candleAt fallback to an earlier candle", () => {
  it("returns the earlier candle when no candle starts in the requested minute", () => {
    // Only candle starts at t=60; query at t=125 falls in minute 120 with no exact match.
    const list = [candle(60)];
    expect(candleAt(list, 125)?.[0]).toBe(60);
  });

  it("returns the earlier candle for a time that is not on a minute boundary", () => {
    const list = [candle(300), candle(60)];
    expect(candleAt(list, 179)?.[0]).toBe(60);
  });

  it("returns undefined when no candle starts at or before the time", () => {
    const list = [candle(300), candle(180)];
    expect(candleAt(list, 125)).toBeUndefined();
    expect(candleAt([], 125)).toBeUndefined();
  });
});
```

### src/pricing.ts:35 ConditionalExpression

Test: test/nil-pricing.test.ts

```diff
--- a/src/pricing.ts
+++ b/src/pricing.ts
@@ -33,5 +33,5 @@
   if (leg.usd !== null) return leg;
   const found = await noMarketEvidence(cg, network, leg.mint, time);
-  if (!found) return leg;
+  if (false) return leg;
   return { ...leg, usd: D(0), price: { kind: "nil", ...found } };
 }
```

```js
import { D, SOL_MINT } from "@owo/core";
import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { fillSwapPrices } from "../src/pricing";
import { type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const noWait = { retries: 3, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("nil pricing when the token has a market", () => {
  it("leaves an unpriced leg unchanged when its pool traded around the time", async () => {
    const time = 1767348030;
    const minute = time - (time % 60);
    // A candle after the event time: it is not a price for the event, but it shows the pool traded.
    const activeCandles = {
      data: { attributes: { ohlcv_list: [[minute + 60, 1, 1, 1, 1, 50]] } },
    };
    server = await standIn((url) =>
      url.pathname.endsWith("/pools") && url.pathname.includes("/tokens/")
        ? {
            json: {
              data: [{ id: "p", attributes: { address: "LivePool11111111111111111111111111111111111" } }],
            },
          }
        : { json: url.pathname.includes("/ohlcv/minute") ? activeCandles : {} },
    );
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    const sold = {
      mint: BONK,
      symbol: "BONK",
      amount: D(10),
      usd: null,
      price: { kind: "missing" as const },
    };
    const swap = {
      kind: "swap" as const,
      id: "live",
      sig: "live",
      wallet: MAIN,
      time,
      pool: "LivePool11111111111111111111111111111111111",
      sold,
      bought: {
        mint: SOL_MINT,
        symbol: "SOL",
        amount: D(1),
        usd: D(1),
        price: { kind: "trade" as const, ref: "live" },
      },
    };
    const [out] = await fillSwapPrices(cg, "solana", [swap]);
    // The sold leg has a market, so it is returned as the same object: still unpriced, not nil.
    expect(out?.sold).toBe(sold);
    expect(out?.sold.usd).toBeNull();
    expect(out?.sold.price.kind).toBe("missing");
  });
});
```

### src/pricing.ts:50 ConditionalExpression

Test: test/fill-swap-prices.test.ts

```diff
--- a/src/pricing.ts
+++ b/src/pricing.ts
@@ -48,5 +48,5 @@
   const out: SwapEvent[] = [];
   for (const s of swaps) {
-    if (!s.pool || (s.sold.usd !== null && s.bought.usd !== null)) {
+    if (false) {
       out.push(s);
       continue;
```

```js
import { D, type SwapEvent } from "@owo/core";
import { describe, expect, it } from "vitest";
import type { CoinGecko } from "../src/coingecko";
import { fillSwapPrices } from "../src/pricing";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

/** A CoinGecko stand-in that records every market or candle call and answers nothing useful. */
function recordingClient() {
  const calls: string[] = [];
  const cg = {
    poolMinuteCandles: async (...args: unknown[]) => {
      calls.push(`poolMinuteCandles:${JSON.stringify(args)}`);
      return { data: { attributes: { ohlcv_list: [] } } };
    },
    tokenPools: async (...args: unknown[]) => {
      calls.push(`tokenPools:${JSON.stringify(args)}`);
      return [];
    },
  };
  return { cg: cg as unknown as CoinGecko, calls };
}

describe("fillSwapPrices leaves swaps alone when nothing needs pricing", () => {
  it("returns a swap with no pool, and a swap with both USD values set, unchanged without market calls", async () => {
    const poolless: SwapEvent = {
      kind: "swap",
      id: "poolless",
      sig: "poolless",
      wallet: MAIN,
      time: 1767348030,
      sold: {
        mint: BONK,
        symbol: "BONK",
        amount: D(1_000_000),
        usd: null,
        price: { kind: "missing" },
      },
      bought: {
        mint: USDC,
        symbol: "USDC",
        amount: D(40),
        usd: null,
        price: { kind: "missing" },
      },
    } as SwapEvent;
    const priced: SwapEvent = {
      kind: "swap",
      id: "priced",
      sig: "priced",
      wallet: MAIN,
      time: 1767348030,
      pool: "PoolBonkUsdc111111111111111111111111111111",
      sold: {
        mint: BONK,
        symbol: "BONK",
        amount: D(1_000_000),
        usd: D(40),
        price: { kind: "trade", ref: "priced" },
      },
      bought: {
        mint: USDC,
        symbol: "USDC",
        amount: D(40),
        usd: D(40),
        price: { kind: "trade", ref: "priced" },
      },
    };
    const { cg, calls } = recordingClient();

    const out = await fillSwapPrices(cg, "solana", [poolless, priced]);

    expect(out).toHaveLength(2);
    expect(out[0]).toBe(poolless);
    expect(out[1]).toBe(priced);
    expect(out[0]).toEqual(poolless);
    expect(out[1]).toEqual(priced);
    expect(calls).toEqual([]);
  });
});
```

### src/pricing.ts:50 LogicalOperator

Test: test/pricing-no-pool.test.ts

```diff
--- a/src/pricing.ts
+++ b/src/pricing.ts
@@ -48,5 +48,5 @@
   const out: SwapEvent[] = [];
   for (const s of swaps) {
-    if (!s.pool || (s.sold.usd !== null && s.bought.usd !== null)) {
+    if (!s.pool && s.sold.usd !== null && s.bought.usd !== null) {
       out.push(s);
       continue;
```

```js
import { D, SOL_MINT, type SwapEvent } from "@owo/core";
import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { fillSwapPrices } from "../src/pricing";
import { type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const NOMKT = "NoMarket11111111111111111111111111111111111";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("fillSwapPrices with no pool", () => {
  it("returns a pool-less swap with an unpriced leg unchanged and makes no market lookup", async () => {
    server = await standIn(() => ({ json: { data: [] } }));
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    const swap: SwapEvent = {
      kind: "swap",
      id: "nopool",
      sig: "nopool",
      wallet: MAIN,
      time: 1767348020,
      sold: {
        mint: NOMKT,
        symbol: "NOMKT",
        amount: D(10),
        usd: null,
        price: { kind: "missing" },
      },
      bought: {
        mint: SOL_MINT,
        symbol: "SOL",
        amount: D(1),
        usd: D(20),
        price: { kind: "trade", ref: "nopool" },
      },
    };
    const out = await fillSwapPrices(cg, "solana", [swap]);
    expect(out).toHaveLength(1);
    expect(out[0]).toBe(swap);
    expect(out[0]).toEqual(swap);
    expect(out[0]?.kind === "swap" && out[0].sold.usd).toBeNull();
    expect(out[0]?.kind === "swap" && out[0].sold.price).toEqual({ kind: "missing" });
    expect(server.hits).toHaveLength(0);
  });
});
```

### src/pricing.ts:50 ConditionalExpression

Test: test/fill-swap-prices.test.ts

```diff
--- a/src/pricing.ts
+++ b/src/pricing.ts
@@ -48,5 +48,5 @@
   const out: SwapEvent[] = [];
   for (const s of swaps) {
-    if (!s.pool || (s.sold.usd !== null && s.bought.usd !== null)) {
+    if (!s.pool || (false)) {
       out.push(s);
       continue;
```

```js
import { D, SOL_MINT } from "@owo/core";
import { describe, expect, it, vi } from "vitest";
import type { CoinGecko } from "../src/coingecko";
import { fillSwapPrices } from "../src/pricing";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";

describe("fillSwapPrices with a fully priced swap", () => {
  it("returns the same swap object and makes no market or price requests", async () => {
    const cg = { poolMinuteCandles: vi.fn(), tokenPools: vi.fn() } as unknown as CoinGecko;
    const s = {
      kind: "swap" as const,
      id: "priced",
      sig: "priced",
      wallet: MAIN,
      time: 1767348020,
      pool: "PoolBonkUsdc111111111111111111111111111111",
      sold: {
        mint: BONK,
        symbol: "BONK",
        amount: D(1_000_000),
        usd: D(40),
        price: { kind: "trade" as const, ref: "priced" },
      },
      bought: {
        mint: SOL_MINT,
        symbol: "SOL",
        amount: D(1),
        usd: D(40),
        price: { kind: "trade" as const, ref: "priced" },
      },
    };

    const out = await fillSwapPrices(cg, "solana", [s]);

    expect(out).toHaveLength(1);
    expect(out[0]).toBe(s);
    expect(cg.poolMinuteCandles).not.toHaveBeenCalled();
    expect(cg.tokenPools).not.toHaveBeenCalled();
  });
});
```

### src/pricing.ts:50 LogicalOperator

Test: test/pricing-half-priced.test.ts

```diff
--- a/src/pricing.ts
+++ b/src/pricing.ts
@@ -48,5 +48,5 @@
   const out: SwapEvent[] = [];
   for (const s of swaps) {
-    if (!s.pool || (s.sold.usd !== null && s.bought.usd !== null)) {
+    if (!s.pool || (s.sold.usd !== null || s.bought.usd !== null)) {
       out.push(s);
       continue;
```

```js
import { D, SOL_MINT, type SwapEvent } from "@owo/core";
import { describe, expect, it } from "vitest";
import type { Candle, CoinGecko } from "../src/coingecko";
import { fillSwapPrices } from "../src/pricing";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const POOL = "PoolHalf1111111111111111111111111111111111";
const minute = 1767348000;

/** A stand-in CoinGecko whose pool minute candle closes at `close` for any token. */
function stubCoinGecko(close: number, calls: string[]): CoinGecko {
  const list: Candle[] = [[minute, 1, 1, 1, close, 100]];
  const cg = {
    poolMinuteCandles: async (_network: string, _pool: string, opts: { token: string }) => {
      calls.push(opts.token);
      return { data: { attributes: { ohlcv_list: list } } };
    },
    tokenPools: async () => {
      throw new Error("no market lookup expected when a candle exists");
    },
  };
  return cg as unknown as CoinGecko;
}

const priced = (mint: string, symbol: string, amount: number, usd: number, ref: string) => ({
  mint,
  symbol,
  amount: D(amount),
  usd: D(usd),
  price: { kind: "trade" as const, ref },
});

const unpriced = (mint: string, symbol: string, amount: number) => ({
  mint,
  symbol,
  amount: D(amount),
  usd: null,
  price: { kind: "missing" as const },
});

const swap = (sold: SwapEvent["sold"], bought: SwapEvent["bought"]): SwapEvent => ({
  kind: "swap",
  id: "half",
  sig: "half",
  wallet: MAIN,
  time: minute + 20,
  pool: POOL,
  sold,
  bought,
});

describe("filling a swap where only one leg has a trade price", () => {
  it("prices the unpriced bought leg from the pool candle and keeps the priced sold leg", async () => {
    const calls: string[] = [];
    const s = swap(priced(BONK, "BONK", 4, 100, "t1"), unpriced(SOL_MINT, "SOL", 2));
    const [out] = await fillSwapPrices(stubCoinGecko(3, calls), "solana", [s]);

    expect(out?.sold).toEqual(s.sold);
    expect(out?.bought.usd?.toString()).toBe("6");
    expect(out?.bought.price).toEqual({ kind: "candle", pool: POOL, minute });
    expect(calls).toEqual([SOL_MINT]);
  });

  it("prices the unpriced sold leg from the pool candle and keeps the priced bought leg", async () => {
    const calls: string[] = [];
    const s = swap(unpriced(BONK, "BONK", 5), priced(SOL_MINT, "SOL", 1, 150, "t2"));
    const [out] = await fillSwapPrices(stubCoinGecko(4, calls), "solana", [s]);

    expect(out?.bought).toEqual(s.bought);
    expect(out?.sold.usd?.toString()).toBe("20");
    expect(out?.sold.price).toEqual({ kind: "candle", pool: POOL, minute });
    expect(calls).toEqual([BONK]);
  });

  it("returns a swap with both legs priced unchanged and makes no candle call", async () => {
    const calls: string[] = [];
    const s = swap(priced(BONK, "BONK", 4, 100, "t1"), priced(SOL_MINT, "SOL", 1, 150, "t2"));
    const [out] = await fillSwapPrices(stubCoinGecko(3, calls), "solana", [s]);

    expect(out).toBe(s);
    expect(calls).toEqual([]);
  });
});
```

### src/pricing.ts:50 EqualityOperator

Test: test/pricing.test.ts

```diff
--- a/src/pricing.ts
+++ b/src/pricing.ts
@@ -48,5 +48,5 @@
   const out: SwapEvent[] = [];
   for (const s of swaps) {
-    if (!s.pool || (s.sold.usd !== null && s.bought.usd !== null)) {
+    if (!s.pool || (s.sold.usd === null && s.bought.usd !== null)) {
       out.push(s);
       continue;
```

```js
import { D, SOL_MINT } from "@owo/core";
import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { fillSwapPrices } from "../src/pricing";
import { fixture, type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const POOL = "PoolBonkUsdc111111111111111111111111111111";
const TIME = 1767348030;
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

/** A pool swap: sold BONK, bought SOL. A null `usd` leaves that leg without a trade price. */
const poolSwap = (soldUsd: string | null, boughtUsd: string | null) => ({
  kind: "swap" as const,
  id: "pricing-swap",
  sig: "pricing-swap",
  wallet: MAIN,
  time: TIME,
  pool: POOL,
  sold: {
    mint: BONK,
    symbol: "BONK",
    amount: D(1_000_000),
    usd: soldUsd === null ? null : D(soldUsd),
    price: soldUsd === null ? { kind: "missing" as const } : { kind: "trade" as const, ref: "sold" },
  },
  bought: {
    mint: SOL_MINT,
    symbol: "SOL",
    amount: D(1),
    usd: boughtUsd === null ? null : D(boughtUsd),
    price: boughtUsd === null ? { kind: "missing" as const } : { kind: "trade" as const, ref: "bought" },
  },
});

describe("filling swap prices from pool candles", () => {
  it("prices an unpriced sold leg from the pool's minute candle when the bought leg is priced", async () => {
    server = await standIn((url) => ({
      json: url.pathname.includes("/ohlcv/minute") ? fixture("ohlcv.json") : {},
    }));
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    const [s] = await fillSwapPrices(cg, "solana", [poolSwap(null, "25")]);

    // Sold leg comes from the candle close ($0.00004 per BONK), not left null.
    expect(s?.sold.usd?.toString()).toBe("40");
    expect(s?.sold.price).toEqual({ kind: "candle", pool: POOL, minute: 1767348000 });
    // The bought leg already had a price and is kept as it was.
    expect(s?.bought.usd?.toString()).toBe("25");
    expect(s?.bought.price).toEqual({ kind: "trade", ref: "bought" });
    // Exactly one candle lookup, for the sold token in the swap's pool.
    expect(server.hits).toHaveLength(1);
    expect(server.hits[0]?.query.get("token")).toBe(BONK);
  });

  it("returns a fully priced pool swap unchanged, without any candle or market lookup", async () => {
    server = await standIn(() => ({ json: {} }));
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    const swap = poolSwap("40", "25");
    const [out] = await fillSwapPrices(cg, "solana", [swap]);

    expect(out).toBe(swap);
    expect(server.hits).toHaveLength(0);
  });
});
```

### src/pricing.ts:50 ConditionalExpression

Test: test/fill-swap-sold.test.ts

```diff
--- a/src/pricing.ts
+++ b/src/pricing.ts
@@ -48,5 +48,5 @@
   const out: SwapEvent[] = [];
   for (const s of swaps) {
-    if (!s.pool || (s.sold.usd !== null && s.bought.usd !== null)) {
+    if (!s.pool || (true && s.bought.usd !== null)) {
       out.push(s);
       continue;
```

```js
import { D } from "@owo/core";
import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { fillSwapPrices } from "../src/pricing";
import { type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("fillSwapPrices with a priced bought leg and an unpriced sold leg", () => {
  it("prices the sold leg from its pool's minute candle even though the bought leg already has a USD value", async () => {
    const minute = 1767348000;
    server = await standIn(() => ({
      json: { data: { attributes: { ohlcv_list: [[minute, 1, 1.1, 0.9, 2, 100]] } } },
    }));
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    const swap = {
      kind: "swap" as const,
      id: "s1",
      sig: "s1",
      wallet: MAIN,
      time: minute + 20,
      pool: "PoolBonkUsdc111111111111111111111111111111",
      sold: {
        mint: BONK,
        symbol: "BONK",
        amount: D(10),
        usd: null,
        price: { kind: "missing" as const },
      },
      bought: {
        mint: USDC,
        symbol: "USDC",
        amount: D(5),
        usd: D(5),
        price: { kind: "trade" as const, ref: "s1" },
      },
    };

    const [s] = await fillSwapPrices(cg, "solana", [swap]);

    // 10 BONK at the candle close of $2 each.
    expect(s?.sold.usd?.toString()).toBe("20");
    expect(s?.sold.price).toEqual({
      kind: "candle",
      pool: "PoolBonkUsdc111111111111111111111111111111",
      minute,
    });
    expect(s?.bought.usd?.toString()).toBe("5");
    expect(server.hits[0]?.query.get("token")).toBe(BONK);
  });
});
```

### src/pricing.ts:50 ConditionalExpression

Test: test/fill-swap-prices.test.ts

```diff
--- a/src/pricing.ts
+++ b/src/pricing.ts
@@ -48,5 +48,5 @@
   const out: SwapEvent[] = [];
   for (const s of swaps) {
-    if (!s.pool || (s.sold.usd !== null && s.bought.usd !== null)) {
+    if (!s.pool || (s.sold.usd !== null && true)) {
       out.push(s);
       continue;
```

```js
import { D, type SwapEvent } from "@owo/core";
import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { fillSwapPrices } from "../src/pricing";
import { fixture, type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const POOL = "PoolAddr1111111111111111111111111111111111111";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
});

describe("pricing a swap leg with no trade price", () => {
  it("prices the unpriced bought leg from the pool candle and leaves the priced sold leg alone", async () => {
    server = await standIn((url) => {
      if (url.pathname.includes("/ohlcv/minute")) return { json: fixture("ohlcv.json") };
      return { status: 404, json: {} };
    });
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    // time 1767348030 falls in the minute 1767348000, the first candle of the fixture (close 0.00004).
    const swap: SwapEvent = {
      kind: "swap",
      id: "s1",
      wallet: MAIN,
      time: 1767348030,
      sig: "s1",
      pool: POOL,
      sold: {
        mint: USDC,
        symbol: "USDC",
        amount: D("2"),
        usd: D("2"),
        price: { kind: "trade", ref: "t1" },
      },
      bought: {
        mint: BONK,
        symbol: "Bonk",
        amount: D("1000"),
        usd: null,
        price: { kind: "missing" },
      },
    };

    const [out] = await fillSwapPrices(cg, "solana", [swap]);
    if (!out || out.kind !== "swap") throw new Error("expected a swap back");

    // Bought leg priced from the candle: 1000 units x 0.00004 USD.
    expect(out.bought.usd?.toString()).toBe("0.04");
    expect(out.bought.price).toEqual({ kind: "candle", pool: POOL, minute: 1767348000 });
    // Sold leg was already priced and is untouched.
    expect(out.sold).toEqual(swap.sold);
    // The candle lookup was made for the bought token.
    expect(server.hits.filter((h) => h.path.includes("/ohlcv/minute"))[0]?.query.get("token")).toBe(BONK);
  });
});
```

### src/pricing.ts:50 EqualityOperator

Test: test/pricing-fill.test.ts

```diff
--- a/src/pricing.ts
+++ b/src/pricing.ts
@@ -48,5 +48,5 @@
   const out: SwapEvent[] = [];
   for (const s of swaps) {
-    if (!s.pool || (s.sold.usd !== null && s.bought.usd !== null)) {
+    if (!s.pool || (s.sold.usd !== null && s.bought.usd === null)) {
       out.push(s);
       continue;
```

```js
import { D, SOL_MINT } from "@owo/core";
import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { fillSwapPrices } from "../src/pricing";
import { type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const POOL = "PoolX1111111111111111111111111111111111111";
const MINUTE = 1767348000;
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

// A pool swap; `sold` and `bought` carry their USD values (null = not yet priced).
const swap = (id: string, soldUsd: string | null, boughtUsd: string | null, withPool = true) => ({
  kind: "swap" as const,
  id,
  sig: id,
  wallet: MAIN,
  time: MINUTE + 20,
  ...(withPool ? { pool: POOL } : {}),
  sold: {
    mint: BONK,
    symbol: "BONK",
    amount: D(10),
    usd: soldUsd === null ? null : D(soldUsd),
    price: soldUsd === null ? { kind: "missing" as const } : { kind: "trade" as const, ref: id },
  },
  bought: {
    mint: SOL_MINT,
    symbol: "SOL",
    amount: D(3),
    usd: boughtUsd === null ? null : D(boughtUsd),
    price: boughtUsd === null ? { kind: "missing" as const } : { kind: "trade" as const, ref: id },
  },
});

// One-minute candle at MINUTE with a close of 2 USD per unit.
const candleServer = () =>
  standIn((url) => ({
    json: url.pathname.includes("/ohlcv/minute")
      ? { data: { attributes: { ohlcv_list: [[MINUTE, 1, 2.5, 0.5, 2, 100]] } } }
      : {},
  }));

describe("filling swap prices: which swaps are left alone", () => {
  it("fills the missing bought leg from the candle when the sold leg is already priced", async () => {
    server = await candleServer();
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    const [s] = await fillSwapPrices(cg, "solana", [swap("half", "5", null)]);
    expect(s?.kind === "swap" && s.sold.usd?.toString()).toBe("5");
    // 3 SOL at a close of 2 USD each.
    expect(s?.kind === "swap" && s.bought.usd?.toString()).toBe("6");
    expect(s?.kind === "swap" && s.bought.price).toEqual({ kind: "candle", pool: POOL, minute: MINUTE });
    expect(server.hits.some((h) => h.path.includes("/ohlcv/minute"))).toBe(true);
  });

  it("returns a swap with both legs already priced unchanged, without any candle lookup", async () => {
    server = await candleServer();
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    const priced = swap("both", "5", "6");
    const [s] = await fillSwapPrices(cg, "solana", [priced]);
    expect(s).toBe(priced);
    expect(server.hits).toHaveLength(0);
  });

  it("passes a swap with no pool through untouched, without any candle lookup", async () => {
    server = await candleServer();
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    const poolless = swap("nopool", null, null, false);
    const [s] = await fillSwapPrices(cg, "solana", [poolless]);
    expect(s).toBe(poolless);
    expect(s?.kind === "swap" && s.bought.usd).toBeNull();
    expect(server.hits).toHaveLength(0);
  });
});
```

### src/pricing.ts:50 BlockStatement

Test: test/pricing-passthrough.test.ts

```diff
--- a/src/pricing.ts
+++ b/src/pricing.ts
@@ -48,8 +48,5 @@
   const out: SwapEvent[] = [];
   for (const s of swaps) {
-    if (!s.pool || (s.sold.usd !== null && s.bought.usd !== null)) {
-      out.push(s);
-      continue;
-    }
+    if (!s.pool || (s.sold.usd !== null && s.bought.usd !== null)) {}
     const sold = s.sold.usd === null ? await priceFromCandle(cg, network, s.pool, s.sold, s.time) : s.sold;
     const bought =
```

```js
import { D, SOL_MINT, type SwapEvent } from "@owo/core";
import { describe, expect, it, vi } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { fillSwapPrices } from "../src/pricing";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";

const swap = (id: string, pool: string | undefined, soldUsd: string | null, boughtUsd: string | null): SwapEvent =>
  ({
    kind: "swap",
    id,
    sig: id,
    wallet: MAIN,
    time: 1767348030,
    pool,
    sold: {
      mint: BONK,
      symbol: "BONK",
      amount: D(10),
      usd: soldUsd === null ? null : D(soldUsd),
      price: soldUsd === null ? { kind: "missing" } : { kind: "trade", ref: id },
    },
    bought: {
      mint: SOL_MINT,
      symbol: "SOL",
      amount: D(1),
      usd: boughtUsd === null ? null : D(boughtUsd),
      price: boughtUsd === null ? { kind: "missing" } : { kind: "trade", ref: id },
    },
  }) as SwapEvent;

describe("fillSwapPrices passes through swaps that need no pricing", () => {
  it("returns the same objects untouched and never calls CoinGecko for them", async () => {
    const cg = new CoinGecko({ apiKey: "k", plan: "pro" });
    const candles = vi
      .spyOn(cg, "poolMinuteCandles")
      .mockResolvedValue({ data: { attributes: { ohlcv_list: [] } } } as never);
    const pools = vi.spyOn(cg, "tokenPools").mockResolvedValue([]);

    const priced = swap("priced", "PoolBonkUsdc111111111111111111111111111111", "10", "10");
    // No pool: nothing to price from, so it must be passed through as well.
    const noPool = swap("nopool", undefined, null, null);
    const input = [priced, noPool];

    const out = await fillSwapPrices(cg, "solana", input);

    expect(candles).not.toHaveBeenCalled();
    expect(pools).not.toHaveBeenCalled();
    expect(out).toHaveLength(2);
    expect(out[0]).toBe(priced);
    expect(out[1]).toBe(noPool);
  });

  it("still prices a swap that has a pool and a missing leg (guards the spy)", async () => {
    const cg = new CoinGecko({ apiKey: "k", plan: "pro" });
    const candles = vi.spyOn(cg, "poolMinuteCandles").mockResolvedValue({
      data: { attributes: { ohlcv_list: [[1767348000, 1, 1, 1, 2, 1]] } },
    } as never);
    vi.spyOn(cg, "tokenPools").mockResolvedValue([]);

    const half = swap("half", "PoolUsdc", "10", null);
    const [out] = await fillSwapPrices(cg, "solana", [half]);

    expect(candles).toHaveBeenCalled();
    expect(out).not.toBe(half);
    expect(out?.kind === "swap" && out.bought.usd?.toString()).toBe("2");
  });
});
```

### src/pricing.ts:54 ConditionalExpression

Test: test/pricing.test.ts

```diff
--- a/src/pricing.ts
+++ b/src/pricing.ts
@@ -52,5 +52,5 @@
       continue;
     }
-    const sold = s.sold.usd === null ? await priceFromCandle(cg, network, s.pool, s.sold, s.time) : s.sold;
+    const sold = true ? await priceFromCandle(cg, network, s.pool, s.sold, s.time) : s.sold;
     const bought =
       s.bought.usd === null ? await priceFromCandle(cg, network, s.pool, s.bought, s.time) : s.bought;
```

```js
import { D, SOL_MINT, type SwapEvent } from "@owo/core";
import { describe, expect, it } from "vitest";
import type { CoinGecko } from "../src/coingecko";
import { fillSwapPrices } from "../src/pricing";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const POOL = "PoolBonkUsdc111111111111111111111111111111";
const minute = 1767348000;

/** A fake CoinGecko whose candle lookups always answer with a different close, recording each token asked for. */
function fakeCoinGecko() {
  const tokens: string[] = [];
  const cg = {
    poolMinuteCandles: async (_network: string, _pool: string, opts: { token: string }) => {
      tokens.push(opts.token);
      return { data: { attributes: { ohlcv_list: [[minute, 1, 1, 1, 0.7, 10]] } } };
    },
    tokenPools: async () => {
      throw new Error("no market lookup expected");
    },
  };
  return { cg: cg as unknown as CoinGecko, tokens };
}

function swap(): SwapEvent {
  return {
    kind: "swap",
    id: "sigX",
    sig: "sigX",
    wallet: MAIN,
    time: minute + 20,
    pool: POOL,
    sold: {
      mint: BONK,
      symbol: "BONK",
      amount: D(10),
      usd: D(5),
      price: { kind: "trade", ref: "sigX" },
    },
    bought: {
      mint: SOL_MINT,
      symbol: "SOL",
      amount: D(1),
      usd: null,
      price: { kind: "missing" },
    },
  } as SwapEvent;
}

describe("fillSwapPrices keeps a sold leg that already has a USD value", () => {
  it("leaves sold.usd at 5.0 and never asks the candle for the sold token", async () => {
    const { cg, tokens } = fakeCoinGecko();
    const [out] = await fillSwapPrices(cg, "solana", [swap()]);
    expect(out?.kind).toBe("swap");
    if (out?.kind !== "swap") throw new Error("expected a swap");
    expect(out.sold.usd?.toString()).toBe("5");
    expect(out.sold.price).toEqual({ kind: "trade", ref: "sigX" });
    expect(tokens).not.toContain(BONK);
    expect(tokens).toEqual([SOL_MINT]);
    // The unpriced bought leg is still priced from the candle.
    expect(out.bought.usd?.toString()).toBe("0.7");
  });
});
```

### src/pricing.ts:56 ConditionalExpression

Test: test/pricing-bought-leg.test.ts

```diff
--- a/src/pricing.ts
+++ b/src/pricing.ts
@@ -54,5 +54,5 @@
     const sold = s.sold.usd === null ? await priceFromCandle(cg, network, s.pool, s.sold, s.time) : s.sold;
     const bought =
-      s.bought.usd === null ? await priceFromCandle(cg, network, s.pool, s.bought, s.time) : s.bought;
+      true ? await priceFromCandle(cg, network, s.pool, s.bought, s.time) : s.bought;
     out.push({
       ...s,
```

```js
import { D, SOL_MINT } from "@owo/core";
import { describe, expect, it } from "vitest";
import type { CoinGecko } from "../src/coingecko";
import { fillSwapPrices } from "../src/pricing";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const minute = 1767348000;

describe("fillSwapPrices leaves a known bought leg alone", () => {
  it("keeps the bought leg's own price and never asks for its candle", async () => {
    const tokensAsked: string[] = [];
    const cg = {
      poolMinuteCandles: async (_network: string, _pool: string, opts: { token: string }) => {
        tokensAsked.push(opts.token);
        return { data: { attributes: { ohlcv_list: [[minute, 1, 1, 1, 7, 100]] } } };
      },
      tokenPools: async () => [],
    } as unknown as CoinGecko;

    const swap = {
      kind: "swap" as const,
      id: "known-bought",
      sig: "known-bought",
      wallet: MAIN,
      time: minute + 20,
      pool: "PoolX",
      sold: {
        mint: BONK,
        symbol: "BONK",
        amount: D(10),
        usd: null,
        price: { kind: "missing" as const },
      },
      bought: {
        mint: SOL_MINT,
        symbol: "SOL",
        amount: D(1),
        usd: D(50),
        price: { kind: "trade" as const, ref: "known-bought" },
      },
    };

    const [out] = await fillSwapPrices(cg, "solana", [swap]);
    expect(out?.kind).toBe("swap");
    if (out?.kind !== "swap") throw new Error("expected a swap");
    // The sold leg is priced from the candle: 10 BONK at a close of $7.
    expect(out.sold.usd?.toString()).toBe("70");
    // The bought leg already had a dollar value and must keep it unchanged.
    expect(out.bought.usd?.toString()).toBe("50");
    expect(out.bought.price).toEqual({ kind: "trade", ref: "known-bought" });
    // Only the sold token was looked up; no candle request for the bought token.
    expect(tokensAsked).toEqual([BONK]);
  });
});
```

### src/pricing.ts:80 ConditionalExpression

Test: test/pricing.test.ts

```diff
--- a/src/pricing.ts
+++ b/src/pricing.ts
@@ -78,5 +78,5 @@
   const pools = await cg.tokenPools(network, mint);
   const top = pools[0];
-  if (!top) return { evidence: "CoinGecko lists no pool for this token" };
+  if (false) return { evidence: "CoinGecko lists no pool for this token" };
   const res = await cg.poolMinuteCandles(network, top.attributes.address, {
     beforeTimestamp: time,
```

```js
import { describe, expect, it, vi } from "vitest";
import type { CoinGecko } from "../src/coingecko";
import { noMarketEvidence } from "../src/pricing";

const MINT = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";

describe("noMarketEvidence", () => {
  it("reports no market with no pool field when CoinGecko lists no pool for the token", async () => {
    const tokenPools = vi.fn(async () => []);
    const poolMinuteCandles = vi.fn(async () => ({ data: { attributes: { ohlcv_list: [] } } }));
    const cg = { tokenPools, poolMinuteCandles } as unknown as CoinGecko;

    const found = await noMarketEvidence(cg, "solana", MINT, 1767348030);

    expect(found).toEqual({ evidence: "CoinGecko lists no pool for this token" });
    expect(found).not.toHaveProperty("pool");
    expect(tokenPools).toHaveBeenCalledWith("solana", MINT);
    expect(poolMinuteCandles).not.toHaveBeenCalled();
  });
});
```

### src/pricing.ts:85 BooleanLiteral

Test: test/no-market-evidence.test.ts

```diff
--- a/src/pricing.ts
+++ b/src/pricing.ts
@@ -83,5 +83,5 @@
     limit: 1000,
     token: mint,
-    includeEmpty: true,
+    includeEmpty: false,
   });
   const list = res.data.attributes.ohlcv_list.filter((c) => c[0] > time - 60_000);
```

```js
import { describe, expect, it } from "vitest";
import type { CoinGecko } from "../src/coingecko";
import { noMarketEvidence } from "../src/pricing";

const NETWORK = "solana";
const MINT = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const POOL = "DeadPool1111111111111111111111111111111111";
const TIME = 1767348030;

interface PoolCall {
  network: string;
  pool: string;
  opts: { beforeTimestamp: number; limit: number; token: string; includeEmpty: boolean };
}

/**
 * A fake client for the pool's minute candles. Like the real endpoint, it returns zero-volume
 * minutes only when `includeEmpty` is requested; otherwise it returns only minutes that traded.
 */
function fakeClient(calls: PoolCall[]): CoinGecko {
  const fake = {
    async tokenPools() {
      return [{ id: POOL, attributes: { address: POOL } }];
    },
    async poolMinuteCandles(network: string, pool: string, opts: PoolCall["opts"]) {
      calls.push({ network, pool, opts });
      const ohlcv_list = opts.includeEmpty
        ? [[TIME - 30, 1, 1, 1, 1, 0]] // zero volume: no trade in that minute
        : [[TIME - 30, 1, 1, 1, 1, 250]]; // a trade happened: must not count as "no market"
      return { data: { attributes: { ohlcv_list } } };
    },
  };
  return fake as unknown as CoinGecko;
}

describe("noMarketEvidence", () => {
  it("asks the deepest pool for empty minutes and reports its address when it had no trades", async () => {
    const calls: PoolCall[] = [];
    const found = await noMarketEvidence(fakeClient(calls), NETWORK, MINT, TIME);

    expect(calls).toHaveLength(1);
    expect(calls[0]).toEqual({
      network: NETWORK,
      pool: POOL,
      opts: { beforeTimestamp: TIME, limit: 1000, token: MINT, includeEmpty: true },
    });
    expect(found).toEqual({
      pool: POOL,
      evidence: "no trades in its deepest pool in the 1,000 minutes before",
    });
  });
});
```

### src/pricing.ts:81 ObjectLiteral

Test: test/no-market-evidence.test.ts

```diff
--- a/src/pricing.ts
+++ b/src/pricing.ts
@@ -79,10 +79,5 @@
   const top = pools[0];
   if (!top) return { evidence: "CoinGecko lists no pool for this token" };
-  const res = await cg.poolMinuteCandles(network, top.attributes.address, {
-    beforeTimestamp: time,
-    limit: 1000,
-    token: mint,
-    includeEmpty: true,
-  });
+  const res = await cg.poolMinuteCandles(network, top.attributes.address, {});
   const list = res.data.attributes.ohlcv_list.filter((c) => c[0] > time - 60_000);
   if (list.length === 0 || list.every((c) => c[5] === 0)) {
```

```js
import { describe, expect, it, vi } from "vitest";
import type { CoinGecko } from "../src/coingecko";
import { noMarketEvidence } from "../src/pricing";

const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const DEEP_POOL = "DeadPool1111111111111111111111111111111111";
const TIME = 1767348000;

describe("noMarketEvidence minute-candle query", () => {
  it("asks the deepest pool for 1,000 empty-inclusive minute candles before the time, for the mint", async () => {
    const emptyCandles = { data: { attributes: { ohlcv_list: [] } } };
    const tokenPools = vi.fn().mockResolvedValue([{ attributes: { address: DEEP_POOL } }]);
    const poolMinuteCandles = vi.fn().mockResolvedValue(emptyCandles);
    const cg = { tokenPools, poolMinuteCandles } as unknown as CoinGecko;

    const found = await noMarketEvidence(cg, "solana", BONK, TIME);

    expect(found).toEqual({
      pool: DEEP_POOL,
      evidence: "no trades in its deepest pool in the 1,000 minutes before",
    });
    expect(poolMinuteCandles).toHaveBeenCalledTimes(1);
    expect(poolMinuteCandles).toHaveBeenCalledWith("solana", DEEP_POOL, {
      beforeTimestamp: TIME,
      limit: 1000,
      token: BONK,
      includeEmpty: true,
    });
  });
});
```

### src/pricing.ts:87 MethodExpression

Test: test/pricing.test.ts

```diff
--- a/src/pricing.ts
+++ b/src/pricing.ts
@@ -85,5 +85,5 @@
     includeEmpty: true,
   });
-  const list = res.data.attributes.ohlcv_list.filter((c) => c[0] > time - 60_000);
+  const list = res.data.attributes.ohlcv_list;
   if (list.length === 0 || list.every((c) => c[5] === 0)) {
     return {
```

```js
import { describe, expect, it } from "vitest";
import type { CgOhlcv, CgPool, CoinGecko } from "../src/coingecko";
import { noMarketEvidence } from "../src/pricing";

const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const TOP_POOL = "TopPool11111111111111111111111111111111111";
const time = 1767348000;

describe("noMarketEvidence", () => {
  it("reports no market when the deepest pool's trades all fall before the window", async () => {
    // Candles with volume, but every timestamp is at or before time - 60_000: nothing inside the window.
    const stale: CgOhlcv = {
      data: {
        attributes: {
          ohlcv_list: [
            [time - 60_000, 1, 1.1, 0.9, 1, 500],
            [time - 3_600_000, 1, 1.1, 0.9, 1, 800],
          ],
        },
      },
    };
    const pools = [{ attributes: { address: TOP_POOL } }] as unknown as CgPool[];
    const cg = {
      tokenPools: async () => pools,
      poolMinuteCandles: async () => stale,
    } as unknown as CoinGecko;

    const found = await noMarketEvidence(cg, "solana", BONK, time);
    expect(found).toEqual({
      pool: TOP_POOL,
      evidence: "no trades in its deepest pool in the 1,000 minutes before",
    });
  });
});
```

### src/pricing.ts:87 ArrowFunction

Test: test/no-market-evidence.test.ts

```diff
--- a/src/pricing.ts
+++ b/src/pricing.ts
@@ -85,5 +85,5 @@
     includeEmpty: true,
   });
-  const list = res.data.attributes.ohlcv_list.filter((c) => c[0] > time - 60_000);
+  const list = res.data.attributes.ohlcv_list.filter(() => undefined);
   if (list.length === 0 || list.every((c) => c[5] === 0)) {
     return {
```

```js
import { describe, expect, it } from "vitest";
import type { Candle, CoinGecko } from "../src/coingecko";
import { noMarketEvidence } from "../src/pricing";

const NETWORK = "solana";
const MINT = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const POOL = "DeepPool1111111111111111111111111111111111";
const TIME = 1767348030;

// A CoinGecko stand-in with only the two calls noMarketEvidence makes.
function fakeCoinGecko(candles: Candle[]): CoinGecko {
  return {
    tokenPools: async () => [{ id: "p", attributes: { address: POOL } }],
    poolMinuteCandles: async () => ({ data: { attributes: { ohlcv_list: candles } } }),
  } as unknown as CoinGecko;
}

describe("noMarketEvidence over the minute window before a time", () => {
  it("finds a market when a candle inside the 60s window before the time has volume", async () => {
    // Timestamp 30s before `time`: inside the window; volume at index 5 is nonzero.
    const cg = fakeCoinGecko([[TIME - 30, 1, 1, 1, 1, 10]]);
    await expect(noMarketEvidence(cg, NETWORK, MINT, TIME)).resolves.toBeNull();
  });

  it("reports no market with the pool when the only volume is older than the 60s window", async () => {
    // Nonzero volume, but two minutes before `time`: outside the window, so it does not count.
    const cg = fakeCoinGecko([[TIME - 120_000, 1, 1, 1, 1, 10]]);
    await expect(noMarketEvidence(cg, NETWORK, MINT, TIME)).resolves.toEqual({
      pool: POOL,
      evidence: "no trades in its deepest pool in the 1,000 minutes before",
    });
  });
});
```

### src/pricing.ts:88 ConditionalExpression

Test: test/no-market.test.ts

```diff
--- a/src/pricing.ts
+++ b/src/pricing.ts
@@ -86,5 +86,5 @@
   });
   const list = res.data.attributes.ohlcv_list.filter((c) => c[0] > time - 60_000);
-  if (list.length === 0 || list.every((c) => c[5] === 0)) {
+  if (true) {
     return {
       pool: top.attributes.address,
```

```js
import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko, type Candle } from "../src/coingecko";
import { noMarketEvidence } from "../src/pricing";
import { type StandIn, standIn } from "./stand-in";

const MINT = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const POOL = "PoolBonkUsdc111111111111111111111111111111";
const noWait = { retries: 3, baseDelayMs: 1, sleep: async () => {} };
const time = 1767348030;
const minute = time - (time % 60);

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

async function serve(candles: Candle[]): Promise<CoinGecko> {
  server = await standIn((url) =>
    url.pathname.endsWith("/pools")
      ? { json: { data: [{ id: "p", attributes: { address: POOL } }] } }
      : { json: { data: { attributes: { ohlcv_list: candles } } } },
  );
  return new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
}

describe("noMarketEvidence on the deepest pool's candles", () => {
  it("reports a market (null) when an in-window candle has volume", async () => {
    const cg = await serve([[minute, 1, 1, 1, 1, 5]]);
    await expect(noMarketEvidence(cg, "solana", MINT, time)).resolves.toBeNull();
  });

  it("reports evidence when every in-window candle has zero volume", async () => {
    const cg = await serve([[minute, 1, 1, 1, 1, 0]]);
    await expect(noMarketEvidence(cg, "solana", MINT, time)).resolves.toEqual({
      pool: POOL,
      evidence: "no trades in its deepest pool in the 1,000 minutes before",
    });
  });

  it("reports evidence when no candle falls inside the window", async () => {
    const cg = await serve([[time - 60_000 - 60, 1, 1, 1, 1, 9]]);
    await expect(noMarketEvidence(cg, "solana", MINT, time)).resolves.toEqual({
      pool: POOL,
      evidence: "no trades in its deepest pool in the 1,000 minutes before",
    });
  });
});
```

### src/pricing.ts:88 LogicalOperator

Test: test/no-market-evidence.test.ts

```diff
--- a/src/pricing.ts
+++ b/src/pricing.ts
@@ -86,5 +86,5 @@
   });
   const list = res.data.attributes.ohlcv_list.filter((c) => c[0] > time - 60_000);
-  if (list.length === 0 || list.every((c) => c[5] === 0)) {
+  if (list.length === 0 && list.every(c => c[5] === 0)) {
     return {
       pool: top.attributes.address,
```

```js
import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { noMarketEvidence } from "../src/pricing";
import { type StandIn, standIn } from "./stand-in";

const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const TOP = "TopPool11111111111111111111111111111111111";
const noWait = { retries: 3, baseDelayMs: 1, sleep: async () => {} };
const time = 1767348030;
const minute = time - (time % 60);

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

/** A stand-in where the token lists one pool and its minute candles are the given rows. */
async function withCandles(rows: number[][]): Promise<CoinGecko> {
  server = await standIn((url) => {
    if (url.pathname.includes("/tokens/") && url.pathname.endsWith("/pools")) {
      return { json: { data: [{ id: "p", attributes: { address: TOP } }] } };
    }
    if (url.pathname.includes("/ohlcv/minute")) {
      return { json: { data: { attributes: { ohlcv_list: rows } } } };
    }
    return { status: 404, json: {} };
  });
  return new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
}

describe("noMarketEvidence volume check", () => {
  it("reports no market when candles in the window all have zero volume", async () => {
    // Candles inside the window (after time - 60_000) that traded nothing.
    const cg = await withCandles([
      [minute, 1, 1, 1, 1, 0],
      [minute - 60, 1, 1, 1, 1, 0],
    ]);
    await expect(noMarketEvidence(cg, "solana", BONK, time)).resolves.toEqual({
      pool: TOP,
      evidence: "no trades in its deepest pool in the 1,000 minutes before",
    });
  });

  it("finds a market when at least one candle in the window has volume", async () => {
    const cg = await withCandles([
      [minute, 1, 1, 1, 1, 0],
      [minute - 60, 1, 1, 1, 1, 25],
    ]);
    await expect(noMarketEvidence(cg, "solana", BONK, time)).resolves.toBeNull();
  });
});
```

### src/pricing.ts:88 EqualityOperator

Test: test/no-market-evidence.test.ts

```diff
--- a/src/pricing.ts
+++ b/src/pricing.ts
@@ -86,5 +86,5 @@
   });
   const list = res.data.attributes.ohlcv_list.filter((c) => c[0] > time - 60_000);
-  if (list.length === 0 || list.every((c) => c[5] === 0)) {
+  if (list.length !== 0 || list.every((c) => c[5] === 0)) {
     return {
       pool: top.attributes.address,
```

```js
import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { noMarketEvidence } from "../src/pricing";
import { type StandIn, standIn } from "./stand-in";

const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const POOL = "TradedPool11111111111111111111111111111111";
const noWait = { retries: 3, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("noMarketEvidence", () => {
  it("resolves null when the deepest pool traded in the 60s window before the time", async () => {
    const time = 1767348000;
    // A one-minute candle inside the window (time - 60s, time] with nonzero volume.
    const traded = [[time - 30, 1, 1, 1, 1, 50]];
    server = await standIn((url) =>
      url.pathname.endsWith("/pools") && url.pathname.includes("/tokens/")
        ? { json: { data: [{ id: "p", attributes: { address: POOL } }] } }
        : { json: { data: { attributes: { ohlcv_list: traded } } } },
    );
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    await expect(noMarketEvidence(cg, "solana", BONK, time)).resolves.toBeNull();
    expect(server.hits.some((h) => h.path.endsWith(`/pools/${POOL}/ohlcv/minute`))).toBe(true);
  });
});
```

### src/pricing.ts:108 MethodExpression

Test: test/check-trade-prices.test.ts

```diff
--- a/src/pricing.ts
+++ b/src/pricing.ts
@@ -106,12 +106,5 @@
   max = 12,
 ): Promise<ChainEvent[]> {
-  const candidates = events.filter(
-    (e): e is SwapEvent =>
-      e.kind === "swap" &&
-      !!e.pool &&
-      e.sold.price.kind === "trade" &&
-      e.sold.usd !== null &&
-      e.sold.amount.gt(0),
-  );
+  const candidates = events;
   const step = Math.max(1, Math.floor(candidates.length / max));
   const picked = new Set(candidates.filter((_, i) => i % step === 0).slice(0, max));
```

```js
import { type ChainEvent, D, SOL_MINT, type SwapEvent } from "@owo/core";
import { describe, expect, it, vi } from "vitest";
import type { CoinGecko } from "../src/coingecko";
import { checkTradePrices } from "../src/pricing";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const MINUTE = 1767348000;

/** A stub CoinGecko whose minute candle always covers the price 1.05 (range 0.9 to 1.1). */
function stubCg() {
  const poolMinuteCandles = vi.fn(async () => ({
    data: { attributes: { ohlcv_list: [[MINUTE, 1, 1.1, 0.9, 1, 100]] } },
  }));
  return { cg: { poolMinuteCandles } as unknown as CoinGecko, poolMinuteCandles };
}

function swap(id: string, overrides: Partial<SwapEvent> = {}, sold: Partial<SwapEvent["sold"]> = {}): SwapEvent {
  return {
    kind: "swap",
    id,
    sig: id,
    wallet: MAIN,
    time: MINUTE + 20,
    pool: "PoolX",
    sold: {
      mint: BONK,
      symbol: "BONK",
      amount: D(10),
      usd: D("10.5"),
      price: { kind: "trade", ref: id },
      ...sold,
    },
    bought: {
      mint: SOL_MINT,
      symbol: "SOL",
      amount: D(1),
      usd: D("10.5"),
      price: { kind: "trade", ref: id },
    },
    ...overrides,
  } as SwapEvent;
}

function transfer(id: string): ChainEvent {
  return {
    kind: "transfer",
    id,
    wallet: MAIN,
    time: MINUTE + 20,
    sig: id,
    direction: "out",
    counterparty: "BotWa11et22222222222222222222222222222222222",
    leg: {
      mint: SOL_MINT,
      symbol: "SOL",
      amount: D(1),
      usd: null,
      price: { kind: "missing" },
    },
  } as ChainEvent;
}

function checkedIds(out: ChainEvent[]): string[] {
  return out.flatMap((e) => (e.kind === "swap" && e.priceCheck ? [e.id] : []));
}

describe("checkTradePrices eligibility", () => {
  it("checks only the swap that is eligible, and asks CoinGecko only about it", async () => {
    const { cg, poolMinuteCandles } = stubCg();
    const events: ChainEvent[] = [
      transfer("move"),
      swap("noPool", { pool: undefined }),
      swap("notTrade", {}, { price: { kind: "missing" } }),
      swap("noUsd", {}, { usd: null }),
      swap("zeroAmount", {}, { amount: D(0) }),
      swap("eligible"),
    ];

    const out = await checkTradePrices(cg, "solana", events);

    expect(checkedIds(out)).toEqual(["eligible"]);
    const eligible = out.find((e) => e.id === "eligible");
    expect(eligible?.kind === "swap" && eligible.priceCheck?.inside).toBe(true);
    expect(poolMinuteCandles).toHaveBeenCalledTimes(1);
    expect(poolMinuteCandles).toHaveBeenCalledWith(
      "solana",
      "PoolX",
      expect.objectContaining({ token: BONK, includeEmpty: false }),
    );
  });

  it("spreads the max checks evenly over the eligible swaps", async () => {
    const { cg, poolMinuteCandles } = stubCg();
    const events: ChainEvent[] = [
      swap("e0"),
      swap("ineligible", {}, { price: { kind: "missing" } }),
      swap("e1"),
      swap("e2"),
      swap("e3"),
    ];

    const out = await checkTradePrices(cg, "solana", events, 2);

    // Four eligible swaps with max 2: step 2, so the first and third are checked.
    expect(checkedIds(out)).toEqual(["e0", "e2"]);
    expect(poolMinuteCandles).toHaveBeenCalledTimes(2);
  });
});
```

### src/pricing.ts:110 ConditionalExpression

Test: test/check-trade-prices.test.ts

```diff
--- a/src/pricing.ts
+++ b/src/pricing.ts
@@ -108,9 +108,5 @@
   const candidates = events.filter(
     (e): e is SwapEvent =>
-      e.kind === "swap" &&
-      !!e.pool &&
-      e.sold.price.kind === "trade" &&
-      e.sold.usd !== null &&
-      e.sold.amount.gt(0),
+      true,
   );
   const step = Math.max(1, Math.floor(candidates.length / max));
```

```js
import { type ChainEvent, D, SOL_MINT } from "@owo/core";
import { describe, expect, it, vi } from "vitest";
import type { CoinGecko } from "../src/coingecko";
import { checkTradePrices } from "../src/pricing";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const minute = 1767348000;

type Swap = Extract<ChainEvent, { kind: "swap" }>;

const leg = (mint: string, symbol: string, amount: string, usd: string | null, kind = "trade") =>
  ({
    mint,
    symbol,
    amount: D(amount),
    usd: usd === null ? null : D(usd),
    price: kind === "trade" ? { kind: "trade" as const, ref: "r" } : { kind: "missing" as const },
  }) as Swap["sold"];

const swap = (id: string, over: Partial<Swap> = {}, soldOver: Partial<Swap["sold"]> = {}): Swap =>
  ({
    kind: "swap",
    id,
    sig: id,
    wallet: MAIN,
    time: minute + 20,
    pool: "PoolX",
    ...over,
    sold: { ...leg(BONK, "BONK", "10", "10.5"), ...soldOver },
    bought: leg(SOL_MINT, "SOL", "1", "10.5"),
  }) as Swap;

const transfer = {
  kind: "transfer" as const,
  id: "xfer",
  sig: "xfer",
  wallet: MAIN,
  time: minute + 20,
  direction: "out" as const,
  counterparty: "Other",
  leg: leg(BONK, "BONK", "1", "1"),
};

describe("checkTradePrices selection", () => {
  it("checks only the qualifying swap and leaves every excluded event without a priceCheck", async () => {
    const poolMinuteCandles = vi.fn(async (_network: string, _pool: string, _opts: unknown) => ({
      data: { attributes: { ohlcv_list: [[minute, 1, 1.1, 0.9, 1, 100] as [number, number, number, number, number, number]] } },
    }));
    const cg = { poolMinuteCandles } as unknown as CoinGecko;

    const qualifying = swap("good");
    const events: ChainEvent[] = [
      transfer,
      swap("nopool", { pool: undefined }),
      swap("kindnotrade", {}, { price: { kind: "missing" } as Swap["sold"]["price"] }),
      swap("nousd", {}, { usd: null }),
      swap("zeroamount", {}, { amount: D(0) }),
      qualifying,
    ];

    const out = await checkTradePrices(cg, "solana", events);

    // Only the qualifying swap is priced against its pool's candle.
    expect(poolMinuteCandles).toHaveBeenCalledTimes(1);
    expect(poolMinuteCandles.mock.calls[0]?.[1]).toBe("PoolX");

    // Excluded events carry no priceCheck property at all.
    for (const e of out) {
      if (e.id === "good") continue;
      expect(e).not.toHaveProperty("priceCheck");
    }

    // The qualifying swap's check is unchanged: 10.5 / 10 = 1.05, inside 0.9..1.1.
    const checked = out.find((e) => e.id === "good");
    expect(checked).toMatchObject({
      priceCheck: { minute, price: "1.05", low: "0.9", high: "1.1", inside: true },
    });
    expect(out).toHaveLength(events.length);
  });
});
```

### src/pricing.ts:110 LogicalOperator

Test: test/trade-check-candidates.test.ts

```diff
--- a/src/pricing.ts
+++ b/src/pricing.ts
@@ -108,9 +108,5 @@
   const candidates = events.filter(
     (e): e is SwapEvent =>
-      e.kind === "swap" &&
-      !!e.pool &&
-      e.sold.price.kind === "trade" &&
-      e.sold.usd !== null &&
-      e.sold.amount.gt(0),
+      e.kind === "swap" && !!e.pool && e.sold.price.kind === "trade" && e.sold.usd !== null || e.sold.amount.gt(0),
   );
   const step = Math.max(1, Math.floor(candidates.length / max));
```

```js
import { D, SOL_MINT } from "@owo/core";
import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { checkTradePrices } from "../src/pricing";
import { type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const noWait = { retries: 3, baseDelayMs: 1, sleep: async () => {} };
const minute = 1767348000;

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

type Price = { kind: "trade"; ref: string } | { kind: "missing" };

const swap = (
  id: string,
  over: { pool?: string; soldPrice?: Price; soldUsd?: string | null; soldAmount?: number } = {},
) => ({
  kind: "swap" as const,
  id,
  sig: id,
  wallet: MAIN,
  time: minute + 20,
  pool: over.pool === undefined ? "PoolX" : over.pool,

  sold: {
    mint: BONK,
    symbol: "BONK",
    amount: D(over.soldAmount ?? 10),
    usd: over.soldUsd === undefined ? D("10") : over.soldUsd === null ? null : D(over.soldUsd),
    price: over.soldPrice ?? ({ kind: "trade", ref: id } as Price),
  },
  bought: {
    mint: SOL_MINT,
    symbol: "SOL",
    amount: D(1),
    usd: D("10"),
    price: { kind: "trade" as const, ref: id },
  },
});

describe("trade price checks only for qualifying swaps", () => {
  it("checks and requests a candle only for swaps with pool, trade price, USD, and sold amount > 0", async () => {
    server = await standIn(() => ({
      json: { data: { attributes: { ohlcv_list: [[minute, 1, 1.1, 0.9, 1, 100]] } } },
    }));
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    const events = [
      swap("qualifies"),
      { ...swap("noPool"), pool: undefined },
      swap("notTrade", { soldPrice: { kind: "missing" } }),
      swap("noUsd", { soldUsd: null }),
      swap("zeroSold", { soldAmount: 0 }),
    ];

    const out = await checkTradePrices(cg, "solana", events);

    const checked = out.filter((e) => e.kind === "swap" && e.priceCheck !== undefined).map((e) => e.id);
    expect(checked).toEqual(["qualifies"]);
    for (const e of out) {
      if (e.kind === "swap" && e.id !== "qualifies") expect(e.priceCheck).toBeUndefined();
    }
    expect(server.hits).toHaveLength(1);
    expect(server.hits[0]?.query.get("before_timestamp")).toBe(String(minute + 60));
    expect(server.hits[0]?.query.get("token")).toBe(BONK);
  });
});
```

### src/pricing.ts:110 ConditionalExpression

Test: test/check-trade-candidates.test.ts

```diff
--- a/src/pricing.ts
+++ b/src/pricing.ts
@@ -108,8 +108,5 @@
   const candidates = events.filter(
     (e): e is SwapEvent =>
-      e.kind === "swap" &&
-      !!e.pool &&
-      e.sold.price.kind === "trade" &&
-      e.sold.usd !== null &&
+      true &&
       e.sold.amount.gt(0),
   );
```

```js
import { type ChainEvent, D, SOL_MINT } from "@owo/core";
import { describe, expect, it } from "vitest";
import type { CoinGecko } from "../src/coingecko";
import { checkTradePrices } from "../src/pricing";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const minute = 1767348000;

describe("checkTradePrices candidate selection", () => {
  it("checks only the valid priced swap, never throws on other events, and never queries their pools", async () => {
    const calls: unknown[][] = [];
    const cg = {
      poolMinuteCandles: async (...args: unknown[]) => {
        calls.push(args);
        return { data: { attributes: { ohlcv_list: [[minute, 1, 1.1, 0.9, 1, 100]] } } };
      },
    } as unknown as CoinGecko;

    const leg = (mint: string, symbol: string, usd: string | null, amount = D(10)) => ({
      mint,
      symbol,
      amount,
      usd: usd === null ? null : D(usd),
      price: usd === null ? ({ kind: "missing" } as const) : ({ kind: "trade" } as const),
    });
    const swap = (id: string, sold: ReturnType<typeof leg>, pool: string | undefined): ChainEvent => ({
      kind: "swap",
      id,
      sig: id,
      wallet: MAIN,
      time: minute + 20,
      pool,
      sold: sold as never,
      bought: leg(SOL_MINT, "SOL", "10", D(1)) as never,
    });

    // A transfer has no `sold` leg; a swap with usd null has no trade price; a swap with no pool
    // cannot be looked up. Only the last swap is valid. With max=1, any wrongly admitted
    // candidate placed first would take the single slot and the valid swap would go unchecked.
    const transfer: ChainEvent = {
      kind: "transfer",
      id: "t",
      sig: "t",
      wallet: MAIN,
      time: minute + 5,
      direction: "out",
      counterparty: "Other",
      leg: leg(SOL_MINT, "SOL", null),
    } as never;
    const usdNull = swap("usdNull", leg(BONK, "BONK", null), "PoolX");
    const noPool = swap("noPool", leg(BONK, "BONK", "10"), undefined);
    const valid = swap("valid", leg(BONK, "BONK", "10.5"), "PoolX");

    const out = await checkTradePrices(cg, "solana", [transfer, usdNull, noPool, valid], 1);

    const checked = out.filter((e) => e.kind === "swap" && e.priceCheck !== undefined);
    expect(checked.map((e) => e.id)).toEqual(["valid"]);
    expect(out.find((e) => e.id === "valid")).toMatchObject({ priceCheck: { inside: true } });

    // Exactly one candle lookup, and it is for the valid swap's pool and token.
    expect(calls).toHaveLength(1);
    expect(calls[0]?.[1]).toBe("PoolX");
    expect((calls[0]?.[2] as { token?: string }).token).toBe(BONK);
  });
});
```

### src/pricing.ts:110 LogicalOperator

Test: test/pricing-checks.test.ts

```diff
--- a/src/pricing.ts
+++ b/src/pricing.ts
@@ -108,8 +108,5 @@
   const candidates = events.filter(
     (e): e is SwapEvent =>
-      e.kind === "swap" &&
-      !!e.pool &&
-      e.sold.price.kind === "trade" &&
-      e.sold.usd !== null &&
+      e.kind === "swap" && !!e.pool && e.sold.price.kind === "trade" || e.sold.usd !== null &&
       e.sold.amount.gt(0),
   );
```

```js
import { type ChainEvent, D } from "@owo/core";
import { describe, expect, it } from "vitest";
import type { CoinGecko } from "../src/coingecko";
import { checkTradePrices } from "../src/pricing";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BOT = "BotWa11et22222222222222222222222222222222222";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const minute = 1767348000;

type Call = { pool: string; token: string };

/** A stand-in client that records every pool candle request and returns one fixed candle. */
function recordingClient(calls: Call[]): CoinGecko {
  return {
    async poolMinuteCandles(_network: string, pool: string, opts: { token: string }) {
      calls.push({ pool, token: opts.token });
      return { data: { attributes: { ohlcv_list: [[minute, 1, 1.1, 0.9, 1, 100]] } } };
    },
  } as unknown as CoinGecko;
}

function swap(id: string, pool: string | null, price: string, usd: string | null, amount = "10") {
  return {
    kind: "swap",
    id,
    sig: id,
    wallet: MAIN,
    time: minute + 20,
    pool,
    sold: {
      mint: BONK,
      symbol: "BONK",
      amount: D(amount),
      usd: usd === null ? null : D(usd),
      price: { kind: price, ref: id },
    },
    bought: {
      mint: BOT,
      symbol: "SOL",
      amount: D(1),
      usd: D(usd ?? 0),
      price: { kind: "trade", ref: id },
    },
  };
}

const transfer = {
  kind: "transfer",
  id: "move",
  sig: "move",
  wallet: MAIN,
  time: minute + 30,
  direction: "out",
  counterparty: BOT,
  leg: { mint: BONK, symbol: "BONK", amount: D(5), usd: null, price: { kind: "missing" } },
};

describe("checkTradePrices candidate selection", () => {
  it("checks only a trade swap with a pool and a dollar value, and ignores other events", async () => {
    const calls: Call[] = [];
    const cg = recordingClient(calls);
    const events = [
      swap("valid", "PoolX", "trade", "10.5"),
      // No pool: must not be checked, and must not reach the candle endpoint with a null pool.
      swap("nopool", null, "trade", "20"),
      // Trade price missing although a dollar value exists: not a trade-priced swap.
      swap("missing", "PoolY", "missing", "20"),
      transfer,
    ] as unknown as ChainEvent[];

    const out = await checkTradePrices(cg, "solana", events);
    const byId = new Map(
      out.map((e) => [e.id, e] as const),
    );

    const valid = byId.get("valid");
    expect(valid?.kind === "swap" ? valid.priceCheck?.inside : undefined).toBe(true);

    const nopool = byId.get("nopool");
    expect(nopool?.kind === "swap" ? nopool.priceCheck : undefined).toBeUndefined();

    const missing = byId.get("missing");
    expect(missing?.kind === "swap" ? missing.priceCheck : undefined).toBeUndefined();

    expect(byId.get("move")).toEqual(transfer);

    // Only the valid swap reaches the candle endpoint, and only once.
    expect(calls).toEqual([{ pool: "PoolX", token: BONK }]);
  });
});
```

### src/pricing.ts:110 ConditionalExpression

Test: test/trade-price-filter.test.ts

```diff
--- a/src/pricing.ts
+++ b/src/pricing.ts
@@ -108,7 +108,5 @@
   const candidates = events.filter(
     (e): e is SwapEvent =>
-      e.kind === "swap" &&
-      !!e.pool &&
-      e.sold.price.kind === "trade" &&
+      true &&
       e.sold.usd !== null &&
       e.sold.amount.gt(0),
```

```js
import { D, SOL_MINT } from "@owo/core";
import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { checkTradePrices } from "../src/pricing";
import { type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const noWait = { retries: 3, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("trade price checks select only trade swaps with a pool", () => {
  it("checks only the valid trade swap and ignores swaps without a trade price and non-swap events", async () => {
    const minute = 1767348000;
    server = await standIn(() => ({
      json: { data: { attributes: { ohlcv_list: [[minute, 1, 1.1, 0.9, 1, 100]] } } },
    }));
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });

    const leg = (usd: string, price: { kind: "trade"; ref: string } | { kind: "candle"; pool: string; minute: number }) => ({
      mint: BONK,
      symbol: "BONK",
      amount: D(10),
      usd: D(usd),
      price,
    });
    const base = { kind: "swap" as const, wallet: MAIN, time: minute + 20 };

    // A valid trade swap: must be checked.
    const valid = {
      ...base,
      id: "valid",
      sig: "valid",
      pool: "PoolX",
      sold: leg("10.5", { kind: "trade", ref: "valid" }),
      bought: { ...leg("10.5", { kind: "trade", ref: "valid" }), mint: SOL_MINT, symbol: "SOL", amount: D(1) },
    };
    // A swap with no pool: must not be checked.
    const noPool = {
      ...base,
      id: "noPool",
      sig: "noPool",
      pool: null,
      sold: leg("10.5", { kind: "trade", ref: "noPool" }),
      bought: { ...leg("10.5", { kind: "trade", ref: "noPool" }), mint: SOL_MINT, symbol: "SOL", amount: D(1) },
    };
    // A swap whose sold price is not a trade price: must not be checked.
    const notTrade = {
      ...base,
      id: "notTrade",
      sig: "notTrade",
      pool: "PoolX",
      sold: leg("10.5", { kind: "candle", pool: "PoolX", minute }),
      bought: { ...leg("10.5", { kind: "candle", pool: "PoolX", minute }), mint: SOL_MINT, symbol: "SOL", amount: D(1) },
    };
    // A transfer has no sold field: must be passed through untouched.
    const transfer = {
      kind: "transfer" as const,
      id: "move:0",
      wallet: MAIN,
      time: minute + 20,
      sig: "move",
      direction: "out" as const,
      counterparty: "Other1111111111111111111111111111111111111",
      leg: { mint: SOL_MINT, symbol: "SOL", amount: D(1), usd: null, price: { kind: "missing" as const } },
    };

    const events = [noPool, notTrade, transfer, valid];
    const out = await checkTradePrices(cg, "solana", events as never);

    // Only the valid trade swap reaches the pool's minute candle endpoint.
    expect(server.hits).toHaveLength(1);
    expect(server.hits[0]?.path).toContain("/ohlcv/minute");

    const byId = new Map(out.map((e) => [e.id, e]));
    expect(byId.get("valid")).toMatchObject({ priceCheck: { inside: true } });
    expect(byId.get("noPool")).not.toHaveProperty("priceCheck");
    expect(byId.get("notTrade")).not.toHaveProperty("priceCheck");
    expect(byId.get("move:0")).toEqual(transfer);
  });
});
```

### src/pricing.ts:110 LogicalOperator

Test: test/checkTradePrices.test.ts

```diff
--- a/src/pricing.ts
+++ b/src/pricing.ts
@@ -108,7 +108,5 @@
   const candidates = events.filter(
     (e): e is SwapEvent =>
-      e.kind === "swap" &&
-      !!e.pool &&
-      e.sold.price.kind === "trade" &&
+      e.kind === "swap" && !!e.pool || e.sold.price.kind === "trade" &&
       e.sold.usd !== null &&
       e.sold.amount.gt(0),
```

```js
import { type ChainEvent, D, type Decimal, SOL_MINT, type SwapEvent } from "@owo/core";
import { describe, expect, it, vi } from "vitest";
import type { CoinGecko } from "../src/coingecko";
import { checkTradePrices } from "../src/pricing";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const POOL = "PoolX";
const MINUTE = 1767348000;

/** A CoinGecko stand-in whose only used method returns one candle that every trade check would sit inside. */
function candleCg() {
  const poolMinuteCandles = vi.fn(async () => ({
    data: { attributes: { ohlcv_list: [[MINUTE, 1, 1.1, 0.9, 1, 100]] } },
  }));
  return { cg: { poolMinuteCandles } as unknown as CoinGecko, poolMinuteCandles };
}

function swap(id: string, opts: { price: "trade" | "missing"; usd: string | null }): SwapEvent {
  const usd: Decimal | null = opts.usd === null ? null : D(opts.usd);
  const price = opts.price === "trade" ? { kind: "trade" as const, ref: id } : { kind: "missing" as const };
  return {
    kind: "swap",
    id,
    sig: id,
    wallet: MAIN,
    time: MINUTE + 20,
    pool: POOL,
    sold: { mint: BONK, symbol: "BONK", amount: D(10), usd, price },
    bought: { mint: SOL_MINT, symbol: "SOL", amount: D(1), usd, price },
  };
}

const transfer: ChainEvent = {
  kind: "transfer",
  id: "sigT:sol:0",
  wallet: MAIN,
  time: MINUTE + 20,
  sig: "sigT",
  direction: "out",
  counterparty: "BotWa11et22222222222222222222222222222222222",
  leg: { mint: SOL_MINT, symbol: "SOL", amount: D(1), usd: null, price: { kind: "missing" } },
};

describe("checkTradePrices candidate selection", () => {
  it("checks only swaps with a pool and a usable trade price, never calling the candle API for others", async () => {
    const { cg, poolMinuteCandles } = candleCg();
    const events: ChainEvent[] = [
      transfer,
      swap("ok", { price: "trade", usd: "10.5" }),
      swap("not-trade", { price: "missing", usd: "10.5" }),
      swap("no-usd", { price: "trade", usd: null }),
    ];

    const out = await checkTradePrices(cg, "solana", events);

    expect(out).toHaveLength(events.length);
    expect(out.map((e) => e.id)).toEqual(events.map((e) => e.id));
    const checked = out.map((e) => (e.kind === "swap" ? e.priceCheck : undefined));
    expect(checked[1]?.inside).toBe(true);
    expect(checked[2]).toBeUndefined();
    expect(checked[3]).toBeUndefined();
    expect(out[0]).toBe(transfer);
    expect(poolMinuteCandles).toHaveBeenCalledTimes(1);
    expect(poolMinuteCandles.mock.calls[0]?.[1]).toBe(POOL);
  });

  it("returns normally when the input holds only a non-swap event and a swap that is not trade-priced", async () => {
    const { cg, poolMinuteCandles } = candleCg();
    const events: ChainEvent[] = [transfer, swap("not-trade", { price: "missing", usd: "10.5" })];

    const out = await checkTradePrices(cg, "solana", events);

    expect(out).toEqual(events);
    expect(poolMinuteCandles).not.toHaveBeenCalled();
  });
});
```

### src/pricing.ts:110 ConditionalExpression

Test: test/check-trade-prices.test.ts

```diff
--- a/src/pricing.ts
+++ b/src/pricing.ts
@@ -108,6 +108,5 @@
   const candidates = events.filter(
     (e): e is SwapEvent =>
-      e.kind === "swap" &&
-      !!e.pool &&
+      true &&
       e.sold.price.kind === "trade" &&
       e.sold.usd !== null &&
```

```js
import { D, SOL_MINT } from "@owo/core";
import { describe, expect, it, vi } from "vitest";
import type { CoinGecko } from "../src/coingecko";
import { checkTradePrices } from "../src/pricing";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const minute = 1767348000;

const swap = (id: string, pool: string | undefined) => ({
  kind: "swap" as const,
  id,
  sig: id,
  wallet: MAIN,
  time: minute + 20,
  pool,
  sold: {
    mint: BONK,
    symbol: "BONK",
    amount: D(10),
    usd: D("10.5"),
    price: { kind: "trade" as const, ref: id },
  },
  bought: {
    mint: SOL_MINT,
    symbol: "SOL",
    amount: D(1),
    usd: D("10.5"),
    price: { kind: "trade" as const, ref: id },
  },
});

describe("checkTradePrices candidate selection", () => {
  it("skips non-swap events and pool-less swaps, and never queries CoinGecko with an undefined pool", async () => {
    const poolMinuteCandles = vi.fn(async (_network: string, _pool: string, _opts: unknown) => ({
      data: { attributes: { ohlcv_list: [[minute, 1, 1.1, 0.9, 1, 100]] } },
    }));
    const cg = { poolMinuteCandles } as unknown as CoinGecko;

    const transfer = {
      kind: "transfer" as const,
      id: "t1",
      sig: "t1",
      wallet: MAIN,
      time: minute + 5,
      direction: "out" as const,
      counterparty: "x",
      leg: { mint: SOL_MINT, symbol: "SOL", amount: D(1), usd: null, price: { kind: "missing" as const } },
    };
    const events = [transfer, swap("poolless", undefined), swap("normal", "PoolX")] as never[];

    const out = await checkTradePrices(cg, "solana", events);

    expect(out).toHaveLength(3);
    const byId = new Map(out.map((e) => [(e as { id: string }).id, e as { priceCheck?: unknown }]));
    expect(byId.get("normal")?.priceCheck).toMatchObject({ minute, inside: true });
    expect(byId.get("poolless")?.priceCheck).toBeUndefined();
    expect(byId.get("t1")?.priceCheck).toBeUndefined();

    expect(poolMinuteCandles).toHaveBeenCalledTimes(1);
    for (const call of poolMinuteCandles.mock.calls) {
      expect(call[1]).not.toBeUndefined();
    }
    expect(poolMinuteCandles.mock.calls[0]?.[1]).toBe("PoolX");
  });
});
```

### src/pricing.ts:110 LogicalOperator

Test: test/pricing-check-selection.test.ts

```diff
--- a/src/pricing.ts
+++ b/src/pricing.ts
@@ -108,6 +108,5 @@
   const candidates = events.filter(
     (e): e is SwapEvent =>
-      e.kind === "swap" &&
-      !!e.pool &&
+      e.kind === "swap" || !!e.pool &&
       e.sold.price.kind === "trade" &&
       e.sold.usd !== null &&
```

```js
import { D, SOL_MINT } from "@owo/core";
import { describe, expect, it } from "vitest";
import type { CoinGecko } from "../src/coingecko";
import { checkTradePrices } from "../src/pricing";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const minute = 1767348000;

function swap(id: string, pool: string | undefined, usd: string) {
  return {
    kind: "swap" as const,
    id,
    sig: id,
    wallet: MAIN,
    time: minute + 20,
    pool,
    sold: {
      mint: BONK,
      symbol: "BONK",
      amount: D(10),
      usd: D(usd),
      price: { kind: "trade" as const, ref: id },
    },
    bought: {
      mint: SOL_MINT,
      symbol: "SOL",
      amount: D(1),
      usd: D(usd),
      price: { kind: "trade" as const, ref: id },
    },
  };
}

describe("checkTradePrices selection", () => {
  it("skips a swap with no pool and checks the next checkable swap with max=1", async () => {
    const calls: Array<{ pool: string | undefined }> = [];
    const cg = {
      poolMinuteCandles: async (_network: string, pool: string | undefined) => {
        calls.push({ pool });
        return { data: { attributes: { ohlcv_list: [[minute, 1, 1.1, 0.9, 1, 100]] } } };
      },
    } as unknown as CoinGecko;

    const noPool = swap("nopool", undefined, "10");
    const checkable = swap("checkable", "PoolX", "10.5");
    const out = await checkTradePrices(cg, "solana", [noPool, checkable], 1);

    // Every candle request names a real pool; the poolless swap is never sent to CoinGecko.
    expect(calls.length).toBeGreaterThan(0);
    expect(calls.every((c) => c.pool === "PoolX")).toBe(true);

    const byId = new Map(out.map((e) => [e.id, e]));
    const checked = byId.get("checkable");
    if (checked?.kind !== "swap") throw new Error("expected a swap");
    expect(checked.priceCheck?.inside).toBe(true);
    expect(checked.priceCheck?.minute).toBe(minute);

    const skipped = byId.get("nopool");
    if (skipped?.kind !== "swap") throw new Error("expected a swap");
    expect(skipped.priceCheck).toBeUndefined();
  });
});
```

### src/pricing.ts:110 ConditionalExpression

Test: test/trade-price-candidates.test.ts

```diff
--- a/src/pricing.ts
+++ b/src/pricing.ts
@@ -108,5 +108,5 @@
   const candidates = events.filter(
     (e): e is SwapEvent =>
-      e.kind === "swap" &&
+      true &&
       !!e.pool &&
       e.sold.price.kind === "trade" &&
```

```js
import { type ChainEvent, D, SOL_MINT } from "@owo/core";
import { describe, expect, it, vi } from "vitest";
import type { CoinGecko } from "../src/coingecko";
import { checkTradePrices } from "../src/pricing";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const SWAP_POOL = "PoolSwap11111111111111111111111111111111111";
const MOVE_POOL = "PoolMove11111111111111111111111111111111111";
const minute = 1767348000;

/** A non-swap event that carries every field a priced swap would. */
function moveWithPool(): ChainEvent {
  return {
    kind: "transfer",
    id: "move",
    sig: "move",
    wallet: MAIN,
    time: minute + 20,
    direction: "out",
    counterparty: "Elsewhere",
    pool: MOVE_POOL,
    leg: {
      mint: BONK,
      symbol: "BONK",
      amount: D(10),
      usd: D(10.5),
      price: { kind: "trade", ref: "move" },
    },
    sold: {
      mint: BONK,
      symbol: "BONK",
      amount: D(10),
      usd: D(10.5),
      price: { kind: "trade", ref: "move" },
    },
  } as unknown as ChainEvent;
}

function swap(): ChainEvent {
  return {
    kind: "swap",
    id: "swap",
    sig: "swap",
    wallet: MAIN,
    time: minute + 20,
    pool: SWAP_POOL,
    sold: {
      mint: BONK,
      symbol: "BONK",
      amount: D(10),
      usd: D(10.5),
      price: { kind: "trade", ref: "swap" },
    },
    bought: {
      mint: SOL_MINT,
      symbol: "SOL",
      amount: D(1),
      usd: D(10.5),
      price: { kind: "trade", ref: "swap" },
    },
  } as unknown as ChainEvent;
}

function stubCoinGecko() {
  const poolMinuteCandles = vi.fn(async (_network: string, _pool: string, _opts: { token: string }) => ({
    data: { attributes: { ohlcv_list: [[minute, 1, 1.1, 0.9, 1, 100]] } },
  }));
  return { cg: { poolMinuteCandles } as unknown as CoinGecko, poolMinuteCandles };
}

describe("trade price checks pick only swaps", () => {
  it("checks the swap's pool and mint and never a non-swap event with a pool", async () => {
    const { cg, poolMinuteCandles } = stubCoinGecko();
    // The non-swap event comes first, so a filter that lets it through would pick it.
    const out = await checkTradePrices(cg, "solana", [moveWithPool(), swap()]);

    expect(poolMinuteCandles).toHaveBeenCalledTimes(1);
    const [network, pool, opts] = poolMinuteCandles.mock.calls[0] ?? [];
    expect(network).toBe("solana");
    expect(pool).toBe(SWAP_POOL);
    expect(opts?.token).toBe(BONK);

    const [moved, swapped] = out;
    expect(moved?.kind).toBe("transfer");
    expect(moved).not.toHaveProperty("priceCheck");
    expect(swapped?.kind === "swap" && swapped.priceCheck?.inside).toBe(true);
  });

  it("with max=1 the single pick is the swap, not the earlier non-swap event", async () => {
    const { cg, poolMinuteCandles } = stubCoinGecko();
    const out = await checkTradePrices(cg, "solana", [moveWithPool(), swap()], 1);

    expect(poolMinuteCandles).toHaveBeenCalledTimes(1);
    expect(poolMinuteCandles.mock.calls[0]?.[1]).toBe(SWAP_POOL);
    expect(out[0]).not.toHaveProperty("priceCheck");
    expect(out[1]?.kind === "swap" && out[1].priceCheck?.inside).toBe(true);
  });
});
```

### src/pricing.ts:112 ConditionalExpression

Test: test/trade-price-check.test.ts

```diff
--- a/src/pricing.ts
+++ b/src/pricing.ts
@@ -110,5 +110,5 @@
       e.kind === "swap" &&
       !!e.pool &&
-      e.sold.price.kind === "trade" &&
+      true &&
       e.sold.usd !== null &&
       e.sold.amount.gt(0),
```

```js
import { D, SOL_MINT } from "@owo/core";
import { describe, expect, it, vi } from "vitest";
import type { CoinGecko } from "../src/coingecko";
import { checkTradePrices } from "../src/pricing";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const minute = 1767348000;

function swap(id: string, soldKind: "trade" | "missing") {
  return {
    kind: "swap" as const,
    id,
    sig: id,
    wallet: MAIN,
    time: minute + 20,
    pool: "PoolX",
    sold: {
      mint: BONK,
      symbol: "BONK",
      amount: D(10),
      usd: D(10),
      price: soldKind === "trade" ? { kind: "trade" as const, ref: id } : { kind: "missing" as const },
    },
    bought: {
      mint: SOL_MINT,
      symbol: "SOL",
      amount: D(1),
      usd: D(10),
      price: { kind: "trade" as const, ref: id },
    },
  };
}

describe("checkTradePrices only checks swaps priced from their trade", () => {
  it("skips a swap whose sold leg is not trade-priced and still checks the trade swap", async () => {
    const candles: [number, number, number, number, number, number][] = [[minute, 1, 1.1, 0.9, 1, 100]];
    const poolMinuteCandles = vi.fn(async (..._args: unknown[]) => ({
      data: { attributes: { ohlcv_list: candles } },
    }));
    const cg = { poolMinuteCandles } as unknown as CoinGecko;
    const tradeSwap = swap("trade", "trade");
    const otherSwap = swap("other", "missing");

    const out = await checkTradePrices(cg, "solana", [otherSwap, tradeSwap]);

    const byId = new Map(out.map((e) => [e.id, e]));
    const checked = byId.get("trade");
    const unchecked = byId.get("other");
    expect(checked?.kind === "swap" && checked.priceCheck?.inside).toBe(true);
    expect(unchecked?.kind === "swap" && unchecked.priceCheck).toBeFalsy();
    // Only the trade-priced swap reaches the candle API; the other is never fetched.
    expect(poolMinuteCandles).toHaveBeenCalledTimes(1);
    expect(poolMinuteCandles.mock.calls[0]?.[2]).toMatchObject({ token: BONK });
  });
});
```

### src/pricing.ts:113 ConditionalExpression

Test: test/trade-price-checks.test.ts

```diff
--- a/src/pricing.ts
+++ b/src/pricing.ts
@@ -111,5 +111,5 @@
       !!e.pool &&
       e.sold.price.kind === "trade" &&
-      e.sold.usd !== null &&
+      true &&
       e.sold.amount.gt(0),
   );
```

```js
import { D, SOL_MINT } from "@owo/core";
import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { checkTradePrices } from "../src/pricing";
import { type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const UNPRICED = "Unpriced1111111111111111111111111111111111";
const noWait = { retries: 3, baseDelayMs: 1, sleep: async () => {} };
const minute = 1767348000;

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

function swap(id: string, soldMint: string, usd: string | null) {
  return {
    kind: "swap" as const,
    id,
    sig: id,
    wallet: MAIN,
    time: minute + 20,
    pool: `Pool-${id}`,
    sold: {
      mint: soldMint,
      symbol: "TKN",
      amount: D(10),
      usd: usd === null ? null : D(usd),
      price: { kind: "trade" as const, ref: id },
    },
    bought: {
      mint: SOL_MINT,
      symbol: "SOL",
      amount: D(1),
      usd: D(10),
      price: { kind: "trade" as const, ref: id },
    },
  };
}

describe("trade price checks select only priced swaps", () => {
  it("checks every priced trade swap and never calls the candle API for a swap with no usd", async () => {
    server = await standIn(() => ({
      json: { data: { attributes: { ohlcv_list: [[minute, 1, 1.1, 0.9, 1, 100]] } } },
    }));
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    const events = [
      swap("first", BONK, "10.5"),
      swap("unpriced", UNPRICED, null),
      swap("third", BONK, "10.2"),
    ];

    const out = await checkTradePrices(cg, "solana", events, 2);

    const checked = out.map((e) => (e.kind === "swap" ? e.priceCheck !== undefined : undefined));
    expect(checked).toEqual([true, false, true]);
    expect(server.hits).toHaveLength(2);
    expect(server.hits.some((h) => h.query.get("token") === UNPRICED)).toBe(false);
  });
});
```

### src/pricing.ts:117 MethodExpression

Test: test/pricing-cap.test.ts

```diff
--- a/src/pricing.ts
+++ b/src/pricing.ts
@@ -115,5 +115,5 @@
   );
   const step = Math.max(1, Math.floor(candidates.length / max));
-  const picked = new Set(candidates.filter((_, i) => i % step === 0).slice(0, max));
+  const picked = new Set(candidates.filter((_, i) => i % step === 0));
   const checks = new Map<SwapEvent, PriceCheck>();
   for (const s of picked) {
```

```js
import { D, SOL_MINT } from "@owo/core";
import { describe, expect, it, vi } from "vitest";
import type { CoinGecko } from "../src/coingecko";
import { checkTradePrices } from "../src/pricing";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const minute = 1767348000;

/** A fake CoinGecko whose minute candle always brackets the trade price of 1. */
function fakeCg() {
  const poolMinuteCandles = vi.fn(async () => ({
    data: { attributes: { ohlcv_list: [[minute, 1, 1.1, 0.9, 1, 100]] } },
  }));
  return { cg: { poolMinuteCandles } as unknown as CoinGecko, poolMinuteCandles };
}

function swap(id: string) {
  return {
    kind: "swap" as const,
    id,
    sig: id,
    wallet: MAIN,
    time: minute + 20,
    pool: "PoolX",
    sold: {
      mint: BONK,
      symbol: "BONK",
      amount: D(10),
      usd: D(10),
      price: { kind: "trade" as const, ref: id },
    },
    bought: {
      mint: SOL_MINT,
      symbol: "SOL",
      amount: D(1),
      usd: D(10),
      price: { kind: "trade" as const, ref: id },
    },
  };
}

describe("checkTradePrices caps the number of checks at max", () => {
  it("checks at most 12 swaps by default when there are 13 eligible swaps", async () => {
    const { cg, poolMinuteCandles } = fakeCg();
    const events = Array.from({ length: 13 }, (_, i) => swap(`s${i}`));
    const out = await checkTradePrices(cg, "solana", events);
    expect(poolMinuteCandles).toHaveBeenCalledTimes(12);
    const checked = out.filter((e) => e.kind === "swap" && e.priceCheck !== undefined);
    expect(checked.length).toBeLessThanOrEqual(12);
    expect(checked).toHaveLength(12);
  });

  it("checks exactly max swaps when a small max is passed with more candidates", async () => {
    const { cg, poolMinuteCandles } = fakeCg();
    const events = Array.from({ length: 4 }, (_, i) => swap(`t${i}`));
    const out = await checkTradePrices(cg, "solana", events, 3);
    expect(poolMinuteCandles).toHaveBeenCalledTimes(3);
    const checked = out.filter((e) => e.kind === "swap" && e.priceCheck !== undefined);
    expect(checked.length).toBeLessThanOrEqual(3);
    expect(checked).toHaveLength(3);
  });
});
```

### src/pricing.ts:117 MethodExpression

Test: test/pricing-sampling.test.ts

```diff
--- a/src/pricing.ts
+++ b/src/pricing.ts
@@ -115,5 +115,5 @@
   );
   const step = Math.max(1, Math.floor(candidates.length / max));
-  const picked = new Set(candidates.filter((_, i) => i % step === 0).slice(0, max));
+  const picked = new Set(candidates.slice(0, max));
   const checks = new Map<SwapEvent, PriceCheck>();
   for (const s of picked) {
```

```js
import { type ChainEvent, D, SOL_MINT, type SwapEvent } from "@owo/core";
import { describe, expect, it } from "vitest";
import type { CoinGecko } from "../src/coingecko";
import { checkTradePrices } from "../src/pricing";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const BASE = 1767348000; // a whole minute

function swap(i: number): SwapEvent {
  const minute = BASE + i * 120;
  return {
    kind: "swap",
    id: `s${i}`,
    sig: `s${i}`,
    wallet: MAIN,
    time: minute + 20,
    pool: "PoolX",
    sold: {
      mint: BONK,
      symbol: "BONK",
      amount: D(10),
      usd: D(10),
      price: { kind: "trade", ref: `s${i}` },
    },
    bought: {
      mint: SOL_MINT,
      symbol: "SOL",
      amount: D(1),
      usd: D(10),
      price: { kind: "trade", ref: `s${i}` },
    },
  };
}

describe("checkTradePrices sampling", () => {
  it("spreads the max checks evenly over 30 eligible swaps, not the first max", async () => {
    const calls: { beforeTimestamp: number }[] = [];
    const cg = {
      poolMinuteCandles: async (_network: string, _pool: string, opts: { beforeTimestamp: number }) => {
        calls.push({ beforeTimestamp: opts.beforeTimestamp });
        // A matching candle for the minute the check asks for (beforeTimestamp = minute + 60).
        const minute = opts.beforeTimestamp - 60;
        return { data: { attributes: { ohlcv_list: [[minute, 1, 1.1, 0.9, 1, 100]] } } };
      },
    } as unknown as CoinGecko;

    const events: ChainEvent[] = Array.from({ length: 30 }, (_, i) => swap(i));
    const out = await checkTradePrices(cg, "solana", events, 12);

    expect(out).toHaveLength(30);
    // step = floor(30 / 12) = 2, so the checked swaps are the even indices 0..22.
    const checked = out.flatMap((e, i) => (e.kind === "swap" && e.priceCheck ? [i] : []));
    expect(checked).toEqual(Array.from({ length: 12 }, (_, k) => k * 2));
    for (const i of [1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21, 23, 24, 25, 26, 27, 28, 29]) {
      const e = out[i];
      expect(e?.kind === "swap" && e.priceCheck).toBeFalsy();
    }
    expect(calls).toHaveLength(12);
    expect(new Set(calls.map((c) => c.beforeTimestamp)).size).toBe(12);
  });
});
```

### src/pricing.ts:117 ConditionalExpression

Test: test/trade-price-sampling.test.ts

```diff
--- a/src/pricing.ts
+++ b/src/pricing.ts
@@ -115,5 +115,5 @@
   );
   const step = Math.max(1, Math.floor(candidates.length / max));
-  const picked = new Set(candidates.filter((_, i) => i % step === 0).slice(0, max));
+  const picked = new Set(candidates.filter((_, i) => true).slice(0, max));
   const checks = new Map<SwapEvent, PriceCheck>();
   for (const s of picked) {
```

```js
import { D, SOL_MINT, type SwapEvent } from "@owo/core";
import { describe, expect, it } from "vitest";
import type { CoinGecko } from "../src/coingecko";
import { checkTradePrices } from "../src/pricing";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";

/** A qualifying swap: trade-priced, with a pool, at $1 per BONK, in its own minute. */
function swap(i: number): SwapEvent {
  const minute = 1767348000 + i * 3600;
  return {
    kind: "swap",
    id: `s${i}`,
    sig: `s${i}`,
    wallet: MAIN,
    time: minute + 20,
    pool: `Pool${i}`,
    sold: {
      mint: BONK,
      symbol: "BONK",
      amount: D(10),
      usd: D(10),
      price: { kind: "trade" as const, ref: `s${i}` },
    },
    bought: {
      mint: SOL_MINT,
      symbol: "SOL",
      amount: D(1),
      usd: D(10),
      price: { kind: "trade" as const, ref: `s${i}` },
    },
  };
}

/** A stand-in CoinGecko whose every minute candle brackets the $1 trade price. */
function fakeCg(pools: string[]): CoinGecko {
  return {
    poolMinuteCandles: async (_network: string, pool: string, opts: { beforeTimestamp: number }) => {
      pools.push(pool);
      const minute = opts.beforeTimestamp - 60;
      return { data: { attributes: { ohlcv_list: [[minute, 1, 1.1, 0.9, 1, 100]] } } };
    },
  } as unknown as CoinGecko;
}

describe("checkTradePrices sampling", () => {
  it("spreads the max checks evenly over the candidates, not the first ones", async () => {
    const pools: string[] = [];
    const events = [0, 1, 2, 3].map(swap);
    const out = await checkTradePrices(fakeCg(pools), "solana", events, 2);

    const checked = out.map((e) => e.kind === "swap" && e.priceCheck !== undefined);
    // step = floor(4 / 2) = 2, so candidates at indices 0 and 2 are checked.
    expect(checked).toEqual([true, false, true, false]);
    // Exactly `max` events carry a priceCheck.
    expect(checked.filter(Boolean)).toHaveLength(2);
    expect(pools).toEqual(["Pool0", "Pool2"]);
  });
});
```

### src/pricing.ts:122 ObjectLiteral

Test: test/pricing-check.test.ts

```diff
--- a/src/pricing.ts
+++ b/src/pricing.ts
@@ -120,10 +120,5 @@
     const minute = s.time - (s.time % 60);
     try {
-      const res = await cg.poolMinuteCandles(network, s.pool as string, {
-        beforeTimestamp: minute + 60,
-        limit: 2,
-        token: s.sold.mint,
-        includeEmpty: false,
-      });
+      const res = await cg.poolMinuteCandles(network, s.pool as string, {});
       const c = res.data.attributes.ohlcv_list.find((x) => x[0] === minute);
       if (!c) continue;
```

```js
import { D, SOL_MINT } from "@owo/core";
import { describe, expect, it, vi } from "vitest";
import type { CoinGecko } from "../src/coingecko";
import { checkTradePrices } from "../src/pricing";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";

describe("trade price check against the pool's minute candle", () => {
  it("asks the pool's minute candle for the minute after the trade, with the sold token", async () => {
    const minute = 1767348000;
    const poolMinuteCandles = vi.fn(async () => ({
      data: { attributes: { ohlcv_list: [[minute, 1, 1.1, 0.9, 1, 100]] as [number, number, number, number, number, number][] } },
    }));
    const cg = { poolMinuteCandles } as unknown as CoinGecko;
    const swap = {
      kind: "swap" as const,
      id: "in",
      sig: "in",
      wallet: MAIN,
      time: minute + 20,
      pool: "PoolX",
      sold: {
        mint: BONK,
        symbol: "BONK",
        amount: D(10),
        usd: D("10.5"),
        price: { kind: "trade" as const, ref: "in" },
      },
      bought: {
        mint: SOL_MINT,
        symbol: "SOL",
        amount: D(1),
        usd: D("10.5"),
        price: { kind: "trade" as const, ref: "in" },
      },
    };

    const out = await checkTradePrices(cg, "solana", [swap]);

    expect(poolMinuteCandles).toHaveBeenCalledTimes(1);
    expect(poolMinuteCandles).toHaveBeenCalledWith("solana", "PoolX", {
      beforeTimestamp: minute + 60,
      limit: 2,
      token: BONK,
      includeEmpty: false,
    });
    const checked = out[0];
    expect(checked?.kind === "swap" ? checked.priceCheck?.inside : undefined).toBe(true);
  });
});
```

### src/pricing.ts:126 BooleanLiteral

Test: test/trade-check-options.test.ts

```diff
--- a/src/pricing.ts
+++ b/src/pricing.ts
@@ -124,5 +124,5 @@
         limit: 2,
         token: s.sold.mint,
-        includeEmpty: false,
+        includeEmpty: true,
       });
       const c = res.data.attributes.ohlcv_list.find((x) => x[0] === minute);
```

```js
import { D, SOL_MINT } from "@owo/core";
import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { checkTradePrices } from "../src/pricing";
import { type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const noWait = { retries: 3, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("trade price check candle request", () => {
  const minute = 1767348000;
  const swap = {
    kind: "swap" as const,
    id: "in",
    sig: "in",
    wallet: MAIN,
    time: minute + 20,
    pool: "PoolX",
    sold: {
      mint: BONK,
      symbol: "BONK",
      amount: D(10),
      usd: D("10.5"),
      price: { kind: "trade" as const, ref: "in" },
    },
    bought: {
      mint: SOL_MINT,
      symbol: "SOL",
      amount: D(1),
      usd: D("10.5"),
      price: { kind: "trade" as const, ref: "in" },
    },
  };

  it("asks for non-empty candles only, scoped to the sold token and the trade's minute", async () => {
    server = await standIn(() => ({ json: { data: { attributes: { ohlcv_list: [] } } } }));
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    await checkTradePrices(cg, "solana", [swap]);
    expect(server.hits).toHaveLength(1);
    const q = server.hits[0]?.query;
    expect(server.hits[0]?.path).toBe("/onchain/networks/solana/pools/PoolX/ohlcv/minute");
    expect(q?.get("include_empty_intervals")).toBe("false");
    expect(q?.get("before_timestamp")).toBe(String(minute + 60));
    expect(q?.get("limit")).toBe("2");
    expect(q?.get("token")).toBe(BONK);
  });

  it("attaches no price check when the only candle for the minute is an empty zero-volume one", async () => {
    // Behaves like the API: empty intervals are only returned when asked for.
    server = await standIn((url) => {
      const empty = url.searchParams.get("include_empty_intervals") === "true";
      const list = empty ? [[minute, 1, 1.1, 0.9, 1, 0]] : [];
      return { json: { data: { attributes: { ohlcv_list: list } } } };
    });
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    const [out] = await checkTradePrices(cg, "solana", [swap]);
    expect(out?.kind === "swap" ? out.priceCheck : "missing").toBeUndefined();
  });
});
```

### src/pricing.ts:123 ArithmeticOperator

Test: test/trade-price-check.test.ts

```diff
--- a/src/pricing.ts
+++ b/src/pricing.ts
@@ -121,5 +121,5 @@
     try {
       const res = await cg.poolMinuteCandles(network, s.pool as string, {
-        beforeTimestamp: minute + 60,
+        beforeTimestamp: minute - 60,
         limit: 2,
         token: s.sold.mint,
```

```js
import { D, SOL_MINT } from "@owo/core";
import { describe, expect, it } from "vitest";
import type { Candle, CoinGecko } from "../src/coingecko";
import { checkTradePrices } from "../src/pricing";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const POOL = "PoolX";

describe("checkTradePrices candle window", () => {
  it("asks for candles before the end of the trade's minute and matches the trade's own candle", async () => {
    const minute = 1767348000;
    const calls: Array<{ pool: string; opts: Record<string, unknown> }> = [];
    // Honours beforeTimestamp: only candles strictly older than it are returned.
    const cg = {
      poolMinuteCandles: async (_network: string, pool: string, opts: Record<string, unknown>) => {
        calls.push({ pool, opts });
        const before = opts.beforeTimestamp as number;
        const all: Candle[] = [[minute, 1, 1.1, 0.9, 1, 100]];
        return { data: { attributes: { ohlcv_list: all.filter((c) => c[0] < before) } } };
      },
    } as unknown as CoinGecko;

    const time = minute + 20;
    const swap = {
      kind: "swap" as const,
      id: "in",
      sig: "in",
      wallet: MAIN,
      time,
      pool: POOL,
      sold: {
        mint: BONK,
        symbol: "BONK",
        amount: D(10),
        usd: D("10.5"),
        price: { kind: "trade" as const, ref: "in" },
      },
      bought: {
        mint: SOL_MINT,
        symbol: "SOL",
        amount: D(1),
        usd: D("10.5"),
        price: { kind: "trade" as const, ref: "in" },
      },
    };

    const out = await checkTradePrices(cg, "solana", [swap]);

    expect(calls).toHaveLength(1);
    expect(calls[0]?.pool).toBe(POOL);
    expect(calls[0]?.opts).toEqual({
      beforeTimestamp: minute + 60,
      limit: 2,
      token: BONK,
      includeEmpty: false,
    });
    const check = out[0]?.kind === "swap" ? out[0].priceCheck : undefined;
    expect(check?.minute).toBe(minute);
    expect(check?.inside).toBe(true);
  });
});
```

### src/pricing.ts:128 ConditionalExpression

Test: test/pricing-check.test.ts

```diff
--- a/src/pricing.ts
+++ b/src/pricing.ts
@@ -126,5 +126,5 @@
         includeEmpty: false,
       });
-      const c = res.data.attributes.ohlcv_list.find((x) => x[0] === minute);
+      const c = res.data.attributes.ohlcv_list.find((x) => true);
       if (!c) continue;
       const price = (s.sold.usd as Decimal).div(s.sold.amount);
```

```js
import { D, SOL_MINT } from "@owo/core";
import { describe, expect, it } from "vitest";
import type { Candle, CoinGecko } from "../src/coingecko";
import { checkTradePrices } from "../src/pricing";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const MINUTE = 1767348000;

function swapAt(time: number, usd: string) {
  return {
    kind: "swap" as const,
    id: "s1",
    sig: "s1",
    wallet: MAIN,
    time,
    pool: "PoolX",
    sold: {
      mint: BONK,
      symbol: "BONK",
      amount: D(10),
      usd: D(usd),
      price: { kind: "trade" as const, ref: "s1" },
    },
    bought: {
      mint: SOL_MINT,
      symbol: "SOL",
      amount: D(1),
      usd: D(usd),
      price: { kind: "trade" as const, ref: "s1" },
    },
  };
}

function cgReturning(candles: Candle[]): CoinGecko {
  return {
    poolMinuteCandles: async () => ({ data: { attributes: { ohlcv_list: candles } } }),
  } as unknown as CoinGecko;
}

describe("trade price check uses the candle of the trade's own minute", () => {
  it("takes minute, low, high and inside from the target minute, not another candle returned first", async () => {
    const candles: Candle[] = [
      [MINUTE - 60, 2, 2.5, 1.5, 2, 50],
      [MINUTE, 1, 1.1, 0.9, 1, 100],
    ];
    // 10.5 / 10 = 1.05 per unit: inside the target minute's 0.9-1.1 range, outside 1.5-2.5.
    const out = await checkTradePrices(cgReturning(candles), "solana", [swapAt(MINUTE + 20, "10.5")]);
    const e = out[0];
    expect(e?.kind === "swap" ? e.priceCheck : undefined).toEqual({
      minute: MINUTE,
      price: "1.05",
      low: "0.9",
      high: "1.1",
      inside: true,
    });
  });

  it("sets no priceCheck when only a different minute is returned", async () => {
    const candles: Candle[] = [[MINUTE - 60, 1, 1.1, 0.9, 1, 100]];
    const out = await checkTradePrices(cgReturning(candles), "solana", [swapAt(MINUTE + 20, "10.5")]);
    const e = out[0];
    expect(e?.kind === "swap" ? e.priceCheck : "unexpected").toBeUndefined();
  });
});
```

### src/pricing.ts:145 ConditionalExpression

Test: test/pricing-checks.test.ts

```diff
--- a/src/pricing.ts
+++ b/src/pricing.ts
@@ -143,4 +143,4 @@
     }
   }
-  return events.map((e) => (e.kind === "swap" && checks.has(e) ? { ...e, priceCheck: checks.get(e) } : e));
+  return events.map((e) => (true ? { ...e, priceCheck: checks.get(e) } : e));
 }
```

```js
import { type ChainEvent, D, SOL_MINT } from "@owo/core";
import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { checkTradePrices } from "../src/pricing";
import { type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const OTHER = "Oth3rTokenAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
const noWait = { retries: 3, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("checkTradePrices leaves unchecked events alone", () => {
  it("returns non-swaps and unchecked swaps as the same objects, with no priceCheck key", async () => {
    const minute = 1767348000;
    // Only BONK has a minute candle; OTHER's candle list is empty, so its check is skipped.
    server = await standIn((url) => ({
      json:
        url.searchParams.get("token") === BONK
          ? { data: { attributes: { ohlcv_list: [[minute, 1, 1.1, 0.9, 1, 100]] } } }
          : { data: { attributes: { ohlcv_list: [] } } },
    }));
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    const swap = (id: string, mint: string, usd: string) => ({
      kind: "swap" as const,
      id,
      sig: id,
      wallet: MAIN,
      time: minute + 20,
      pool: "PoolX",
      sold: {
        mint,
        symbol: "TOK",
        amount: D(10),
        usd: D(usd),
        price: { kind: "trade" as const, ref: id },
      },
      bought: {
        mint: SOL_MINT,
        symbol: "SOL",
        amount: D(1),
        usd: D(usd),
        price: { kind: "trade" as const, ref: id },
      },
    });
    const transfer: ChainEvent = {
      kind: "transfer",
      id: "sigT:sol:0",
      wallet: MAIN,
      time: minute + 5,
      sig: "sigT",
      direction: "out",
      counterparty: "Someone1111111111111111111111111111111111",
      leg: {
        mint: SOL_MINT,
        symbol: "SOL",
        amount: D(1),
        usd: null,
        price: { kind: "missing" },
      },
    };
    const checked = swap("in", BONK, "10.5");
    const skipped = swap("skip", OTHER, "10.5");
    const input: ChainEvent[] = [transfer, checked, skipped];

    const out = await checkTradePrices(cg, "solana", input);

    expect(out).toHaveLength(3);
    expect(out[0]).toBe(transfer);
    expect(out[2]).toBe(skipped);
    expect("priceCheck" in (out[0] as object)).toBe(false);
    expect("priceCheck" in (out[2] as object)).toBe(false);

    const first = out[1];
    if (first?.kind !== "swap") throw new Error("expected a swap");
    expect(first.priceCheck?.inside).toBe(true);
  });
});
```

### src/pricing.ts:145 LogicalOperator

Test: test/price-check.test.ts

```diff
--- a/src/pricing.ts
+++ b/src/pricing.ts
@@ -143,4 +143,4 @@
     }
   }
-  return events.map((e) => (e.kind === "swap" && checks.has(e) ? { ...e, priceCheck: checks.get(e) } : e));
+  return events.map((e) => (e.kind === "swap" || checks.has(e) ? { ...e, priceCheck: checks.get(e) } : e));
 }
```

```js
import { D, SOL_MINT } from "@owo/core";
import { afterEach, describe, expect, it } from "vitest";
import { CoinGecko } from "../src/coingecko";
import { checkTradePrices } from "../src/pricing";
import { type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const minute = 1767348000;
const noWait = { retries: 3, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

const swap = (id: string, pool: string) => ({
  kind: "swap" as const,
  id,
  sig: id,
  wallet: MAIN,
  time: minute + 20,
  pool,
  sold: {
    mint: BONK,
    symbol: "BONK",
    amount: D(10),
    usd: D("10.5"),
    price: { kind: "trade" as const, ref: id },
  },
  bought: {
    mint: SOL_MINT,
    symbol: "SOL",
    amount: D(1),
    usd: D("10.5"),
    price: { kind: "trade" as const, ref: id },
  },
});

const transfer = {
  kind: "transfer" as const,
  id: "moveSig:sol:0",
  wallet: MAIN,
  time: minute + 20,
  sig: "moveSig",
  direction: "out" as const,
  counterparty: "Elsewhere111111111111111111111111111111111",
  leg: {
    mint: SOL_MINT,
    symbol: "SOL",
    amount: D(1),
    usd: null,
    price: { kind: "missing" as const },
  },
};

describe("checkTradePrices leaves unchecked events untouched", () => {
  it("returns the same object for a swap whose minute candle is missing", async () => {
    server = await standIn((url) => ({
      json: url.pathname.includes("/pools/PoolChecked/")
        ? { data: { attributes: { ohlcv_list: [[minute, 1, 1.1, 0.9, 1, 100]] } } }
        : { data: { attributes: { ohlcv_list: [] } } },
    }));
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    const checked = swap("checked", "PoolChecked");
    const unchecked = swap("unchecked", "PoolEmpty");
    const out = await checkTradePrices(cg, "solana", [checked, unchecked, transfer]);

    const [a, b, t] = out;
    if (a?.kind !== "swap" || b?.kind !== "swap") throw new Error("expected swaps");
    expect(a.priceCheck?.inside).toBe(true);
    expect(b).toBe(unchecked);
    expect("priceCheck" in b).toBe(false);
    expect(t).toBe(transfer);
    expect(server.hits).toHaveLength(2);
  });

  it("returns the same object for a swap whose candle request throws", async () => {
    server = await standIn((url) => ({
      status: url.pathname.includes("/pools/PoolBroken/") ? 500 : 200,
      json: url.pathname.includes("/pools/PoolBroken/")
        ? { error: "boom" }
        : { data: { attributes: { ohlcv_list: [[minute, 1, 1.1, 0.9, 1, 100]] } } },
    }));
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    const checked = swap("checked", "PoolChecked");
    const broken = swap("broken", "PoolBroken");
    const out = await checkTradePrices(cg, "solana", [checked, broken]);

    const [a, b] = out;
    if (a?.kind !== "swap" || b?.kind !== "swap") throw new Error("expected swaps");
    expect(a.priceCheck?.inside).toBe(true);
    expect(b).toBe(broken);
    expect("priceCheck" in b).toBe(false);
  });
});
```

### src/rpc.ts:39 LogicalOperator

Test: test/rpc-retry.test.ts

```diff
--- a/src/rpc.ts
+++ b/src/rpc.ts
@@ -37,5 +37,5 @@
   ) {
     this.fetchFn = opts.fetch ?? ((u, i) => fetch(u, i));
-    this.retry = opts.retry ?? defaultRetry;
+    this.retry = opts.retry && defaultRetry;
   }
 
```

```js
import { describe, expect, it } from "vitest";
import { HttpError } from "../src/http";
import { SolanaRpc } from "../src/rpc";

const URL_ = "http://rpc.test";

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("SolanaRpc retry policy", () => {
  it("retries a transient 500 with the default policy when no retry option is given", async () => {
    let calls = 0;
    const fetchFn = async () => {
      calls++;
      return calls === 1
        ? jsonResponse(500, { error: "try later" })
        : jsonResponse(200, { jsonrpc: "2.0", id: 1, result: 42 });
    };
    const rpc = new SolanaRpc(URL_, { fetch: fetchFn });
    await expect(rpc.call<number>("getSlot", [])).resolves.toBe(42);
    expect(calls).toBe(2);
  }, 10_000);

  it("honours a custom retry policy: exactly retries + 1 attempts, then fails", async () => {
    let calls = 0;
    const fetchFn = async () => {
      calls++;
      return jsonResponse(429, { error: "slow down" });
    };
    const rpc = new SolanaRpc(URL_, {
      fetch: fetchFn,
      retry: { retries: 2, baseDelayMs: 1, sleep: async () => {} },
    });
    await expect(rpc.call("getSlot", [])).rejects.toBeInstanceOf(HttpError);
    expect(calls).toBe(3);
  }, 3_000);
});
```

### src/rpc.ts:43 UpdateOperator

Test: test/rpc-request-ids.test.ts

```diff
--- a/src/rpc.ts
+++ b/src/rpc.ts
@@ -41,5 +41,5 @@
 
   async call<T>(method: string, params: unknown[]): Promise<T> {
-    this.calls++;
+    this.calls--;
     const res = await postJson<RpcResponse<T>>(
       this.fetchFn,
```

```js
import { describe, expect, it } from "vitest";
import { type Fetch } from "../src/http";
import { SolanaRpc } from "../src/rpc";

const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

describe("SolanaRpc JSON-RPC request ids", () => {
  it("numbers successive calls 1, 2, 3 in the request bodies", async () => {
    const bodies: Array<{ id: unknown; method: string }> = [];
    const fetchSpy: Fetch = async (_url, init) => {
      const body = JSON.parse(String(init?.body)) as { id: unknown; method: string };
      bodies.push(body);
      return new Response(JSON.stringify({ jsonrpc: "2.0", id: body.id, result: null }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    };
    const rpc = new SolanaRpc("http://rpc.invalid", { fetch: fetchSpy, retry: noWait });

    await rpc.call("getSlot", []);
    await rpc.call("getSlot", []);
    await rpc.call("getSlot", []);

    expect(bodies.map((b) => b.id)).toEqual([1, 2, 3]);
    expect(rpc.calls).toBe(3);
  });
});
```

### src/rpc.ts:47 StringLiteral

Test: test/rpc-envelope.test.ts

```diff
--- a/src/rpc.ts
+++ b/src/rpc.ts
@@ -45,5 +45,5 @@
       this.fetchFn,
       this.url,
-      { jsonrpc: "2.0", id: this.calls, method, params },
+      { jsonrpc: "", id: this.calls, method, params },
       this.retry,
     );
```

```js
import { describe, expect, it } from "vitest";
import { SolanaRpc } from "../src/rpc";

const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

interface Sent {
  url: string;
  body: { jsonrpc?: unknown; id?: unknown; method?: unknown; params?: unknown };
}

function fakeRpc(result: unknown) {
  const sent: Sent[] = [];
  const fetch = async (url: string, init?: RequestInit): Promise<Response> => {
    sent.push({ url, body: JSON.parse(String(init?.body)) as Sent["body"] });
    return new Response(JSON.stringify({ jsonrpc: "2.0", id: sent.length, result }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  };
  const rpc = new SolanaRpc("https://rpc.example", { fetch, retry: noWait });
  return { rpc, sent };
}

describe("SolanaRpc JSON-RPC envelope", () => {
  it("posts a JSON-RPC 2.0 request with method, incrementing id and params", async () => {
    const { rpc, sent } = fakeRpc(42);
    const params = [{ commitment: "confirmed" }];

    await expect(rpc.call<number>("getSlot", params)).resolves.toBe(42);
    await rpc.call<number>("getBlockHeight", []);

    expect(sent).toHaveLength(2);
    expect(sent[0]?.url).toBe("https://rpc.example");
    expect(sent[0]?.body.jsonrpc).toBe("2.0");
    expect(sent[0]?.body.id).toBe(1);
    expect(sent[0]?.body.method).toBe("getSlot");
    expect(sent[0]?.body.params).toEqual(params);

    expect(sent[1]?.body.jsonrpc).toBe("2.0");
    expect(sent[1]?.body.id).toBe(2);
    expect(sent[1]?.body.method).toBe("getBlockHeight");
    expect(sent[1]?.body.params).toEqual([]);
  });

  it("sends the jsonrpc version on the paging calls used for signatures", async () => {
    const { rpc, sent } = fakeRpc([]);

    await rpc.signatures("MainWa11et1111111111111111111111111111111111", 0, 100);

    expect(sent.length).toBeGreaterThan(0);
    for (const req of sent) {
      expect(req.body.jsonrpc).toBe("2.0");
      expect(req.body.method).toBe("getSignaturesForAddress");
    }
  });
});
```

### src/rpc.ts:50 ConditionalExpression

Test: test/rpc-error.test.ts

```diff
--- a/src/rpc.ts
+++ b/src/rpc.ts
@@ -48,5 +48,5 @@
       this.retry,
     );
-    if (res.error) throw new RpcError(`${method}: ${res.error.message}`);
+    if (false) throw new RpcError(`${method}: ${res.error.message}`);
     return res.result as T;
   }
```

```js
import { describe, expect, it } from "vitest";
import type { Fetch } from "../src/http";
import { RpcError, SolanaRpc } from "../src/rpc";

const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

describe("JSON-RPC errors", () => {
  it("rejects with an RpcError naming the method when the node returns an error", async () => {
    const fetchFn: Fetch = async () =>
      new Response(
        JSON.stringify({ jsonrpc: "2.0", id: 1, error: { code: -32000, message: "boom" } }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    const rpc = new SolanaRpc("http://rpc.invalid", { fetch: fetchFn, retry: noWait });
    const err = await rpc
      .call("getSignaturesForAddress", ["Addr", { limit: 1000 }])
      .then(
        () => undefined,
        (e: unknown) => e,
      );
    expect(err).toBeInstanceOf(RpcError);
    expect((err as Error).message).toContain("getSignaturesForAddress");
    expect((err as Error).message).toContain("boom");
  });
});
```

### src/rpc.ts:72 EqualityOperator

Test: test/rpc-signatures-limit.test.ts

```diff
--- a/src/rpc.ts
+++ b/src/rpc.ts
@@ -70,5 +70,5 @@
     let before: string | undefined;
     for (;;) {
-      if (out.length > limit) return { list: out.slice(0, limit), complete: false };
+      if (out.length >= limit) return { list: out.slice(0, limit), complete: false };
       const page = await this.call<SignatureInfo[]>("getSignaturesForAddress", [
         address,
```

```js
// Boundary of signaturesUpTo: exactly `limit` in-window signatures is complete,
// one more is not. Guards the loop-top check against an off-by-one (`>` vs `>=`).
import { afterEach, describe, expect, it } from "vitest";
import { SolanaRpc } from "../src/rpc";
import { type StandIn, standIn } from "./stand-in";

const W = "MainWa11et1111111111111111111111111111111111";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

// Serves `inWindow` signatures (all with blockTime 300, inside [150, 400)) on the first
// page, then an empty page.
async function serve(inWindow: number): Promise<SolanaRpc> {
  server = await standIn((_url, body) => {
    const req = JSON.parse(body) as { params: [string, { before?: string }] };
    const before = req.params[1].before;
    const page =
      before === undefined
        ? Array.from({ length: inWindow }, (_, i) => ({
            signature: `s${i}`,
            blockTime: 300,
            err: null,
          }))
        : [];
    return { json: { jsonrpc: "2.0", id: 1, result: page } };
  });
  return new SolanaRpc(server.url, { retry: noWait });
}

describe("signaturesUpTo limit boundary", () => {
  it("reports complete when the window holds exactly limit signatures", async () => {
    const rpc = await serve(3);
    const res = await rpc.signaturesUpTo(W, 150, 400, 3);
    expect(res.complete).toBe(true);
    expect(res.list).toHaveLength(3);
  });

  it("reports incomplete when the window holds limit + 1 signatures", async () => {
    const rpc = await serve(4);
    const res = await rpc.signaturesUpTo(W, 150, 400, 3);
    expect(res.complete).toBe(false);
    expect(res.list).toHaveLength(3);
  });
});
```

### src/rpc.ts:72 MethodExpression

Test: test/rpc-signatures-limit.test.ts

```diff
--- a/src/rpc.ts
+++ b/src/rpc.ts
@@ -70,5 +70,5 @@
     let before: string | undefined;
     for (;;) {
-      if (out.length > limit) return { list: out.slice(0, limit), complete: false };
+      if (out.length > limit) return { list: out, complete: false };
       const page = await this.call<SignatureInfo[]>("getSignaturesForAddress", [
         address,
```

```js
// signaturesUpTo must cap its result at `limit` even when one page overshoots it.
import { afterEach, describe, expect, it } from "vitest";
import { SolanaRpc } from "../src";
import { type StandIn, standIn } from "./stand-in";

const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };
const W = "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU";
let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("signaturesUpTo limit", () => {
  it("returns exactly the newest `limit` in-window signatures when one page overshoots", async () => {
    server = await standIn((_url, body) => {
      const req = JSON.parse(body) as { method: string };
      if (req.method !== "getSignaturesForAddress") {
        return { json: { jsonrpc: "2.0", id: 1, result: null } };
      }
      // One busy page: 1000 successful signatures, all inside [fromSec, toSec), newest first.
      const sigs = Array.from({ length: 1000 }, (_, i) => ({
        signature: `s${i}`,
        blockTime: 2_000 - i,
        err: null,
      }));
      return { json: { jsonrpc: "2.0", id: 1, result: sigs } };
    });
    const rpc = new SolanaRpc(server.url, { retry: noWait });
    const result = await rpc.signaturesUpTo(W, 0, 10_000, 5);
    expect(result.list).toHaveLength(5);
    expect(result.list.map((s) => s.signature)).toEqual(["s0", "s1", "s2", "s3", "s4"]);
    expect(result.complete).toBe(false);
  }, 5000);
});
```

### src/rpc.ts:77 ConditionalExpression

Test: test/rpc-empty-page.test.ts

```diff
--- a/src/rpc.ts
+++ b/src/rpc.ts
@@ -75,5 +75,5 @@
         { limit: 1000, ...(before ? { before } : {}) },
       ]);
-      if (page.length === 0) break;
+      if (false) break;
       for (const s of page) {
         if (s.err || s.blockTime === null) continue;
```

```js
import { afterEach, describe, expect, it } from "vitest";
import { SolanaRpc } from "../src/rpc";
import { type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("signature paging stops on an empty page", () => {
  it("resolves complete with an empty list when the first page is empty", async () => {
    server = await standIn(() => ({ json: { jsonrpc: "2.0", id: 1, result: [] } }));
    const rpc = new SolanaRpc(server.url, { retry: noWait });
    await expect(rpc.signaturesUpTo(MAIN, 0, 1000, 10)).resolves.toEqual({ list: [], complete: true });
    expect(rpc.calls).toBe(1);
  });

  it("stops at the empty page after a page with nothing in the window", async () => {
    server = await standIn((_url, body) => {
      const req = JSON.parse(body) as { params: [string, { before?: string }] };
      const before = req.params[1].before;
      const page =
        before === undefined
          ? [
              { signature: "s2", blockTime: 5000, err: null },
              { signature: "s1", blockTime: 4000, err: null },
            ]
          : [];
      return { json: { jsonrpc: "2.0", id: 1, result: page } };
    });
    const rpc = new SolanaRpc(server.url, { retry: noWait });
    await expect(rpc.signaturesUpTo(MAIN, 0, 1000, 10)).resolves.toEqual({ list: [], complete: true });
    expect(rpc.calls).toBe(2);
  });
});
```

### src/rpc.ts:79 ConditionalExpression

Test: test/rpc-null-blocktime.test.ts

```diff
--- a/src/rpc.ts
+++ b/src/rpc.ts
@@ -77,5 +77,5 @@
       if (page.length === 0) break;
       for (const s of page) {
-        if (s.err || s.blockTime === null) continue;
+        if (s.err || false) continue;
         if (s.blockTime >= fromSec && s.blockTime < toSec) out.push(s);
       }
```

```js
import { afterEach, describe, expect, it } from "vitest";
import { SolanaRpc } from "../src/rpc";
import { type StandIn, standIn } from "./stand-in";

const W = "MainWa11et1111111111111111111111111111111111";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("signatures with unknown block time", () => {
  it("drops a signature whose blockTime is null and keeps a normal in-window one", async () => {
    server = await standIn((_url, body) => {
      const req = JSON.parse(body) as { params: [string, { before?: string }] };
      const page =
        req.params[1].before === undefined
          ? [
              { signature: "unknownTime", blockTime: null, err: null },
              { signature: "inWindow", blockTime: 500, err: null },
            ]
          : [];
      return { json: { jsonrpc: "2.0", id: 1, result: page } };
    });
    const rpc = new SolanaRpc(server.url, { retry: noWait });
    const sigs = await rpc.signatures(W, 0, 1000);
    expect(sigs.map((s) => s.signature)).toEqual(["inWindow"]);
  });
});
```

### src/rpc.ts:80 EqualityOperator

Test: test/rpc-window-boundary.test.ts

```diff
--- a/src/rpc.ts
+++ b/src/rpc.ts
@@ -78,5 +78,5 @@
       for (const s of page) {
         if (s.err || s.blockTime === null) continue;
-        if (s.blockTime >= fromSec && s.blockTime < toSec) out.push(s);
+        if (s.blockTime > fromSec && s.blockTime < toSec) out.push(s);
       }
       const last = page[page.length - 1] as SignatureInfo;
```

```js
import { afterEach, describe, expect, it } from "vitest";
import { SolanaRpc } from "../src/rpc";
import { type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("SOL signature window boundaries", () => {
  it("includes a signature at exactly fromSec and excludes one just below it", async () => {
    server = await standIn((_url, body) => {
      const req = JSON.parse(body) as { params: [string, { before?: string }] };
      const page =
        req.params[1].before === undefined
          ? [
              { signature: "atFrom", blockTime: 200, err: null },
              { signature: "justBelow", blockTime: 199, err: null },
            ]
          : [];
      return { json: { jsonrpc: "2.0", id: 1, result: page } };
    });
    const rpc = new SolanaRpc(server.url, { retry: noWait });
    const sigs = await rpc.signatures(MAIN, 200, 400);
    expect(sigs.map((s) => s.signature)).toEqual(["atFrom"]);
  });
});
```

### src/rpc.ts:80 ConditionalExpression

Test: test/rpc-window.test.ts

```diff
--- a/src/rpc.ts
+++ b/src/rpc.ts
@@ -78,5 +78,5 @@
       for (const s of page) {
         if (s.err || s.blockTime === null) continue;
-        if (s.blockTime >= fromSec && s.blockTime < toSec) out.push(s);
+        if (s.blockTime >= fromSec && true) out.push(s);
       }
       const last = page[page.length - 1] as SignatureInfo;
```

```js
import { afterEach, describe, expect, it } from "vitest";
import { SolanaRpc } from "../src/rpc";
import { type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("signature window bounds", () => {
  it("excludes signatures at or after the window end and keeps only in-window ones", async () => {
    server = await standIn((_url, body) => {
      const req = JSON.parse(body) as { params: [string, { before?: string }] };
      const before = req.params[1].before;
      const page =
        before === undefined
          ? [
              { signature: "after", blockTime: 501, err: null },
              { signature: "atEnd", blockTime: 400, err: null },
              { signature: "inside", blockTime: 300, err: null },
            ]
          : before === "inside"
            ? [{ signature: "before", blockTime: 100, err: null }]
            : [];
      return { json: { jsonrpc: "2.0", id: 1, result: page } };
    });
    const rpc = new SolanaRpc(server.url, { retry: noWait });
    const sigs = await rpc.signatures(MAIN, 150, 400);
    expect(sigs.map((s) => s.signature)).toEqual(["inside"]);
  });
});
```

### src/rpc.ts:80 EqualityOperator

Test: test/rpc-window.test.ts

```diff
--- a/src/rpc.ts
+++ b/src/rpc.ts
@@ -78,5 +78,5 @@
       for (const s of page) {
         if (s.err || s.blockTime === null) continue;
-        if (s.blockTime >= fromSec && s.blockTime < toSec) out.push(s);
+        if (s.blockTime >= fromSec && s.blockTime <= toSec) out.push(s);
       }
       const last = page[page.length - 1] as SignatureInfo;
```

```js
// The signature window is half-open: fromSec is included, toSec is excluded.
import { afterEach, describe, expect, it } from "vitest";
import { SolanaRpc } from "../src/rpc";
import { type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };
const fromSec = 150;
const toSec = 400;

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("signature window bounds", () => {
  it("includes blockTime fromSec and toSec-1, and excludes blockTime toSec", async () => {
    server = await standIn((_url, body) => {
      const req = JSON.parse(body) as { params: [string, { before?: string }] };
      const before = req.params[1].before;
      const page =
        before === undefined
          ? [
              { signature: "at-to", blockTime: toSec, err: null },
              { signature: "at-to-minus-1", blockTime: toSec - 1, err: null },
              { signature: "at-from", blockTime: fromSec, err: null },
            ]
          : [];
      return { json: { jsonrpc: "2.0", id: 1, result: page } };
    });
    const rpc = new SolanaRpc(server.url, { retry: noWait });
    const sigs = await rpc.signatures(MAIN, fromSec, toSec);
    const names = sigs.map((s) => s.signature);
    expect(names).toContain("at-from");
    expect(names).toContain("at-to-minus-1");
    expect(names).not.toContain("at-to");
    expect(names).toEqual(["at-to-minus-1", "at-from"]);
  });
});
```

### src/rpc.ts:83 ConditionalExpression

Test: test/rpc-paging.test.ts

```diff
--- a/src/rpc.ts
+++ b/src/rpc.ts
@@ -81,5 +81,5 @@
       }
       const last = page[page.length - 1] as SignatureInfo;
-      if (last.blockTime !== null && last.blockTime < fromSec) break;
+      if (true) break;
       before = last.signature;
     }
```

```js
import { afterEach, describe, expect, it } from "vitest";
import { SolanaRpc } from "../src/rpc";
import { type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("signature paging", () => {
  it("keeps paging while the last signature of a page is still inside the lower bound", async () => {
    const seen: Array<{ before?: string }> = [];
    server = await standIn((_url, body) => {
      const req = JSON.parse(body) as { params: [string, { before?: string }] };
      const before = req.params[1].before;
      seen.push({ before });
      // Page 1 ends on an in-window signature whose blockTime is still >= fromSec, so the walk must continue.
      // Page 2 holds more in-window signatures and ends below fromSec, which stops the walk.
      const page =
        before === undefined
          ? [
              { signature: "s3", blockTime: 500, err: null },
              { signature: "s2", blockTime: 300, err: null },
            ]
          : before === "s2"
            ? [
                { signature: "s1", blockTime: 200, err: null },
                { signature: "s0", blockTime: 100, err: null },
              ]
            : [];
      return { json: { jsonrpc: "2.0", id: 1, result: page } };
    });
    const rpc = new SolanaRpc(server.url, { retry: noWait });
    const sigs = await rpc.signatures(MAIN, 150, 400);

    expect(sigs.map((s) => s.signature)).toEqual(["s2", "s1"]);
    expect(rpc.calls).toBe(2);
    expect(seen).toEqual([{ before: undefined }, { before: "s2" }]);
  });
});
```

### src/rpc.ts:83 ConditionalExpression

Test: test/rpc-window-stop.test.ts

```diff
--- a/src/rpc.ts
+++ b/src/rpc.ts
@@ -81,5 +81,5 @@
       }
       const last = page[page.length - 1] as SignatureInfo;
-      if (last.blockTime !== null && last.blockTime < fromSec) break;
+      if (false) break;
       before = last.signature;
     }
```

```js
// Paging backwards must stop at the first page that reaches back before the window start.
import { afterEach, describe, expect, it } from "vitest";
import { SolanaRpc } from "../src/rpc";
import { type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("signature paging stops at the window start", () => {
  it("does not request a page after the one that reaches back before fromSec", async () => {
    // Window is [150, 400). Page 2 ends at blockTime 120, which is before 150, so paging must stop there.
    const pages: Record<string, unknown[]> = {
      "": [
        { signature: "s3", blockTime: 300, err: null },
        { signature: "s2", blockTime: 200, err: null },
      ],
      s2: [
        { signature: "s1", blockTime: 160, err: null },
        { signature: "s0", blockTime: 120, err: null },
      ],
      s0: [{ signature: "old", blockTime: 50, err: null }],
    };
    server = await standIn((_url, body) => {
      const req = JSON.parse(body) as { params: [string, { before?: string }] };
      const page = pages[req.params[1].before ?? ""] ?? [];
      return { json: { jsonrpc: "2.0", id: 1, result: page } };
    });
    const rpc = new SolanaRpc(server.url, { retry: noWait });
    const { list, complete } = await rpc.signaturesUpTo(MAIN, 150, 400, 100);

    expect(list.map((s) => s.signature)).toEqual(["s3", "s2", "s1"]);
    expect(complete).toBe(true);
    // Exactly the two pages up to the one crossing fromSec; the third page is never requested.
    expect(server.hits).toHaveLength(2);
    expect(rpc.calls).toBe(2);
    expect(server.hits.some((h) => h.body.includes('"before":"s0"'))).toBe(false);
  });
});
```

### src/rpc.ts:83 LogicalOperator

Test: test/rpc-paging.test.ts

```diff
--- a/src/rpc.ts
+++ b/src/rpc.ts
@@ -81,5 +81,5 @@
       }
       const last = page[page.length - 1] as SignatureInfo;
-      if (last.blockTime !== null && last.blockTime < fromSec) break;
+      if (last.blockTime !== null || last.blockTime < fromSec) break;
       before = last.signature;
     }
```

```js
// Signature paging must keep going while the last signature on a page is still inside the window.
import { afterEach, describe, expect, it } from "vitest";
import { SolanaRpc } from "../src/rpc";
import { type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("signature paging", () => {
  it("keeps paging while the last signature on a page is inside the window", async () => {
    server = await standIn((_url, body) => {
      const req = JSON.parse(body) as { params: [string, { before?: string }] };
      const before = req.params[1].before;
      const page =
        before === undefined
          ? [
              { signature: "a1", blockTime: 900, err: null },
              { signature: "a2", blockTime: 500, err: null },
            ]
          : before === "a2"
            ? [
                { signature: "b1", blockTime: 400, err: null },
                { signature: "b2", blockTime: 300, err: null },
              ]
            : [];
      return { json: { jsonrpc: "2.0", id: 1, result: page } };
    });
    const rpc = new SolanaRpc(server.url, { retry: noWait });
    const out = await rpc.signaturesUpTo(MAIN, 100, 1000, Number.POSITIVE_INFINITY);
    expect(out.list.map((s) => s.signature)).toEqual(["a1", "a2", "b1", "b2"]);
    expect(out.complete).toBe(true);
    expect(server.hits).toHaveLength(3);
  });

  it("keeps paging when the last signature on a page has no block time", async () => {
    server = await standIn((_url, body) => {
      const req = JSON.parse(body) as { params: [string, { before?: string }] };
      const before = req.params[1].before;
      const page =
        before === undefined
          ? [
              { signature: "c1", blockTime: 500, err: null },
              { signature: "c2", blockTime: null, err: null },
            ]
          : before === "c2"
            ? [{ signature: "d1", blockTime: 300, err: null }]
            : [];
      return { json: { jsonrpc: "2.0", id: 1, result: page } };
    });
    const rpc = new SolanaRpc(server.url, { retry: noWait });
    const out = await rpc.signaturesUpTo(MAIN, 100, 1000, Number.POSITIVE_INFINITY);
    expect(out.list.map((s) => s.signature)).toEqual(["c1", "d1"]);
    expect(out.complete).toBe(true);
    expect(server.hits).toHaveLength(3);
  });
});
```

### src/rpc.ts:83 ConditionalExpression

Test: test/rpc-null-blocktime.test.ts

```diff
--- a/src/rpc.ts
+++ b/src/rpc.ts
@@ -81,5 +81,5 @@
       }
       const last = page[page.length - 1] as SignatureInfo;
-      if (last.blockTime !== null && last.blockTime < fromSec) break;
+      if (true && last.blockTime < fromSec) break;
       before = last.signature;
     }
```

```js
import { afterEach, describe, expect, it } from "vitest";
import { SolanaRpc } from "../src/rpc";
import { type StandIn, standIn } from "./stand-in";

const ADDR = "MainWa11et1111111111111111111111111111111111";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("signature paging past entries without a block time", () => {
  it("keeps paging when a page ends with a null blockTime and returns in-window signatures beyond it", async () => {
    server = await standIn((_url, body) => {
      const req = JSON.parse(body) as { params: [string, { before?: string }] };
      const before = req.params[1].before;
      const page =
        before === undefined
          ? [
              { signature: "s2", blockTime: 300, err: null },
              { signature: "s1", blockTime: null, err: null },
            ]
          : before === "s1"
            ? [{ signature: "s0", blockTime: 200, err: null }]
            : [];
      return { json: { jsonrpc: "2.0", id: 1, result: page } };
    });
    const rpc = new SolanaRpc(server.url, { retry: noWait });
    const sigs = await rpc.signatures(ADDR, 150, 400);

    expect(sigs.map((s) => s.signature)).toEqual(["s2", "s0"]);
    const befores = server.hits.map(
      (h) => (JSON.parse(h.body) as { params: [string, { before?: string }] }).params[1].before,
    );
    expect(befores).toContain("s1");
  });
});
```

### src/rpc.ts:83 EqualityOperator

Test: test/rpc-paging.test.ts

```diff
--- a/src/rpc.ts
+++ b/src/rpc.ts
@@ -81,5 +81,5 @@
       }
       const last = page[page.length - 1] as SignatureInfo;
-      if (last.blockTime !== null && last.blockTime < fromSec) break;
+      if (last.blockTime === null && last.blockTime < fromSec) break;
       before = last.signature;
     }
```

```js
import { afterEach, describe, expect, it } from "vitest";
import { SolanaRpc } from "../src/rpc";
import { type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("signature paging stops at the window start", () => {
  it("does not request a page past the window once its last signature is older than fromSec", async () => {
    server = await standIn((_url, body) => {
      const req = JSON.parse(body) as { method: string; params: [string, { before?: string }] };
      if (req.method !== "getSignaturesForAddress") {
        return { json: { jsonrpc: "2.0", id: 1, result: null } };
      }
      const before = req.params[1].before;
      const page =
        before === undefined
          ? [
              { signature: "s3", blockTime: 300, err: null },
              { signature: "s2", blockTime: 200, err: null },
              { signature: "s1", blockTime: 100, err: null },
            ]
          : before === "s1"
            ? [{ signature: "s0", blockTime: 50, err: null }]
            : [];
      return { json: { jsonrpc: "2.0", id: 1, result: page } };
    });
    const rpc = new SolanaRpc(server.url, { retry: noWait });
    const res = await rpc.signaturesUpTo(MAIN, 150, 400, 100);

    const pageRequests = server.hits.filter(
      (h) => (JSON.parse(h.body) as { method: string }).method === "getSignaturesForAddress",
    );
    expect(pageRequests).toHaveLength(1);
    expect(rpc.calls).toBe(1);
    expect(res.list.map((s) => s.signature)).toEqual(["s3", "s2"]);
    expect(res.list.every((s) => (s.blockTime ?? 0) >= 150 && (s.blockTime ?? 0) < 400)).toBe(true);
    expect(res.complete).toBe(true);
  });
});
```

### src/rpc.ts:83 ConditionalExpression

Test: test/rpc-window-paging.test.ts

```diff
--- a/src/rpc.ts
+++ b/src/rpc.ts
@@ -81,5 +81,5 @@
       }
       const last = page[page.length - 1] as SignatureInfo;
-      if (last.blockTime !== null && last.blockTime < fromSec) break;
+      if (last.blockTime !== null && true) break;
       before = last.signature;
     }
```

```js
// The signature walk must keep paging backwards while a page still reaches back to the window's
// start, and stop once a page falls entirely before it.
import { afterEach, describe, expect, it } from "vitest";
import { SolanaRpc } from "../src/rpc";
import { type StandIn, standIn } from "./stand-in";

const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };
const W = "MainWa11et1111111111111111111111111111111111";
const FROM = 1000;
const TO = 2000;

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

type Sig = { signature: string; blockTime: number; err: null };

describe("signature paging stops only once a page is entirely before the window", () => {
  it("reads the next page while the last signature of a page is still inside the window", async () => {
    // keyed by the `before` cursor the request carried (none for the first page)
    const pages: Record<string, Sig[]> = {
      // page 1: all in the window; its last signature (p1b) is still in the window
      __first__: [
        { signature: "p1a", blockTime: 1500, err: null },
        { signature: "p1b", blockTime: 1200, err: null },
      ],
      // page 2 (before p1b): an in-window signature, and its last one is still in the window
      p1b: [
        { signature: "p2a", blockTime: 1100, err: null },
        { signature: "p2b", blockTime: 1050, err: null },
      ],
      // page 3 (before p2b): entirely before the window, so the walk must stop here
      p2b: [{ signature: "p3a", blockTime: 900, err: null }],
    };
    server = await standIn((_url, body) => {
      const req = JSON.parse(body) as { params: [string, { before?: string }] };
      const key = req.params[1].before ?? "__first__";
      return { json: { jsonrpc: "2.0", id: 1, result: pages[key] ?? [] } };
    });
    const rpc = new SolanaRpc(server.url, { retry: noWait });

    const sigs = await rpc.signatures(W, FROM, TO);

    expect(sigs.map((s) => s.signature)).toEqual(["p1a", "p1b", "p2a", "p2b"]);
    expect(rpc.calls).toBe(3);
    expect(server.hits).toHaveLength(3);
    expect(JSON.parse(server.hits[1]?.body ?? "{}").params[1].before).toBe("p1b");
    expect(JSON.parse(server.hits[2]?.body ?? "{}").params[1].before).toBe("p2b");
  });
});
```

### src/rpc.ts:83 EqualityOperator

Test: test/rpc-paging-boundary.test.ts

```diff
--- a/src/rpc.ts
+++ b/src/rpc.ts
@@ -81,5 +81,5 @@
       }
       const last = page[page.length - 1] as SignatureInfo;
-      if (last.blockTime !== null && last.blockTime < fromSec) break;
+      if (last.blockTime !== null && last.blockTime <= fromSec) break;
       before = last.signature;
     }
```

```js
import { afterEach, describe, expect, it } from "vitest";
import { SolanaRpc } from "../src/rpc";
import { type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("signature paging at the window boundary", () => {
  it("keeps paging when page 1 ends exactly at fromSec", async () => {
    server = await standIn((_url, body) => {
      const req = JSON.parse(body) as { params: [string, { before?: string }] };
      const before = req.params[1].before;
      const page =
        before === undefined
          ? [
              { signature: "s3", blockTime: 300, err: null },
              { signature: "s2", blockTime: 200, err: null },
            ]
          : before === "s2"
            ? [
                { signature: "s2b", blockTime: 200, err: null },
                { signature: "s1", blockTime: 100, err: null },
              ]
            : [];
      return { json: { jsonrpc: "2.0", id: 1, result: page } };
    });
    const rpc = new SolanaRpc(server.url, { retry: noWait });
    const sigs = await rpc.signatures(MAIN, 200, 400);

    expect(sigs.map((s) => s.signature)).toEqual(["s3", "s2", "s2b"]);
    expect(rpc.calls).toBe(2);
    const second = JSON.parse(server.hits[1]?.body ?? "{}") as {
      params: [string, { before?: string }];
    };
    expect(second.params[1].before).toBe("s2");
  });
});
```

### src/rpc.ts:86 ConditionalExpression

Test: test/rpc-signatures-up-to.test.ts

```diff
--- a/src/rpc.ts
+++ b/src/rpc.ts
@@ -84,5 +84,5 @@
       before = last.signature;
     }
-    if (out.length > limit) return { list: out.slice(0, limit), complete: false };
+    if (true) return { list: out.slice(0, limit), complete: false };
     return { list: out, complete: true };
   }
```

```js
import { afterEach, describe, expect, it } from "vitest";
import { SolanaRpc } from "../src/rpc";
import { type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const noWait = { retries: 3, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

// One page of two in-window signatures, then an empty page to end the walk.
const twoMatches = (_url: URL, body: string) => {
  const req = JSON.parse(body) as { params: [string, { before?: string }] };
  const page =
    req.params[1].before === undefined
      ? [
          { signature: "s2", blockTime: 300, err: null },
          { signature: "s1", blockTime: 200, err: null },
        ]
      : [];
  return { json: { jsonrpc: "2.0", id: 1, result: page } };
};

describe("SolanaRpc.signaturesUpTo completeness", () => {
  it("reports complete when the window holds fewer signatures than the limit", async () => {
    server = await standIn(twoMatches);
    const rpc = new SolanaRpc(server.url, { retry: noWait });
    const result = await rpc.signaturesUpTo(MAIN, 150, 400, 10);
    expect(result.list.map((s) => s.signature)).toEqual(["s2", "s1"]);
    expect(result.complete).toBe(true);
  });

  it("reports incomplete and slices to the limit when the window holds more", async () => {
    server = await standIn(twoMatches);
    const rpc = new SolanaRpc(server.url, { retry: noWait });
    const result = await rpc.signaturesUpTo(MAIN, 150, 400, 1);
    expect(result.list.map((s) => s.signature)).toEqual(["s2"]);
    expect(result.complete).toBe(false);
  });
});
```

### src/rpc.ts:86 ConditionalExpression

Test: test/rpc-limit.test.ts

```diff
--- a/src/rpc.ts
+++ b/src/rpc.ts
@@ -84,5 +84,5 @@
       before = last.signature;
     }
-    if (out.length > limit) return { list: out.slice(0, limit), complete: false };
+    if (false) return { list: out.slice(0, limit), complete: false };
     return { list: out, complete: true };
   }
```

```js
import { afterEach, describe, expect, it } from "vitest";
import { SolanaRpc } from "../src/rpc";
import { type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const noWait = { retries: 3, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("signaturesUpTo limit", () => {
  it("keeps only the first `limit` in-window signatures and reports the result incomplete", async () => {
    // One page holds five in-window signatures (newest first) and ends with an
    // older one, so the loop stops right after the page that overflows `limit`.
    server = await standIn(() => ({
      json: {
        jsonrpc: "2.0",
        id: 1,
        result: [
          { signature: "s5", blockTime: 390, err: null },
          { signature: "s4", blockTime: 380, err: null },
          { signature: "s3", blockTime: 300, err: null },
          { signature: "s2", blockTime: 250, err: null },
          { signature: "s1", blockTime: 100, err: null },
        ],
      },
    }));
    const rpc = new SolanaRpc(server.url, { retry: noWait });
    const res = await rpc.signaturesUpTo(MAIN, 150, 400, 2);
    expect(res.list).toHaveLength(2);
    expect(res.list.map((s) => s.signature)).toEqual(["s5", "s4"]);
    expect(res.complete).toBe(false);
  });
});
```

### src/rpc.ts:83 EqualityOperator

Test: test/rpc-paging.test.ts

```diff
--- a/src/rpc.ts
+++ b/src/rpc.ts
@@ -81,5 +81,5 @@
       }
       const last = page[page.length - 1] as SignatureInfo;
-      if (last.blockTime !== null && last.blockTime < fromSec) break;
+      if (last.blockTime !== null && last.blockTime >= fromSec) break;
       before = last.signature;
     }
```

```js
import { afterEach, describe, expect, it } from "vitest";
import { type ParsedTransaction, SolanaRpc, solTransfers } from "../src/rpc";
import { type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BOT = "BotWa11et22222222222222222222222222222222222";
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };
const fromSec = 1_000;
const toSec = 2_000;

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("signature paging across pages", () => {
  it("keeps paging when a page ends inside or after the window, and finds the in-window transfer", async () => {
    // Page 1: nothing in the window; it ends at blockTime 2000 (>= fromSec, so older pages may still hold window entries).
    const page1 = [
      { signature: "new1", blockTime: 2_500, err: null },
      { signature: "edge1", blockTime: toSec, err: null },
    ];
    // Page 2: one in-window signature, then one older than the window.
    const page2 = [
      { signature: "in1", blockTime: 1_500, err: null },
      { signature: "old1", blockTime: 900, err: null },
    ];
    const tx: ParsedTransaction = {
      blockTime: 1_500,
      meta: { err: null },
      transaction: {
        signatures: ["in1"],
        message: {
          instructions: [
            {
              program: "system",
              parsed: {
                type: "transfer",
                info: { source: MAIN, destination: BOT, lamports: 2_500_000_000 },
              },
            },
          ],
        },
      },
    };

    server = await standIn((_url, body) => {
      const req = JSON.parse(body) as { id: number; method: string; params: unknown[] };
      if (req.method === "getTransaction") {
        return { json: { jsonrpc: "2.0", id: req.id, result: tx } };
      }
      const before = (req.params[1] as { before?: string }).before;
      const result = before === undefined ? page1 : before === "edge1" ? page2 : [];
      return { json: { jsonrpc: "2.0", id: req.id, result } };
    });

    const rpc = new SolanaRpc(server.url, { retry: noWait });
    const found = await rpc.signaturesUpTo(MAIN, fromSec, toSec, 10);

    expect(found.complete).toBe(true);
    expect(found.list.map((s) => s.signature)).toEqual(["in1"]);
    expect(rpc.calls).toBe(2);

    const transfers = await rpc.transaction("in1");
    expect(transfers).not.toBeNull();
    const moves = solTransfers(MAIN, transfers as ParsedTransaction);
    expect(moves).toHaveLength(1);
    expect(moves[0]?.direction).toBe("out");
    expect(moves[0]?.leg.amount.toString()).toBe("2.5");
    expect(moves[0]?.counterparty).toBe(BOT);
  });
});
```

### src/rpc.ts:86 EqualityOperator

Test: test/rpc-limit.test.ts

```diff
--- a/src/rpc.ts
+++ b/src/rpc.ts
@@ -84,5 +84,5 @@
       before = last.signature;
     }
-    if (out.length > limit) return { list: out.slice(0, limit), complete: false };
+    if (out.length >= limit) return { list: out.slice(0, limit), complete: false };
     return { list: out, complete: true };
   }
```

```js
import { afterEach, describe, expect, it } from "vitest";
import { SolanaRpc } from "../src/rpc";
import { type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const noWait = { retries: 3, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

// Serves one page of signatures, then an exhausted pager, so every case sees the full history.
function pager(pages: Record<string, Array<{ signature: string; blockTime: number | null; err: unknown }>>) {
  return standIn((_url, body) => {
    const req = JSON.parse(body) as { params: [string, { before?: string }] };
    const before = req.params[1].before ?? "";
    return { json: { jsonrpc: "2.0", id: 1, result: pages[before] ?? [] } };
  });
}

describe("signaturesUpTo limit boundary", () => {
  it("reports complete when the window holds exactly limit signatures and the pager is exhausted", async () => {
    server = await pager({
      "": [
        { signature: "s2", blockTime: 300, err: null },
        { signature: "s1", blockTime: 200, err: null },
      ],
    });
    const rpc = new SolanaRpc(server.url, { retry: noWait });
    const res = await rpc.signaturesUpTo(MAIN, 150, 400, 2);
    expect(res.complete).toBe(true);
    expect(res.list).toHaveLength(2);
    expect(res.list.map((s) => s.signature)).toEqual(["s2", "s1"]);
  });

  it("reports incomplete when the window holds limit plus one signatures", async () => {
    server = await pager({
      "": [
        { signature: "s3", blockTime: 300, err: null },
        { signature: "s2", blockTime: 200, err: null },
        { signature: "s1", blockTime: 180, err: null },
      ],
    });
    const rpc = new SolanaRpc(server.url, { retry: noWait });
    const res = await rpc.signaturesUpTo(MAIN, 150, 400, 2);
    expect(res.complete).toBe(false);
    expect(res.list).toHaveLength(2);
    expect(res.list.map((s) => s.signature)).toEqual(["s3", "s2"]);
  });
});
```

### src/rpc.ts:86 EqualityOperator

Test: test/rpc-window.test.ts

```diff
--- a/src/rpc.ts
+++ b/src/rpc.ts
@@ -84,5 +84,5 @@
       before = last.signature;
     }
-    if (out.length > limit) return { list: out.slice(0, limit), complete: false };
+    if (out.length <= limit) return { list: out.slice(0, limit), complete: false };
     return { list: out, complete: true };
   }
```

```js
import { afterEach, describe, expect, it } from "vitest";
import { type SignatureInfo, SolanaRpc } from "../src/rpc";
import { type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const noWait = { retries: 3, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

// One RPC page, newest first, followed by an empty page once the cursor reaches its last signature.
async function rpcWithPage(page: SignatureInfo[]): Promise<SolanaRpc> {
  server = await standIn((_url, body) => {
    const req = JSON.parse(body) as { params: [string, { before?: string }] };
    const before = req.params[1].before;
    const result = before === undefined ? page : [];
    return { json: { jsonrpc: "2.0", id: 1, result } };
  });
  return new SolanaRpc(server.url, { retry: noWait });
}

const ok = (signature: string, blockTime: number): SignatureInfo => ({ signature, blockTime, err: null });

describe("signaturesUpTo window limit", () => {
  // Window is [150, 400). The page ends below the window, so the walk stops after this page.
  it("returns everything and complete=true when the window holds fewer than the limit", async () => {
    const rpc = await rpcWithPage([ok("s4", 350), ok("s3", 300), ok("s2", 100)]);
    const r = await rpc.signaturesUpTo(MAIN, 150, 400, 5);
    expect(r.complete).toBe(true);
    expect(r.list.map((s) => s.signature)).toEqual(["s4", "s3"]);
  });

  it("returns complete=true when the window holds exactly the limit", async () => {
    const rpc = await rpcWithPage([ok("s4", 350), ok("s3", 300), ok("s2", 100)]);
    const r = await rpc.signaturesUpTo(MAIN, 150, 400, 2);
    expect(r.complete).toBe(true);
    expect(r.list.map((s) => s.signature)).toEqual(["s4", "s3"]);
  });

  it("returns exactly the first limit entries and complete=false when the window holds more", async () => {
    const rpc = await rpcWithPage([
      ok("s5", 390),
      ok("s4", 350),
      ok("s3", 300),
      ok("s2", 100),
    ]);
    const r = await rpc.signaturesUpTo(MAIN, 150, 400, 2);
    expect(r.complete).toBe(false);
    expect(r.list).toHaveLength(2);
    expect(r.list.map((s) => s.signature)).toEqual(["s5", "s4"]);
  });
});
```

### src/rpc.ts:87 BooleanLiteral

Test: test/rpc-signatures-paging.test.ts

```diff
--- a/src/rpc.ts
+++ b/src/rpc.ts
@@ -85,5 +85,5 @@
     }
     if (out.length > limit) return { list: out.slice(0, limit), complete: false };
-    return { list: out, complete: true };
+    return { list: out, complete: false };
   }
 
```

```js
import { afterEach, describe, expect, it } from "vitest";
import { SolanaRpc } from "../src/rpc";
import { type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const noWait = { retries: 3, baseDelayMs: 1, sleep: async () => {} };

type Row = { signature: string; blockTime: number | null; err: unknown };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

/** Serves one page per `before` cursor; the first request uses the key "first". Missing keys return an empty page. */
async function serveSignatures(pages: Record<string, Row[]>): Promise<SolanaRpc> {
  server = await standIn((_url, body) => {
    const req = JSON.parse(body) as { params: [string, { before?: string }] };
    const page = pages[req.params[1].before ?? "first"] ?? [];
    return { json: { jsonrpc: "2.0", id: 1, result: page } };
  });
  return new SolanaRpc(server.url, { retry: noWait });
}

describe("signaturesUpTo paging", () => {
  it("reports complete when paging ends at the window start with fewer matches than limit", async () => {
    const rpc = await serveSignatures({
      first: [
        { signature: "s3", blockTime: 300, err: null },
        { signature: "s2", blockTime: 250, err: null },
      ],
      s2: [{ signature: "s1", blockTime: 100, err: null }],
    });
    const res = await rpc.signaturesUpTo(MAIN, 150, 400, 10);
    expect(res.complete).toBe(true);
    expect(res.list.map((s) => s.signature)).toEqual(["s3", "s2"]);
  });

  it("reports complete when history ends with fewer matches than limit", async () => {
    const rpc = await serveSignatures({
      first: [
        { signature: "s3", blockTime: 300, err: null },
        { signature: "s2", blockTime: 200, err: { fail: 1 } },
      ],
      s2: [],
    });
    const res = await rpc.signaturesUpTo(MAIN, 150, 400, 10);
    expect(res.complete).toBe(true);
    expect(res.list.map((s) => s.signature)).toEqual(["s3"]);
  });

  it("reports complete when the window holds exactly limit matches", async () => {
    const rpc = await serveSignatures({
      first: [
        { signature: "s3", blockTime: 300, err: null },
        { signature: "s2", blockTime: 250, err: null },
      ],
      s2: [],
    });
    const res = await rpc.signaturesUpTo(MAIN, 150, 400, 2);
    expect(res.complete).toBe(true);
    expect(res.list.map((s) => s.signature)).toEqual(["s3", "s2"]);
  });

  it("reports incomplete and truncates to limit when the window holds more matches", async () => {
    const rpc = await serveSignatures({
      first: [
        { signature: "s3", blockTime: 300, err: null },
        { signature: "s2", blockTime: 250, err: null },
      ],
      s2: [],
    });
    const res = await rpc.signaturesUpTo(MAIN, 150, 400, 1);
    expect(res.complete).toBe(false);
    expect(res.list.map((s) => s.signature)).toEqual(["s3"]);
  });
});
```

### src/rpc.ts:90 BlockStatement

Test: test/security/rpc-transaction.test.ts

```diff
--- a/src/rpc.ts
+++ b/src/rpc.ts
@@ -88,10 +88,5 @@
   }
 
-  async transaction(signature: string): Promise<ParsedTransaction | null> {
-    return this.call<ParsedTransaction | null>("getTransaction", [
-      signature,
-      { encoding: "jsonParsed", maxSupportedTransactionVersion: 0, commitment: "confirmed" },
-    ]);
-  }
+  async transaction(signature: string): Promise<ParsedTransaction | null> {}
 }
 
```

```js
// SolanaRpc.transaction must return the parsed transaction the node sends back, and must
// request it with the jsonParsed encoding at confirmed commitment.
import { afterEach, describe, expect, it } from "vitest";
import { SolanaRpc, type ParsedTransaction } from "../../src";
import { type StandIn, standIn } from "../stand-in";

const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };
const SIG = "5sigTransactionSignatureForTest";
const parsed: ParsedTransaction = {
  blockTime: 1_700_000_000,
  meta: { err: null, innerInstructions: [] },
  transaction: {
    signatures: [SIG],
    message: {
      instructions: [
        {
          program: "system",
          programId: "11111111111111111111111111111111",
          parsed: { type: "transfer", info: { source: "A", destination: "B", lamports: "1000" } },
        },
      ],
    },
  },
};

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("SolanaRpc.transaction", () => {
  it("returns the parsed transaction and requests it with jsonParsed at confirmed commitment", async () => {
    server = await standIn(() => ({ json: { jsonrpc: "2.0", id: 1, result: parsed } }));
    const rpc = new SolanaRpc(server.url, { retry: noWait });

    const tx = await rpc.transaction(SIG);

    expect(tx).toEqual(parsed);
    expect(server.hits).toHaveLength(1);
    const req = JSON.parse(server.hits[0]?.body ?? "{}") as { method: string; params: unknown[] };
    expect(req.method).toBe("getTransaction");
    expect(req.params).toEqual([
      SIG,
      { encoding: "jsonParsed", maxSupportedTransactionVersion: 0, commitment: "confirmed" },
    ]);
  }, 5000);

  it("returns null when the node has no such transaction", async () => {
    server = await standIn(() => ({ json: { jsonrpc: "2.0", id: 1, result: null } }));
    const rpc = new SolanaRpc(server.url, { retry: noWait });

    await expect(rpc.transaction(SIG)).resolves.toBeNull();
  }, 5000);
});
```

### src/rpc.ts:91 StringLiteral

Test: test/security/rpc-transaction-method.test.ts

```diff
--- a/src/rpc.ts
+++ b/src/rpc.ts
@@ -89,5 +89,5 @@
 
   async transaction(signature: string): Promise<ParsedTransaction | null> {
-    return this.call<ParsedTransaction | null>("getTransaction", [
+    return this.call<ParsedTransaction | null>("", [
       signature,
       { encoding: "jsonParsed", maxSupportedTransactionVersion: 0, commitment: "confirmed" },
```

```js
// The transaction lookup must call the RPC method "getTransaction" with jsonParsed options.
import { afterEach, describe, expect, it } from "vitest";
import { SolanaRpc } from "../../src";
import { type StandIn, standIn } from "../stand-in";

const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };
let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("SolanaRpc.transaction", () => {
  it("sends getTransaction with the signature and jsonParsed options", async () => {
    server = await standIn(() => ({ json: { jsonrpc: "2.0", id: 1, result: null } }));
    const rpc = new SolanaRpc(server.url, { retry: noWait });
    const sig = "5sigExampleSignature";
    await expect(rpc.transaction(sig)).resolves.toBeNull();
    expect(server.hits).toHaveLength(1);
    const req = JSON.parse(server.hits[0]?.body ?? "{}") as { method: string; params: unknown[] };
    expect(req.method).toBe("getTransaction");
    expect(req.params).toEqual([
      sig,
      { encoding: "jsonParsed", maxSupportedTransactionVersion: 0, commitment: "confirmed" },
    ]);
  }, 5000);
});
```

### src/rpc.ts:91 ArrayDeclaration

Test: test/rpc-transaction.test.ts

```diff
--- a/src/rpc.ts
+++ b/src/rpc.ts
@@ -89,8 +89,5 @@
 
   async transaction(signature: string): Promise<ParsedTransaction | null> {
-    return this.call<ParsedTransaction | null>("getTransaction", [
-      signature,
-      { encoding: "jsonParsed", maxSupportedTransactionVersion: 0, commitment: "confirmed" },
-    ]);
+    return this.call<ParsedTransaction | null>("getTransaction", []);
   }
 }
```

```js
// transaction() must ask getTransaction for jsonParsed, version 0 and confirmed commitment.
import { afterEach, describe, expect, it } from "vitest";
import { SolanaRpc } from "../src/rpc";
import { type StandIn, standIn } from "./stand-in";

const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };
let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("SolanaRpc.transaction", () => {
  it("sends getTransaction with the signature and the parsed-view options", async () => {
    server = await standIn((_url, body) => {
      const req = JSON.parse(body) as { id: number };
      return { json: { jsonrpc: "2.0", id: req.id, result: null } };
    });
    const rpc = new SolanaRpc(server.url, { retry: noWait });
    await rpc.transaction("sig1");
    expect(server.hits).toHaveLength(1);
    const req = JSON.parse(server.hits[0]?.body ?? "{}") as { method: string; params: unknown[] };
    expect(req.method).toBe("getTransaction");
    expect(req.params).toEqual([
      "sig1",
      { encoding: "jsonParsed", maxSupportedTransactionVersion: 0, commitment: "confirmed" },
    ]);
  });
});
```

### src/rpc.ts:93 ObjectLiteral

Test: test/rpc-transaction-params.test.ts

```diff
--- a/src/rpc.ts
+++ b/src/rpc.ts
@@ -91,5 +91,5 @@
     return this.call<ParsedTransaction | null>("getTransaction", [
       signature,
-      { encoding: "jsonParsed", maxSupportedTransactionVersion: 0, commitment: "confirmed" },
+      {},
     ]);
   }
```

```js
// The getTransaction request must ask for jsonParsed output at version 0 and confirmed commitment.
import { afterEach, describe, expect, it } from "vitest";
import { SolanaRpc } from "../src";
import { type StandIn, standIn } from "./stand-in";

const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };
let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("SolanaRpc.transaction", () => {
  it("sends getTransaction with jsonParsed encoding, version 0 and confirmed commitment", async () => {
    server = await standIn(() => ({ json: { jsonrpc: "2.0", id: 1, result: null } }));
    const rpc = new SolanaRpc(server.url, { retry: noWait });
    await expect(rpc.transaction("sig123")).resolves.toBeNull();

    expect(server.hits).toHaveLength(1);
    const req = JSON.parse(server.hits[0]?.body ?? "{}") as { method: string; params: unknown[] };
    expect(req.method).toBe("getTransaction");
    expect(req.params).toEqual([
      "sig123",
      { encoding: "jsonParsed", maxSupportedTransactionVersion: 0, commitment: "confirmed" },
    ]);
  }, 5000);
});
```

### src/rpc.ts:93 StringLiteral

Test: test/security/rpc-transaction-encoding.test.ts

```diff
--- a/src/rpc.ts
+++ b/src/rpc.ts
@@ -91,5 +91,5 @@
     return this.call<ParsedTransaction | null>("getTransaction", [
       signature,
-      { encoding: "jsonParsed", maxSupportedTransactionVersion: 0, commitment: "confirmed" },
+      { encoding: "", maxSupportedTransactionVersion: 0, commitment: "confirmed" },
     ]);
   }
```

```js
// SolanaRpc.transaction must ask for jsonParsed transactions; the SOL-move reader depends on that shape.
import { afterEach, describe, expect, it } from "vitest";
import { SolanaRpc } from "../../src";
import { type StandIn, standIn } from "../stand-in";

const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };
let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("SolanaRpc.transaction request", () => {
  it("asks getTransaction for jsonParsed encoding at confirmed commitment", async () => {
    server = await standIn(() => ({ json: { jsonrpc: "2.0", id: 1, result: null } }));
    const rpc = new SolanaRpc(server.url, { retry: noWait });
    await rpc.transaction("sig1");

    expect(server.hits).toHaveLength(1);
    const req = JSON.parse(server.hits[0]?.body ?? "{}") as { method: string; params: unknown[] };
    expect(req.method).toBe("getTransaction");
    expect(req.params).toEqual([
      "sig1",
      { encoding: "jsonParsed", maxSupportedTransactionVersion: 0, commitment: "confirmed" },
    ]);
  }, 5000);
});
```

### src/rpc.ts:93 StringLiteral

Test: test/rpc-transaction.test.ts

```diff
--- a/src/rpc.ts
+++ b/src/rpc.ts
@@ -91,5 +91,5 @@
     return this.call<ParsedTransaction | null>("getTransaction", [
       signature,
-      { encoding: "jsonParsed", maxSupportedTransactionVersion: 0, commitment: "confirmed" },
+      { encoding: "jsonParsed", maxSupportedTransactionVersion: 0, commitment: "" },
     ]);
   }
```

```js
import { afterEach, describe, expect, it } from "vitest";
import { SolanaRpc } from "../src/rpc";
import { type StandIn, standIn } from "./stand-in";

const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };
const SIG = "5VERv8NMhwQ8dZqXy1ZbTw8yKk4xq9mQe1mD2s7sXy1ZbTw8yKk4xq9mQe1mD2s7sXy1ZbTw8yKk4xq9mQe1m";

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("SolanaRpc.transaction", () => {
  it("requests getTransaction with jsonParsed encoding and the confirmed commitment", async () => {
    server = await standIn(() => ({ json: { jsonrpc: "2.0", id: 1, result: null } }));
    const rpc = new SolanaRpc(server.url, { retry: noWait });

    await rpc.transaction(SIG);

    expect(server.hits).toHaveLength(1);
    const req = JSON.parse(server.hits[0]?.body ?? "{}") as { method: string; params: unknown[] };
    expect(req.method).toBe("getTransaction");
    expect(req.params).toEqual([
      SIG,
      { encoding: "jsonParsed", maxSupportedTransactionVersion: 0, commitment: "confirmed" },
    ]);
    expect((req.params[1] as { commitment: unknown }).commitment).toBe("confirmed");
  });
});
```

### src/rpc.ts:103 ConditionalExpression

Test: test/rpc-failed-tx.test.ts

```diff
--- a/src/rpc.ts
+++ b/src/rpc.ts
@@ -101,5 +101,5 @@
  */
 export function solTransfers(wallet: string, tx: ParsedTransaction): TransferEvent[] {
-  if (!tx.meta || tx.meta.err || tx.blockTime === null) return [];
+  if (false) return [];
   const sig = tx.transaction.signatures[0] as string;
   const all = [
```

```js
import { describe, expect, it } from "vitest";
import { type ParsedTransaction, solTransfers } from "../src/rpc";
import { fixture } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";

// The fixture is a successful transaction with one system transfer of 2.5 SOL from MAIN.
const load = (): ParsedTransaction => structuredClone(fixture("sol-transfer-tx.json")) as ParsedTransaction;

describe("solTransfers skips transactions that cannot be read as transfers", () => {
  it("baseline: the untouched fixture yields the transfer", () => {
    expect(solTransfers(MAIN, load())).toHaveLength(1);
  });

  it("returns nothing for a failed transaction even with a system transfer from the wallet", () => {
    const base = load();
    const failed: ParsedTransaction = {
      ...base,
      meta: base.meta && { ...base.meta, err: { InstructionError: [0, { Custom: 1 }] } },
    };
    expect(solTransfers(MAIN, failed)).toEqual([]);
  });

  it("returns nothing when blockTime is null", () => {
    expect(solTransfers(MAIN, { ...load(), blockTime: null })).toEqual([]);
  });

  it("returns nothing without throwing when meta is null", () => {
    expect(solTransfers(MAIN, { ...load(), meta: null })).toEqual([]);
  });
});
```

### src/rpc.ts:103 LogicalOperator

Test: test/sol-transfers.test.ts

```diff
--- a/src/rpc.ts
+++ b/src/rpc.ts
@@ -101,5 +101,5 @@
  */
 export function solTransfers(wallet: string, tx: ParsedTransaction): TransferEvent[] {
-  if (!tx.meta || tx.meta.err || tx.blockTime === null) return [];
+  if ((!tx.meta || tx.meta.err) && tx.blockTime === null) return [];
   const sig = tx.transaction.signatures[0] as string;
   const all = [
```

```js
import { describe, expect, it } from "vitest";
import { type ParsedTransaction, solTransfers } from "../src/rpc";
import { fixture } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";

const base = (): ParsedTransaction => structuredClone(fixture("sol-transfer-tx.json")) as ParsedTransaction;

describe("solTransfers skips transactions that failed or lack a block time", () => {
  it("baseline: the unmodified fixture yields the wallet's SOL transfer", () => {
    expect(solTransfers(MAIN, base())).toHaveLength(1);
  });

  it("returns nothing for a failed transaction even when it has a block time", () => {
    const tx = base();
    expect(tx.blockTime).not.toBeNull();
    expect(tx.meta).not.toBeNull();
    tx.meta = { ...(tx.meta as NonNullable<ParsedTransaction["meta"]>), err: { InstructionError: [0, "Custom"] } };
    expect(solTransfers(MAIN, tx)).toEqual([]);
  });

  it("returns nothing for a successful transaction with no block time", () => {
    const tx = base();
    expect(tx.meta?.err).toBeNull();
    tx.blockTime = null;
    expect(solTransfers(MAIN, tx)).toEqual([]);
  });
});
```

### src/rpc.ts:103 LogicalOperator

Test: test/sol-transfers-meta.test.ts

```diff
--- a/src/rpc.ts
+++ b/src/rpc.ts
@@ -101,5 +101,5 @@
  */
 export function solTransfers(wallet: string, tx: ParsedTransaction): TransferEvent[] {
-  if (!tx.meta || tx.meta.err || tx.blockTime === null) return [];
+  if (!tx.meta && tx.meta.err || tx.blockTime === null) return [];
   const sig = tx.transaction.signatures[0] as string;
   const all = [
```

```js
import { describe, expect, it } from "vitest";
import { solTransfers } from "../src/rpc";
import { fixture } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";

describe("solTransfers meta handling", () => {
  it("returns nothing for a failed transaction even when it holds a system transfer to or from the wallet", () => {
    const ok = fixture("sol-transfer-tx.json") as never;
    expect(solTransfers(MAIN, ok)).toHaveLength(1);

    const failed = structuredClone(fixture("sol-transfer-tx.json")) as {
      meta: { err: unknown };
    };
    failed.meta.err = { InstructionError: [0, { Custom: 1 }] };
    expect(solTransfers(MAIN, failed as never)).toEqual([]);
  });

  it("returns nothing rather than throwing when the transaction has no meta", () => {
    const noMeta = structuredClone(fixture("sol-transfer-tx.json")) as { meta: unknown };
    noMeta.meta = null;
    expect(() => solTransfers(MAIN, noMeta as never)).not.toThrow();
    expect(solTransfers(MAIN, noMeta as never)).toEqual([]);
  });
});
```

### src/rpc.ts:103 ConditionalExpression

Test: test/rpc-sol-transfers.test.ts

```diff
--- a/src/rpc.ts
+++ b/src/rpc.ts
@@ -101,5 +101,5 @@
  */
 export function solTransfers(wallet: string, tx: ParsedTransaction): TransferEvent[] {
-  if (!tx.meta || tx.meta.err || tx.blockTime === null) return [];
+  if (false || tx.blockTime === null) return [];
   const sig = tx.transaction.signatures[0] as string;
   const all = [
```

```js
import { describe, expect, it } from "vitest";
import { type ParsedTransaction, solTransfers } from "../src/rpc";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BOT = "BotWa11et22222222222222222222222222222222222";
const SIG = "sigRpcGuard";

/** A transaction in which MAIN sends 2.5 SOL to BOT with the system program. */
function transferTx(overrides: Partial<ParsedTransaction> = {}): ParsedTransaction {
  return {
    blockTime: 1767348000,
    meta: { err: null, innerInstructions: [] },
    transaction: {
      signatures: [SIG],
      message: {
        instructions: [
          {
            program: "system",
            parsed: {
              type: "transfer",
              info: { source: MAIN, destination: BOT, lamports: "2500000000" },
            },
          },
        ],
      },
    },
    ...overrides,
  };
}

describe("solTransfers guards on failed and metaless transactions", () => {
  it("reads the same transfer when the transaction succeeded (control)", () => {
    const events = solTransfers(MAIN, transferTx());
    expect(events).toHaveLength(1);
    expect(events[0]?.direction).toBe("out");
    expect(events[0]?.leg.amount.toString()).toBe("2.5");
  });

  it("returns nothing for a failed transaction even when it holds a system transfer from the wallet", () => {
    const tx = transferTx({ meta: { err: { InstructionError: [0, { Custom: 1 }] }, innerInstructions: [] } });
    expect(solTransfers(MAIN, tx)).toEqual([]);
  });

  it("returns nothing, without throwing, when the transaction has no meta", () => {
    const tx = transferTx({ meta: null });
    expect(() => solTransfers(MAIN, tx)).not.toThrow();
    expect(solTransfers(MAIN, tx)).toEqual([]);
  });
});
```

### src/rpc.ts:103 ConditionalExpression

Test: test/sol-transfer-null-blocktime.test.ts

```diff
--- a/src/rpc.ts
+++ b/src/rpc.ts
@@ -101,5 +101,5 @@
  */
 export function solTransfers(wallet: string, tx: ParsedTransaction): TransferEvent[] {
-  if (!tx.meta || tx.meta.err || tx.blockTime === null) return [];
+  if (!tx.meta || tx.meta.err || false) return [];
   const sig = tx.transaction.signatures[0] as string;
   const all = [
```

```js
import { describe, expect, it } from "vitest";
import { type ParsedTransaction, solTransfers } from "../src/rpc";
import { fixture } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";

describe("SOL transfers without a block time", () => {
  it("produces no event when the transaction has a null blockTime", () => {
    const tx = structuredClone(fixture("sol-transfer-tx.json")) as ParsedTransaction;
    // Sanity: the same transfer is read when the block time is known.
    tx.blockTime = 1767348000;
    expect(solTransfers(MAIN, tx)).toHaveLength(1);

    tx.blockTime = null;
    const events = solTransfers(MAIN, tx);
    expect(events).toEqual([]);
    expect(events.some((e) => e.time === null)).toBe(false);
  });
});
```

### src/rpc.ts:107 LogicalOperator

Test: test/rpc-inner-sol.test.ts

```diff
--- a/src/rpc.ts
+++ b/src/rpc.ts
@@ -105,5 +105,5 @@
   const all = [
     ...tx.transaction.message.instructions,
-    ...(tx.meta.innerInstructions ?? []).flatMap((i) => i.instructions),
+    ...(tx.meta.innerInstructions && []).flatMap((i) => i.instructions),
   ];
   // Wrapping SOL sends it to the wallet's own token account; that is not a transfer to anyone.
```

```js
import { SOL_MINT } from "@owo/core";
import { describe, expect, it } from "vitest";
import { type ParsedTransaction, solTransfers } from "../src/rpc";

const WALLET = "MainWa11et1111111111111111111111111111111111";
const PEER = "PeerWa11et3333333333333333333333333333333333";
const SIG = "innerOnlySig111111111111111111111111111111111111111111111111111111111111";

// The system transfers exist only under meta.innerInstructions; the top level holds an unrelated program call.
function txWithInnerOnlyTransfers(): ParsedTransaction {
  return {
    blockTime: 1767348000,
    meta: {
      err: null,
      innerInstructions: [
        {
          instructions: [
            { program: "system", parsed: { type: "transfer", info: { source: WALLET, destination: PEER, lamports: 2_500_000_000 } } },
          ],
        },
        {
          instructions: [
            { program: "system", parsed: { type: "transfer", info: { source: PEER, destination: WALLET, lamports: 1_000_000_000 } } },
          ],
        },
      ],
    },
    transaction: {
      signatures: [SIG],
      message: {
        instructions: [{ program: "spl-token", parsed: { type: "transferChecked", info: {} } }],
      },
    },
  };
}

describe("solTransfers reads inner instructions", () => {
  it("returns a SOL transfer that appears only under meta.innerInstructions", () => {
    const tx = txWithInnerOnlyTransfers();
    const transfers = solTransfers(WALLET, tx);
    expect(transfers).toHaveLength(2);

    const out = transfers[0];
    expect(out?.kind).toBe("transfer");
    expect(out?.id).toBe(`${SIG}:sol:1`);
    expect(out?.wallet).toBe(WALLET);
    expect(out?.sig).toBe(SIG);
    expect(out?.time).toBe(1767348000);
    expect(out?.direction).toBe("out");
    expect(out?.counterparty).toBe(PEER);
    expect(out?.leg.mint).toBe(SOL_MINT);
    expect(out?.leg.symbol).toBe("SOL");
    expect(out?.leg.amount.toString()).toBe("2.5");

    const inbound = transfers[1];
    expect(inbound?.id).toBe(`${SIG}:sol:2`);
    expect(inbound?.direction).toBe("in");
    expect(inbound?.counterparty).toBe(PEER);
    expect(inbound?.leg.amount.toString()).toBe("1");
  });
});
```

### src/rpc.ts:107 ArrowFunction

Test: test/rpc-inner-instructions.test.ts

```diff
--- a/src/rpc.ts
+++ b/src/rpc.ts
@@ -105,5 +105,5 @@
   const all = [
     ...tx.transaction.message.instructions,
-    ...(tx.meta.innerInstructions ?? []).flatMap((i) => i.instructions),
+    ...(tx.meta.innerInstructions ?? []).flatMap(() => undefined),
   ];
   // Wrapping SOL sends it to the wallet's own token account; that is not a transfer to anyone.
```

```js
import { describe, expect, it } from "vitest";
import { type ParsedTransaction, solTransfers } from "../src/rpc";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BOT = "BotWa11et22222222222222222222222222222222222";
const SYSTEM = "11111111111111111111111111111111";

type InnerGroups = NonNullable<NonNullable<ParsedTransaction["meta"]>["innerInstructions"]>;

function cpiTx(inner: InnerGroups): ParsedTransaction {
  return {
    blockTime: 1767348000,
    meta: { err: null, innerInstructions: inner },
    transaction: {
      signatures: ["innerSig"],
      message: {
        // A token-program instruction at top level; it is not a system transfer.
        instructions: [{ program: "spl-token", programId: "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", parsed: { type: "transfer", info: {} } }],
      },
    },
  };
}

describe("SOL transfers that appear only as inner (CPI) instructions", () => {
  it("reads a system transfer from the wallet found only in meta.innerInstructions", () => {
    const tx = cpiTx([
      {
        instructions: [
          {
            program: "system",
            programId: SYSTEM,
            parsed: {
              type: "transfer",
              info: { source: MAIN, destination: BOT, lamports: "2500000000" },
            },
          },
        ],
      },
    ]);
    const moves = solTransfers(MAIN, tx);
    expect(moves).toHaveLength(1);
    const [t] = moves;
    expect(t?.kind).toBe("transfer");
    expect(t?.direction).toBe("out");
    expect(t?.counterparty).toBe(BOT);
    expect(t?.leg.amount.toString()).toBe("2.5");
    // Top-level instruction is index 0, so the inner transfer is index 1 in the combined list.
    expect(t?.id).toBe("innerSig:sol:1");
  });

  it("returns nothing when an inner instruction wraps SOL, even beside a system transfer", () => {
    const tx = cpiTx([
      {
        instructions: [
          {
            program: "system",
            programId: SYSTEM,
            parsed: {
              type: "transfer",
              info: { source: MAIN, destination: BOT, lamports: "2500000000" },
            },
          },
          { program: "spl-token", parsed: { type: "syncNative", info: {} } },
        ],
      },
    ]);
    expect(solTransfers(MAIN, tx)).toEqual([]);
  });
});
```

### src/rpc.ts:113 LogicalOperator

Test: test/sol-transfer-program.test.ts

```diff
--- a/src/rpc.ts
+++ b/src/rpc.ts
@@ -111,5 +111,5 @@
   const out: TransferEvent[] = [];
   all.forEach((ix, n) => {
-    if (ix.program !== "system" || ix.parsed?.type !== "transfer") return;
+    if (ix.program !== "system" && ix.parsed?.type !== "transfer") return;
     const info = ix.parsed.info ?? {};
     const source = String(info.source ?? "");
```

```js
import { describe, expect, it } from "vitest";
import { type ParsedTransaction, solTransfers } from "../src/rpc";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BOT = "BotWa11et22222222222222222222222222222222222";
const SIG = "sigSolProgram";

function tx(instructions: ParsedTransaction["transaction"]["message"]["instructions"]): ParsedTransaction {
  return {
    blockTime: 1767348000,
    meta: { err: null, innerInstructions: [] },
    transaction: { signatures: [SIG], message: { instructions } },
  };
}

describe("SOL transfers only read the system program", () => {
  it("ignores an spl-token transfer that looks like a SOL transfer", () => {
    const splTransfer = {
      program: "spl-token",
      programId: "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
      parsed: {
        type: "transfer",
        info: { source: MAIN, destination: BOT, lamports: "1000000000", amount: "1000000000" },
      },
    };
    expect(solTransfers(MAIN, tx([splTransfer]))).toEqual([]);
  });

  it("keeps only the real system transfers when an spl-token transfer sits beside them", () => {
    const system = {
      program: "system",
      programId: "11111111111111111111111111111111",
      parsed: {
        type: "transfer",
        info: { source: MAIN, destination: BOT, lamports: "2500000000" },
      },
    };
    const splTransfer = {
      program: "spl-token",
      programId: "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
      parsed: {
        type: "transfer",
        info: { source: MAIN, destination: BOT, lamports: "1000000000", amount: "1000000000" },
      },
    };
    const events = solTransfers(MAIN, tx([system, splTransfer]));
    expect(events.map((e) => e.id)).toEqual([`${SIG}:sol:0`]);
    expect(events[0]?.leg.amount.toString()).toBe("2.5");
    expect(events[0]?.direction).toBe("out");
    expect(events[0]?.counterparty).toBe(BOT);
  });
});
```

### src/rpc.ts:113 ConditionalExpression

Test: test/sol-transfers-program.test.ts

```diff
--- a/src/rpc.ts
+++ b/src/rpc.ts
@@ -111,5 +111,5 @@
   const out: TransferEvent[] = [];
   all.forEach((ix, n) => {
-    if (ix.program !== "system" || ix.parsed?.type !== "transfer") return;
+    if (false || ix.parsed?.type !== "transfer") return;
     const info = ix.parsed.info ?? {};
     const source = String(info.source ?? "");
```

```js
import { describe, expect, it } from "vitest";
import { solTransfers } from "../src/rpc";
import { fixture } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const OTHER = "SplTokenDest11111111111111111111111111111111";

describe("SOL transfers only read the system program", () => {
  it("ignores an spl-token transfer that looks like a SOL transfer", () => {
    const base = solTransfers(MAIN, fixture("sol-transfer-tx.json") as never);
    expect(base.length).toBeGreaterThan(0);

    const tx = structuredClone(fixture("sol-transfer-tx.json")) as {
      transaction: { message: { instructions: unknown[] } };
    };
    tx.transaction.message.instructions.push({
      program: "spl-token",
      parsed: {
        type: "transfer",
        info: { source: MAIN, destination: OTHER, lamports: "1000000000" },
      },
    });

    const withSpl = solTransfers(MAIN, tx as never);
    expect(withSpl).toEqual(base);
    expect(withSpl.some((e) => e.counterparty === OTHER)).toBe(false);
  });
});
```

### src/rpc.ts:113 ConditionalExpression

Test: test/rpc-system-transfers.test.ts

```diff
--- a/src/rpc.ts
+++ b/src/rpc.ts
@@ -111,5 +111,5 @@
   const out: TransferEvent[] = [];
   all.forEach((ix, n) => {
-    if (ix.program !== "system" || ix.parsed?.type !== "transfer") return;
+    if (ix.program !== "system" || false) return;
     const info = ix.parsed.info ?? {};
     const source = String(info.source ?? "");
```

```js
import { describe, expect, it } from "vitest";
import { solTransfers } from "../src/rpc";
import { fixture } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BOT = "BotWa11et22222222222222222222222222222222222";

describe("solTransfers ignores non-transfer system instructions", () => {
  it("skips a createAccount funded by the wallet and keeps only the real transfer", () => {
    const base = structuredClone(fixture("sol-transfer-tx.json")) as {
      transaction: { message: { instructions: unknown[] } };
    };
    base.transaction.message.instructions.push({
      program: "system",
      programId: "11111111111111111111111111111111",
      parsed: {
        type: "createAccount",
        info: {
          source: MAIN,
          newAccount: "NewAcct1111111111111111111111111111111111111",
          lamports: 2039280,
          space: 165,
          owner: "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
        },
      },
    });

    const events = solTransfers(MAIN, base as never);

    expect(events).toHaveLength(1);
    const [t] = events;
    expect(t?.kind).toBe("transfer");
    expect(t?.leg.amount.toString()).toBe("2.5");
    expect(t?.direction).toBe("out");
    expect(t?.counterparty).toBe(BOT);
    expect(events.some((e) => e.counterparty === "")).toBe(false);
  });
});
```

### src/rpc.ts:113 OptionalChaining

Test: test/rpc-malformed-system.test.ts

```diff
--- a/src/rpc.ts
+++ b/src/rpc.ts
@@ -111,5 +111,5 @@
   const out: TransferEvent[] = [];
   all.forEach((ix, n) => {
-    if (ix.program !== "system" || ix.parsed?.type !== "transfer") return;
+    if (ix.program !== "system" || ix.parsed.type !== "transfer") return;
     const info = ix.parsed.info ?? {};
     const source = String(info.source ?? "");
```

```js
import { SOL_MINT } from "@owo/core";
import { describe, expect, it } from "vitest";
import { type ParsedTransaction, solTransfers } from "../src/rpc";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BOT = "BotWa11et22222222222222222222222222222222222";

describe("SOL transfers with a malformed system instruction", () => {
  it("skips a system instruction with no parsed body and keeps the valid transfer", () => {
    const tx: ParsedTransaction = {
      blockTime: 1767348000,
      meta: { err: null },
      transaction: {
        signatures: ["sigMalformed"],
        message: {
          instructions: [
            { program: "system" },
            {
              program: "system",
              parsed: {
                type: "transfer",
                info: { source: MAIN, destination: BOT, lamports: 2_500_000_000 },
              },
            },
          ],
        },
      },
    };
    expect(() => solTransfers(MAIN, tx)).not.toThrow();
    const events = solTransfers(MAIN, tx);
    expect(events).toHaveLength(1);
    const [t] = events;
    expect(t?.id).toBe("sigMalformed:sol:1");
    expect(t?.direction).toBe("out");
    expect(t?.counterparty).toBe(BOT);
    expect(t?.leg.mint).toBe(SOL_MINT);
    expect(t?.leg.amount.toString()).toBe("2.5");
  });
});
```

### src/rpc.ts:118 ConditionalExpression

Test: test/sol-transfers.test.ts

```diff
--- a/src/rpc.ts
+++ b/src/rpc.ts
@@ -116,5 +116,5 @@
     const destination = String(info.destination ?? "");
     const lamports = D(String(info.lamports ?? "0"));
-    if (lamports.lte(0) || source === destination) return;
+    if (false) return;
     if (source !== wallet && destination !== wallet) return;
     const direction = source === wallet ? "out" : "in";
```

```js
import { describe, expect, it } from "vitest";
import { type ParsedTransaction, solTransfers } from "../src/rpc";

const WALLET = "MainWa11et1111111111111111111111111111111111";
const OTHER = "BotWa11et22222222222222222222222222222222222";
const SIG = "sigSolEdge";

function systemTransfer(source: string, destination: string, lamports: string) {
  return {
    program: "system",
    parsed: { type: "transfer", info: { source, destination, lamports } },
  };
}

function txWith(instructions: ParsedTransaction["transaction"]["message"]["instructions"]): ParsedTransaction {
  return {
    blockTime: 1767348000,
    meta: { err: null, innerInstructions: [] },
    transaction: { signatures: [SIG], message: { instructions } },
  };
}

describe("solTransfers ignores transfers that move no SOL or do not involve the wallet", () => {
  it("drops a zero-lamport transfer out of the wallet", () => {
    const tx = txWith([systemTransfer(WALLET, OTHER, "0")]);
    expect(solTransfers(WALLET, tx)).toEqual([]);
  });

  it("drops a transfer where the wallet is both source and destination", () => {
    const tx = txWith([systemTransfer(WALLET, WALLET, "1000000000")]);
    expect(solTransfers(WALLET, tx)).toEqual([]);
  });

  it("keeps a normal transfer while dropping the zero and self-transfer instructions beside it", () => {
    const tx = txWith([
      systemTransfer(WALLET, OTHER, "0"),
      systemTransfer(WALLET, WALLET, "1000000000"),
      systemTransfer(WALLET, OTHER, "2500000000"),
    ]);
    const out = solTransfers(WALLET, tx);
    expect(out).toHaveLength(1);
    const [t] = out;
    expect(t?.id).toBe(`${SIG}:sol:2`);
    expect(t?.direction).toBe("out");
    expect(t?.counterparty).toBe(OTHER);
    expect(t?.leg.amount.toString()).toBe("2.5");
  });
});
```

### src/rpc.ts:118 LogicalOperator

Test: test/sol-transfer-skips.test.ts

```diff
--- a/src/rpc.ts
+++ b/src/rpc.ts
@@ -116,5 +116,5 @@
     const destination = String(info.destination ?? "");
     const lamports = D(String(info.lamports ?? "0"));
-    if (lamports.lte(0) || source === destination) return;
+    if (lamports.lte(0) && source === destination) return;
     if (source !== wallet && destination !== wallet) return;
     const direction = source === wallet ? "out" : "in";
```

```js
import { describe, expect, it } from "vitest";
import { type ParsedTransaction, solTransfers } from "../src/rpc";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BOT = "BotWa11et22222222222222222222222222222222222";

describe("SOL transfers that must not be recorded", () => {
  it("skips a zero-lamport transfer to another address and a self-transfer of SOL", () => {
    const tx: ParsedTransaction = {
      blockTime: 1767348000,
      meta: { err: null },
      transaction: {
        signatures: ["sigSkip"],
        message: {
          instructions: [
            {
              program: "system",
              parsed: { type: "transfer", info: { source: MAIN, destination: BOT, lamports: "0" } },
            },
            {
              program: "system",
              parsed: { type: "transfer", info: { source: MAIN, destination: MAIN, lamports: "1000000" } },
            },
          ],
        },
      },
    };
    expect(solTransfers(MAIN, tx)).toEqual([]);
  });
});
```

### src/rpc.ts:118 ConditionalExpression

Test: test/rpc-self-transfer.test.ts

```diff
--- a/src/rpc.ts
+++ b/src/rpc.ts
@@ -116,5 +116,5 @@
     const destination = String(info.destination ?? "");
     const lamports = D(String(info.lamports ?? "0"));
-    if (lamports.lte(0) || source === destination) return;
+    if (lamports.lte(0) || false) return;
     if (source !== wallet && destination !== wallet) return;
     const direction = source === wallet ? "out" : "in";
```

```js
import { describe, expect, it } from "vitest";
import { type ParsedTransaction, solTransfers } from "../src/rpc";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BOT = "BotWa11et22222222222222222222222222222222222";
const SIG = "selfTransferSig";

function tx(instructions: ParsedTransaction["transaction"]["message"]["instructions"]): ParsedTransaction {
  return {
    blockTime: 1767348030,
    meta: { err: null, innerInstructions: [] },
    transaction: { signatures: [SIG], message: { instructions } },
  };
}

describe("SOL transfers from Solana RPC: self transfers", () => {
  it("produces no entry for a system transfer from the wallet to itself", () => {
    const selfTransfer = {
      program: "system",
      parsed: {
        type: "transfer",
        info: { source: MAIN, destination: MAIN, lamports: "1000000000" },
      },
    };
    expect(solTransfers(MAIN, tx([selfTransfer]))).toEqual([]);
  });

  it("still produces exactly one entry for a normal transfer from the wallet to another address", () => {
    const normal = {
      program: "system",
      parsed: {
        type: "transfer",
        info: { source: MAIN, destination: BOT, lamports: "1000000000" },
      },
    };
    const selfTransfer = {
      program: "system",
      parsed: {
        type: "transfer",
        info: { source: MAIN, destination: MAIN, lamports: "1000000000" },
      },
    };
    const moves = solTransfers(MAIN, tx([selfTransfer, normal]));
    expect(moves).toHaveLength(1);
    expect(moves[0]?.direction).toBe("out");
    expect(moves[0]?.counterparty).toBe(BOT);
    expect(moves[0]?.id).toBe(`${SIG}:sol:1`);
  });
});
```

### src/rpc.ts:119 ConditionalExpression

Test: test/rpc-sol-transfers-unrelated.test.ts

```diff
--- a/src/rpc.ts
+++ b/src/rpc.ts
@@ -117,5 +117,5 @@
     const lamports = D(String(info.lamports ?? "0"));
     if (lamports.lte(0) || source === destination) return;
-    if (source !== wallet && destination !== wallet) return;
+    if (false) return;
     const direction = source === wallet ? "out" : "in";
     out.push({
```

```js
import { describe, expect, it } from "vitest";
import { type ParsedTransaction, solTransfers } from "../src/rpc";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BOT = "BotWa11et22222222222222222222222222222222222";
const OTHER_A = "OtherA11et3333333333333333333333333333333333";
const OTHER_B = "OtherB11et4444444444444444444444444444444444";

describe("solTransfers ignores transfers that do not involve the wallet", () => {
  it("drops a system transfer between two other accounts but keeps the wallet's own transfers", () => {
    const tx: ParsedTransaction = {
      blockTime: 1767348000,
      meta: { err: null },
      transaction: {
        signatures: ["sigUnrelated"],
        message: {
          instructions: [
            {
              program: "system",
              parsed: {
                type: "transfer",
                info: { source: MAIN, destination: BOT, lamports: "2500000000" },
              },
            },
            {
              program: "system",
              parsed: {
                type: "transfer",
                info: { source: OTHER_A, destination: OTHER_B, lamports: "1000000000" },
              },
            },
            {
              program: "system",
              parsed: {
                type: "transfer",
                info: { source: BOT, destination: MAIN, lamports: "500000000" },
              },
            },
          ],
        },
      },
    };

    const moves = solTransfers(MAIN, tx);
    expect(moves.map((m) => m.direction)).toEqual(["out", "in"]);
    expect(moves.map((m) => m.counterparty)).toEqual([BOT, BOT]);
    expect(moves.every((m) => m.sig === "sigUnrelated")).toBe(true);
    expect(moves.some((m) => m.counterparty === OTHER_A || m.counterparty === OTHER_B)).toBe(false);
  });
});
```

### src/rpc.ts:122 StringLiteral

Test: test/sol-transfer-kind.test.ts

```diff
--- a/src/rpc.ts
+++ b/src/rpc.ts
@@ -120,5 +120,5 @@
     const direction = source === wallet ? "out" : "in";
     out.push({
-      kind: "transfer",
+      kind: "",
       id: `${sig}:sol:${n}`,
       wallet,
```

```js
import { describe, expect, it } from "vitest";
import { solTransfers } from "../src/rpc";
import { fixture } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";

describe("SOL transfers from Solana RPC: event kind", () => {
  it("returns every system transfer to or from the wallet as a transfer event", () => {
    const tx = fixture("sol-transfer-tx.json") as never;
    const events = solTransfers(MAIN, tx);
    expect(events.length).toBeGreaterThan(0);
    for (const e of events) {
      expect(e).toMatchObject({ kind: "transfer", wallet: MAIN });
      expect(e.kind).toBe("transfer");
    }
  });
});
```

### src/rpc.ts:123 StringLiteral

Test: test/sol-transfer-ids.test.ts

```diff
--- a/src/rpc.ts
+++ b/src/rpc.ts
@@ -121,5 +121,5 @@
     out.push({
       kind: "transfer",
-      id: `${sig}:sol:${n}`,
+      id: ``,
       wallet,
       time: tx.blockTime as number,
```

```js
import { describe, expect, it } from "vitest";
import { type ParsedTransaction, solTransfers } from "../src/rpc";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BOT = "BotWa11et22222222222222222222222222222222222";
const SIG = "sigTwoTransfers";

// Instruction 0 and instruction 2 are qualifying system transfers; instruction 1 is not, so the
// index of the second transfer is 2, not 1.
function twoTransferTx(): ParsedTransaction {
  return {
    blockTime: 1767348000,
    meta: { err: null, innerInstructions: [] },
    transaction: {
      signatures: [SIG],
      message: {
        instructions: [
          {
            program: "system",
            parsed: {
              type: "transfer",
              info: { source: MAIN, destination: BOT, lamports: "1000000000" },
            },
          },
          {
            program: "spl-token",
            parsed: { type: "transfer", info: { source: MAIN, destination: BOT, amount: "5" } },
          },
          {
            program: "system",
            parsed: {
              type: "transfer",
              info: { source: BOT, destination: MAIN, lamports: "500000000" },
            },
          },
        ],
      },
    },
  };
}

describe("SOL transfer event ids", () => {
  it("derive from the signature and the instruction index, one per transfer", () => {
    const events = solTransfers(MAIN, twoTransferTx());
    expect(events.map((e) => e.id)).toEqual([`${SIG}:sol:0`, `${SIG}:sol:2`]);
    const [first, second] = events;
    expect(first?.id).not.toBe("");
    expect(second?.id).not.toBe("");
    expect(first?.id).not.toBe(second?.id);
    expect(first?.direction).toBe("out");
    expect(second?.direction).toBe("in");
  });
});
```

### src/rpc.ts:131 StringLiteral

Test: test/rpc-sol-leg.test.ts

```diff
--- a/src/rpc.ts
+++ b/src/rpc.ts
@@ -129,5 +129,5 @@
       leg: {
         mint: SOL_MINT,
-        symbol: "SOL",
+        symbol: "",
         amount: lamports.div(1e9),
         usd: null,
```

```js
import { SOL_MINT } from "@owo/core";
import { describe, expect, it } from "vitest";
import { solTransfers } from "../src/rpc";
import { fixture } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BOT = "BotWa11et22222222222222222222222222222222222";

describe("SOL transfer leg from Solana RPC", () => {
  it("labels a system transfer leg as SOL with the native SOL mint", () => {
    const tx = fixture("sol-transfer-tx.json") as never;
    const [t] = solTransfers(MAIN, tx);
    expect(t).toBeDefined();
    expect(t?.leg.symbol).toBe("SOL");
    expect(t?.leg.mint).toBe(SOL_MINT);
    expect(t?.leg.amount.toString()).toBe("2.5");
    expect(t?.direction).toBe("out");
    expect(t?.counterparty).toBe(BOT);
  });
});
```

### src/rpc.ts:134 ObjectLiteral

Test: test/sol-transfer-price.test.ts

```diff
--- a/src/rpc.ts
+++ b/src/rpc.ts
@@ -132,5 +132,5 @@
         amount: lamports.div(1e9),
         usd: null,
-        price: { kind: "missing" },
+        price: {},
       },
     });
```

```js
import { describe, expect, it } from "vitest";
import { solTransfers } from "../src/rpc";
import { fixture } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BOT = "BotWa11et22222222222222222222222222222222222";

describe("SOL transfer legs from Solana RPC carry an explicit missing price", () => {
  it("marks the outgoing leg's price as missing", () => {
    const tx = fixture("sol-transfer-tx.json") as never;
    const [t] = solTransfers(MAIN, tx);
    expect(t?.direction).toBe("out");
    expect(t?.leg.price).toEqual({ kind: "missing" });
  });

  it("marks the incoming leg's price as missing", () => {
    const tx = fixture("sol-transfer-tx.json") as never;
    const [t] = solTransfers(BOT, tx);
    expect(t?.direction).toBe("in");
    expect(t?.leg.price).toEqual({ kind: "missing" });
  });
});
```

### src/rpc.ts:134 StringLiteral

Test: test/rpc-sol-price.test.ts

```diff
--- a/src/rpc.ts
+++ b/src/rpc.ts
@@ -132,5 +132,5 @@
         amount: lamports.div(1e9),
         usd: null,
-        price: { kind: "missing" },
+        price: { kind: "" },
       },
     });
```

```js
import { describe, expect, it } from "vitest";
import { solTransfers } from "../src/rpc";
import { fixture } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";

describe("SOL transfers from Solana RPC carry no price", () => {
  it("marks the system transfer leg's price as exactly missing", () => {
    const tx = fixture("sol-transfer-tx.json") as never;
    const [t] = solTransfers(MAIN, tx);
    expect(t).toBeDefined();
    expect(t?.leg.price).toEqual({ kind: "missing" });
    expect(t?.leg.price.kind).toBe("missing");
  });
});
```

### src/snapshot.ts:26 ConditionalExpression

Test: test/snapshot-usd.test.ts

```diff
--- a/src/snapshot.ts
+++ b/src/snapshot.ts
@@ -24,5 +24,5 @@
     ...(l as unknown as Leg),
     amount: D(String(l.amount)),
-    usd: l.usd === null || l.usd === undefined ? null : D(String(l.usd)),
+    usd: l.usd === null || false ? null : D(String(l.usd)),
   };
 }
```

```js
import { describe, expect, it } from "vitest";
import { decodeSnapshot } from "../src/snapshot";

// A swap leg as it sits in a saved snapshot: amount and usd are strings or null.
function snapshotWithLeg(leg: Record<string, unknown>): string {
  const swap = {
    kind: "swap",
    sold: { ...leg },
    bought: { mint: "So11111111111111111111111111111111111111112", amount: "2", usd: "2.5" },
  };
  return JSON.stringify({
    takenAt: "2026-12-13T15:00:00Z",
    historyFrom: "2026-03-01T00:00:00Z",
    wallets: [],
    events: [swap],
    partialSol: [],
  });
}

describe("snapshot leg usd", () => {
  it("reads a leg whose usd key is missing as usd null", () => {
    const back = decodeSnapshot(
      snapshotWithLeg({ mint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263", amount: "1500" }),
    );
    const s = back.events[0];
    if (s?.kind !== "swap") throw new Error("expected a swap");
    expect(s.sold.usd).toBeNull();
    expect(s.sold.amount.toString()).toBe("1500");
  });

  it("keeps an explicit usd null as null", () => {
    const back = decodeSnapshot(
      snapshotWithLeg({ mint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263", amount: "1500", usd: null }),
    );
    const s = back.events[0];
    if (s?.kind !== "swap") throw new Error("expected a swap");
    expect(s.sold.usd).toBeNull();
  });

  it("turns a provided usd value into a decimal", () => {
    const back = decodeSnapshot(
      snapshotWithLeg({ mint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263", amount: "1500", usd: "0.75" }),
    );
    const s = back.events[0];
    if (s?.kind !== "swap") throw new Error("expected a swap");
    expect(s.sold.usd?.toString()).toBe("0.75");
    expect(s.sold.usd?.plus(1).toString()).toBe("1.75");
  });
});
```

### src/normalize.ts:36 StringLiteral

Test: test/symbol-fallback.test.ts

```diff
--- a/src/normalize.ts
+++ b/src/normalize.ts
@@ -34,5 +34,5 @@
 function symbolOf(book: TokenBook, mint: string): string {
   if (mint === SOL_MINT) return "SOL";
-  return book.get(mint)?.symbol ?? `${mint.slice(0, 4)}…${mint.slice(-4)}`;
+  return book.get(mint)?.symbol ?? ``;
 }
 
```

```js
import { SOL_MINT } from "@owo/core";
import { describe, expect, it } from "vitest";
import type { CgTrade, CgTransfer } from "../src/coingecko";
import { tradeToSwap, transfersToEvents } from "../src/normalize";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BOT = "BotWa11et22222222222222222222222222222222222";
// A 44-character mint that is not in the token book and carries no symbol anywhere.
const UNKNOWN = "Q7rB3nW9kYtZ2mXpL5vFcH8dJ4sGaE6uT1oNiKyPbR0w";
const SHORT = `${UNKNOWN.slice(0, 4)}…${UNKNOWN.slice(-4)}`;

describe("symbol fallback for mints missing from the token book", () => {
  it("labels an unknown transfer mint with its first four and last four characters", () => {
    expect(UNKNOWN).toHaveLength(44);
    const row: CgTransfer = {
      id: "t-unknown",
      type: "transfer",
      attributes: {
        block_number: 1,
        tx_hash: "sigUnknown",
        direction: "in",
        token_address: UNKNOWN,
        amount_raw: "1000",
        amount: "1",
        block_timestamp: "2026-01-01T00:00:00Z",
        from_address: BOT,
        to_address: MAIN,
        name: null,
        symbol: null,
        decimals: null,
      },
    };
    const [e] = transfersToEvents(MAIN, [row], new Set(), new Map());
    if (e?.kind !== "transfer") throw new Error("expected a transfer");
    expect(e.leg.mint).toBe(UNKNOWN);
    expect(e.leg.symbol).toBe("Q7rB…bR0w");
    expect(e.leg.symbol).toBe(SHORT);
    expect(e.leg.symbol.length).toBeGreaterThan(0);
  });

  it("labels an unknown trade mint the same way on the swap leg", () => {
    const trade: CgTrade = {
      id: "trade-unknown",
      type: "trade",
      attributes: {
        pool_address: "PoolUnknown111111111111111111111111111111",
        block_number: 1,
        block_timestamp: "2026-01-01T00:00:00Z",
        tx_hash: "sigTradeUnknown",
        tx_from_address: MAIN,
        kind: "sell",
        from_token_address: UNKNOWN,
        to_token_address: SOL_MINT,
        from_token_amount: "5",
        to_token_amount: "1",
        price_from_in_usd: "1",
        price_to_in_usd: "5",
      },
    };
    const swap = tradeToSwap(MAIN, trade, new Map());
    expect(swap.sold.symbol).toBe("Q7rB…bR0w");
    expect(swap.sold.symbol.length).toBeGreaterThan(0);
    expect(swap.bought.symbol).toBe("SOL");
  });
});
```

### src/normalize.ts:36 MethodExpression

Test: test/symbol-fallback.test.ts

```diff
--- a/src/normalize.ts
+++ b/src/normalize.ts
@@ -34,5 +34,5 @@
 function symbolOf(book: TokenBook, mint: string): string {
   if (mint === SOL_MINT) return "SOL";
-  return book.get(mint)?.symbol ?? `${mint.slice(0, 4)}…${mint.slice(-4)}`;
+  return book.get(mint)?.symbol ?? `${mint}…${mint.slice(-4)}`;
 }
 
```

```js
import { describe, expect, it } from "vitest";
import type { CgTransfer } from "../src/coingecko";
import { walletEvents } from "../src/normalize";

const WALLET = "MainWa11et1111111111111111111111111111111111";
const OTHER = "BotWa11et22222222222222222222222222222222222";
// A mint that is not in the TokenBook and is not SOL.
const MINT = "7vfCXTJ5LwGvbTZ8dWQzWYoBPXSqBqDNLWB8u1Tr8pGp";

function transfer(): CgTransfer {
  return {
    id: "t1",
    type: "transfer",
    attributes: {
      block_number: 1,
      tx_hash: "sigUnknown",
      direction: "in",
      token_address: MINT,
      amount_raw: "5000000",
      amount: "5",
      block_timestamp: "2026-12-01T00:00:00Z",
      from_address: OTHER,
      to_address: WALLET,
      name: null,
      symbol: null,
      decimals: null,
    },
  };
}

describe("symbol for a mint missing from the token book", () => {
  it("shortens it to its first 4 and last 4 characters, never the full mint", () => {
    const events = walletEvents(WALLET, [], [transfer()], [], new Map());
    expect(events).toHaveLength(1);
    const e = events[0];
    if (e?.kind !== "transfer") throw new Error("expected a transfer");
    expect(e.leg.mint).toBe(MINT);
    expect(e.leg.symbol).toBe("7vfC…8pGp");
    expect(e.leg.symbol).not.toContain(MINT);
  });
});
```

### src/normalize.ts:36 MethodExpression

Test: test/symbol-fallback.test.ts

```diff
--- a/src/normalize.ts
+++ b/src/normalize.ts
@@ -34,5 +34,5 @@
 function symbolOf(book: TokenBook, mint: string): string {
   if (mint === SOL_MINT) return "SOL";
-  return book.get(mint)?.symbol ?? `${mint.slice(0, 4)}…${mint.slice(-4)}`;
+  return book.get(mint)?.symbol ?? `${mint.slice(0, 4)}…${mint}`;
 }
 
```

```js
import { describe, expect, it } from "vitest";
import type { CgTransfer } from "../src/coingecko";
import { type TokenBook, transfersToEvents } from "../src/normalize";

const WALLET = "MainWa11et1111111111111111111111111111111111";
const OTHER = "BotWa11et22222222222222222222222222222222222";
const MINT = "AbCdEfGh1234567890IjKlMnWxYz";

function transfer(token: string): CgTransfer {
  return {
    id: "t1",
    type: "transfer",
    attributes: {
      block_number: 1,
      tx_hash: "sigX",
      direction: "in",
      token_address: token,
      amount_raw: "5000000",
      amount: "5",
      block_timestamp: "2026-12-13T00:00:00Z",
      from_address: OTHER,
      to_address: WALLET,
      name: null,
      symbol: null,
      decimals: 6,
    },
  };
}

describe("symbol label for a mint absent from the token book", () => {
  it("labels it as the first 4 characters, an ellipsis, then the last 4 characters", () => {
    const book: TokenBook = new Map();
    const [event] = transfersToEvents(WALLET, [transfer(MINT)], new Set(), book);
    if (event?.kind !== "transfer") throw new Error("expected a transfer");
    expect(event.leg.symbol).toBe("AbCd…WxYz");
    expect(event.leg.symbol).not.toContain(MINT);
  });
});
```

### src/normalize.ts:36 UnaryOperator

Test: test/normalize-symbol.test.ts

```diff
--- a/src/normalize.ts
+++ b/src/normalize.ts
@@ -34,5 +34,5 @@
 function symbolOf(book: TokenBook, mint: string): string {
   if (mint === SOL_MINT) return "SOL";
-  return book.get(mint)?.symbol ?? `${mint.slice(0, 4)}…${mint.slice(-4)}`;
+  return book.get(mint)?.symbol ?? `${mint.slice(0, 4)}…${mint.slice(+4)}`;
 }
 
```

```js
import { SOL_MINT } from "@owo/core";
import { describe, expect, it } from "vitest";
import type { CgTrade, CgTransfer } from "../src/coingecko";
import { tradeToSwap, transfersToEvents } from "../src/normalize";

const WALLET = "MainWa11et1111111111111111111111111111111111";
// 44 characters: a distinctive 4-char head, a filler middle, and a distinctive 4-char tail.
const MINT = `Wxyz${"1".repeat(36)}Tail`;
const LABEL = "Wxyz…Tail";

describe("unknown token symbols", () => {
  it("labels a mint absent from the book as first four, ellipsis, last four", () => {
    expect(MINT).toHaveLength(44);
    const trade: CgTrade = {
      id: "t1",
      type: "trade",
      attributes: {
        pool_address: "PoolX",
        block_number: 1,
        block_timestamp: "2026-12-01T00:00:00Z",
        tx_hash: "sig1",
        tx_from_address: WALLET,
        kind: "sell",
        from_token_address: MINT,
        to_token_address: SOL_MINT,
        from_token_amount: "1000",
        to_token_amount: "1",
        price_from_in_usd: null,
        price_to_in_usd: null,
      },
    };
    const swap = tradeToSwap(WALLET, trade, new Map());
    expect(swap.sold.symbol).toBe(LABEL);
    expect(swap.sold.symbol).toHaveLength(9);
    expect(swap.sold.symbol).not.toContain("1111");
  });

  it("labels an unknown transfer token the same way", () => {
    const transfer: CgTransfer = {
      id: "x1",
      type: "transfer",
      attributes: {
        block_number: 1,
        tx_hash: "sigT",
        direction: "in",
        token_address: MINT,
        amount_raw: "5",
        amount: "5",
        block_timestamp: "2026-12-01T00:00:00Z",
        from_address: "Other1111111111111111111111111111111111111111",
        to_address: WALLET,
        name: null,
        symbol: null,
        decimals: null,
      },
    };
    const [event] = transfersToEvents(WALLET, [transfer], new Set(), new Map());
    expect(event?.leg.symbol).toBe(LABEL);
  });
});
```

### src/normalize.ts:48 LogicalOperator

Test: test/anomalous-trade.test.ts

```diff
--- a/src/normalize.ts
+++ b/src/normalize.ts
@@ -46,5 +46,5 @@
 ): Leg {
   const qty = D(amount);
-  const usable = !anomalous && priceUsd !== null && priceUsd !== "" && D(priceUsd).gte(0);
+  const usable = !anomalous || priceUsd !== null && priceUsd !== "" && D(priceUsd).gte(0);
   const price: PriceSource = usable ? { kind: "trade", ref } : { kind: "missing" };
   return {
```

```js
import { D, SOL_MINT } from "@owo/core";
import { describe, expect, it } from "vitest";
import type { CgTrade } from "../src/coingecko";
import { tradeToSwap } from "../src/normalize";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";

function trade(overrides: Partial<CgTrade["attributes"]>): CgTrade {
  return {
    id: "trade-1",
    type: "trade",
    attributes: {
      pool_address: "PoolX",
      block_number: 1,
      block_timestamp: "2026-01-02T00:00:00Z",
      tx_hash: "sigX",
      tx_from_address: MAIN,
      kind: "sell",
      from_token_address: BONK,
      to_token_address: SOL_MINT,
      from_token_amount: "1000",
      to_token_amount: "2",
      price_from_in_usd: "2.5",
      price_to_in_usd: "2.5",
      is_anomalous: false,
      ...overrides,
    },
  };
}

describe("trade legs for anomalous trades", () => {
  it("prices a normal trade from its reported USD price", () => {
    const s = tradeToSwap(MAIN, trade({}), new Map());
    expect(s.sold.price).toEqual({ kind: "trade", ref: "trade-1" });
    expect(s.sold.usd?.toString()).toBe("2500");
  });

  it("keeps no trade price for an anomalous trade even when a USD price is reported", () => {
    const s = tradeToSwap(MAIN, trade({ is_anomalous: true }), new Map());
    expect(s.sold.price).toEqual({ kind: "missing" });
    expect(s.sold.usd).toBeNull();
    expect(s.bought.price).toEqual({ kind: "missing" });
    expect(s.bought.usd).toBeNull();
  });

  it("marks a normal trade with no USD price as missing without throwing", () => {
    const s = tradeToSwap(
      MAIN,
      trade({ is_anomalous: false, price_from_in_usd: null, price_to_in_usd: null }),
      new Map(),
    );
    expect(s.sold.price).toEqual({ kind: "missing" });
    expect(s.sold.usd).toBeNull();
    expect(s.sold.amount).toEqual(D("1000"));
  });
});
```

### src/normalize.ts:48 ConditionalExpression

Test: test/null-price.test.ts

```diff
--- a/src/normalize.ts
+++ b/src/normalize.ts
@@ -46,5 +46,5 @@
 ): Leg {
   const qty = D(amount);
-  const usable = !anomalous && priceUsd !== null && priceUsd !== "" && D(priceUsd).gte(0);
+  const usable = !anomalous && true && priceUsd !== "" && D(priceUsd).gte(0);
   const price: PriceSource = usable ? { kind: "trade", ref } : { kind: "missing" };
   return {
```

```js
import { SOL_MINT } from "@owo/core";
import { describe, expect, it } from "vitest";
import type { CgTrade } from "../src/coingecko";
import { tradeToSwap } from "../src/normalize";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const UNKNOWN = "UnknownTok1111111111111111111111111111111111";

describe("trade legs without a USD price", () => {
  it("leaves a leg with a null price and no anomaly unpriced instead of throwing", () => {
    const trade: CgTrade = {
      id: "trade-null-price",
      type: "trade",
      attributes: {
        pool_address: "PoolNull111111111111111111111111111111111",
        block_number: 1,
        block_timestamp: "2026-01-01T00:00:00Z",
        tx_hash: "sigNull",
        tx_from_address: MAIN,
        kind: "sell",
        from_token_address: UNKNOWN,
        to_token_address: SOL_MINT,
        from_token_amount: "1000",
        to_token_amount: "2",
        price_from_in_usd: null,
        price_to_in_usd: "150",
        is_anomalous: false,
      },
    };

    const swap = tradeToSwap(MAIN, trade, new Map());

    expect(swap.sold.price).toEqual({ kind: "missing" });
    expect(swap.sold.usd).toBeNull();
    expect(swap.sold.amount.toString()).toBe("1000");
    // The priced side of the same trade keeps its trade price.
    expect(swap.bought.price).toEqual({ kind: "trade", ref: "trade-null-price" });
    expect(swap.bought.usd?.toString()).toBe("300");
  });
});
```

### src/normalize.ts:48 ConditionalExpression

Test: test/normalize.test.ts

```diff
--- a/src/normalize.ts
+++ b/src/normalize.ts
@@ -46,5 +46,5 @@
 ): Leg {
   const qty = D(amount);
-  const usable = !anomalous && priceUsd !== null && priceUsd !== "" && D(priceUsd).gte(0);
+  const usable = !anomalous && priceUsd !== null && true && D(priceUsd).gte(0);
   const price: PriceSource = usable ? { kind: "trade", ref } : { kind: "missing" };
   return {
```

```js
import { describe, expect, it } from "vitest";
import type { CgTrade } from "../src/coingecko";
import { tradeToSwap } from "../src/normalize";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const POOL = "PoolBonkUsdc111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

function trade(overrides: Partial<CgTrade["attributes"]>): CgTrade {
  return {
    id: "trade-1",
    type: "trade",
    attributes: {
      pool_address: POOL,
      block_number: 1,
      block_timestamp: "2026-01-02T12:00:00Z",
      tx_hash: "sigEmpty",
      tx_from_address: MAIN,
      kind: "sell",
      from_token_address: BONK,
      to_token_address: USDC,
      from_token_amount: "1000000",
      to_token_amount: "40",
      price_from_in_usd: "",
      price_to_in_usd: "1",
      is_anomalous: false,
      ...overrides,
    },
  };
}

describe("trade legs with an empty price", () => {
  it("treats an empty price string as missing, not as a zero price", () => {
    const t = trade({});
    let swap: ReturnType<typeof tradeToSwap> | undefined;
    expect(() => {
      swap = tradeToSwap(MAIN, t, new Map());
    }).not.toThrow();
    expect(swap?.sold.price).toEqual({ kind: "missing" });
    expect(swap?.sold.usd).toBeNull();
    // The other leg has a real price and keeps its trade reference.
    expect(swap?.bought.price).toEqual({ kind: "trade", ref: "trade-1" });
    expect(swap?.bought.usd?.toString()).toBe("40");
  });

  it("keeps the price missing for an empty string even when the trade is not anomalous", () => {
    const swap = tradeToSwap(MAIN, trade({ is_anomalous: false, price_from_in_usd: "" }), new Map());
    expect(swap.sold.price.kind).toBe("missing");
    expect(swap.sold.usd).toBeNull();
  });
});
```

### src/normalize.ts:48 StringLiteral

Test: test/normalize.test.ts

```diff
--- a/src/normalize.ts
+++ b/src/normalize.ts
@@ -46,5 +46,5 @@
 ): Leg {
   const qty = D(amount);
-  const usable = !anomalous && priceUsd !== null && priceUsd !== "" && D(priceUsd).gte(0);
+  const usable = !anomalous && priceUsd !== null && priceUsd !== "Stryker was here!" && D(priceUsd).gte(0);
   const price: PriceSource = usable ? { kind: "trade", ref } : { kind: "missing" };
   return {
```

```js
import { describe, expect, it } from "vitest";
import type { CgTrade } from "../src/coingecko";
import { walletEvents } from "../src/normalize";

const WALLET = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

function trade(priceFromInUsd: string | null, anomalous = false): CgTrade {
  return {
    id: "trade-1",
    type: "trade",
    attributes: {
      pool_address: "PoolX",
      block_number: 1,
      block_timestamp: "2026-01-02T00:00:00Z",
      tx_hash: "sigX",
      tx_from_address: WALLET,
      kind: "sell",
      from_token_address: BONK,
      to_token_address: USDC,
      from_token_amount: "10",
      to_token_amount: "1",
      price_from_in_usd: priceFromInUsd,
      price_to_in_usd: "1",
      is_anomalous: anomalous,
    },
  };
}

function soldLeg(priceFromInUsd: string | null, anomalous = false) {
  const events = walletEvents(WALLET, [trade(priceFromInUsd, anomalous)], [], [], new Map());
  const swap = events[0];
  if (swap?.kind !== "swap") throw new Error("expected a swap");
  return swap.sold;
}

describe("trade leg pricing", () => {
  it("treats an empty trade price as missing, without throwing", () => {
    const sold = soldLeg("");
    expect(sold.price).toEqual({ kind: "missing" });
    expect(sold.usd).toBeNull();
  });

  it("keeps the trade price for a valid positive price", () => {
    const sold = soldLeg("0.5");
    expect(sold.price).toEqual({ kind: "trade", ref: "trade-1" });
    expect(sold.usd?.toString()).toBe("5");
  });
});
```

### src/normalize.ts:62 ConditionalExpression

Test: test/anomalous-trade.test.ts

```diff
--- a/src/normalize.ts
+++ b/src/normalize.ts
@@ -60,5 +60,5 @@
 export function tradeToSwap(wallet: string, t: CgTrade, book: TokenBook): SwapEvent {
   const a = t.attributes;
-  const anomalous = a.is_anomalous === true;
+  const anomalous = false;
   return {
     kind: "swap",
```

```js
import type { SwapEvent } from "@owo/core";
import { afterEach, describe, expect, it } from "vitest";
import { type CgTrade, CoinGecko } from "../src/coingecko";
import { walletEvents } from "../src/normalize";
import { fillSwapPrices } from "../src/pricing";
import { fixture, type StandIn, standIn } from "./stand-in";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const POOL = "PoolBonkUsdc111111111111111111111111111111";
const CANDLE_MINUTE = 1767348000; // 2026-01-02T10:00:00Z, the candle in ohlcv.json
const noWait = { retries: 0, baseDelayMs: 1, sleep: async () => {} };

let server: StandIn | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

/** A sell of 1,000,000 BONK for 40 USDC whose reported trade prices ($0.5 and $1) differ from the candle ($0.00004). */
function trade(is_anomalous?: boolean): CgTrade {
  const attributes: CgTrade["attributes"] = {
    pool_address: POOL,
    pool_dex: "raydium",
    block_number: 2,
    block_timestamp: "2026-01-02T10:00:00Z",
    tx_hash: "sigX",
    tx_from_address: MAIN,
    kind: "sell",
    from_token_address: BONK,
    to_token_address: USDC,
    from_token_amount: "1000000.0",
    to_token_amount: "40.0",
    price_from_in_usd: "0.5",
    price_to_in_usd: "1.0",
    volume_in_usd: "500000.0",
  };
  if (is_anomalous !== undefined) attributes.is_anomalous = is_anomalous;
  return { id: "solana_2_sigX_0_1767348000", type: "trade", attributes };
}

function swapsOf(trades: CgTrade[]): SwapEvent[] {
  return walletEvents(MAIN, trades, [], [], new Map()).filter((e): e is SwapEvent => e.kind === "swap");
}

const candleRoute = (url: URL) =>
  url.pathname.includes("/ohlcv/minute")
    ? { json: fixture("ohlcv.json") }
    : { status: 404, json: {} };

describe("anomalous trades are priced from the pool's candle", () => {
  it("uses the candle price on both legs when a trade is flagged anomalous, even with a reported price", async () => {
    server = await standIn(candleRoute);
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    const [s] = await fillSwapPrices(cg, "solana", swapsOf([trade(true)]));

    // Sold leg: 1,000,000 BONK at the candle close of $0.00004, not the reported $0.5.
    expect(s?.sold.price).toEqual({ kind: "candle", pool: POOL, minute: CANDLE_MINUTE });
    expect(s?.sold.usd?.toString()).toBe("40");
    // Bought leg: 40 USDC also priced from the candle, not the reported $1.
    expect(s?.bought.price).toEqual({ kind: "candle", pool: POOL, minute: CANDLE_MINUTE });
    // Both legs asked the pool's candles for their own token.
    expect(server.hits.map((h) => h.query.get("token"))).toEqual([BONK, USDC]);
  });

  it("keeps the reported trade price on a trade not flagged anomalous", async () => {
    server = await standIn(candleRoute);
    const cg = new CoinGecko({ apiKey: "k", plan: "pro", baseUrl: server.url, retry: noWait });
    for (const flag of [false, undefined]) {
      const [s] = await fillSwapPrices(cg, "solana", swapsOf([trade(flag)]));
      expect(s?.sold.price).toEqual({ kind: "trade", ref: "solana_2_sigX_0_1767348000" });
      expect(s?.sold.usd?.toString()).toBe("500000");
      expect(s?.bought.price.kind).toBe("trade");
      expect(s?.bought.usd?.toString()).toBe("40");
    }
    // Priced from the trade itself, so no candle was requested.
    expect(server.hits).toHaveLength(0);
  });
});
```

### src/normalize.ts:77 ConditionalExpression

Test: test/transfer-amount.test.ts

```diff
--- a/src/normalize.ts
+++ b/src/normalize.ts
@@ -75,5 +75,5 @@
 function transferAmount(t: CgTransfer): Decimal {
   const a = t.attributes;
-  if (a.amount !== null) return D(a.amount);
+  if (false) return D(a.amount);
   return D(a.amount_raw).div(D(10).pow(a.decimals ?? 0));
 }
```

```js
import { describe, expect, it } from "vitest";
import type { CgTransfer } from "../src/coingecko";
import { transfersToEvents } from "../src/normalize";

const WALLET = "MainWa11et1111111111111111111111111111111111";
const OTHER = "BotWa11et22222222222222222222222222222222222";
const MINT = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";

function row(attributes: Partial<CgTransfer["attributes"]>): CgTransfer {
  return {
    id: "transfer-1",
    type: "transfer",
    attributes: {
      block_number: 1,
      tx_hash: "sigT",
      direction: "in",
      token_address: MINT,
      amount_raw: "999",
      amount: null,
      block_timestamp: "2026-01-02T03:04:05Z",
      from_address: OTHER,
      to_address: WALLET,
      name: "Token",
      symbol: "TKN",
      decimals: 3,
      ...attributes,
    },
  };
}

describe("transfer amount", () => {
  it("uses the explicit amount when it is present, even if amount_raw disagrees", () => {
    const events = transfersToEvents(WALLET, [row({ amount: "1.5", amount_raw: "999", decimals: 3 })], new Set(), new Map());
    expect(events).toHaveLength(1);
    const e = events[0];
    if (e?.kind !== "transfer") throw new Error("expected a transfer");
    expect(e.leg.amount.toString()).toBe("1.5");
  });

  it("derives the amount from amount_raw and decimals when amount is null", () => {
    const events = transfersToEvents(WALLET, [row({ amount: null, amount_raw: "1500", decimals: 3 })], new Set(), new Map());
    expect(events).toHaveLength(1);
    const e = events[0];
    if (e?.kind !== "transfer") throw new Error("expected a transfer");
    expect(e.leg.amount.toString()).toBe("1.5");
  });
});
```

### src/normalize.ts:99 ConditionalExpression

Test: test/transfers-self-counterparty.test.ts

```diff
--- a/src/normalize.ts
+++ b/src/normalize.ts
@@ -97,5 +97,5 @@
     const a = t.attributes;
     const counterparty = a.direction === "out" ? a.to_address : a.from_address;
-    if (swapSigs.has(a.tx_hash) && !(counterparty !== wallet && group.has(counterparty))) continue;
+    if (swapSigs.has(a.tx_hash) && !(true && group.has(counterparty))) continue;
     const qty = transferAmount(t);
     if (qty.lte(0)) continue;
```

```js
import { describe, expect, it } from "vitest";
import type { CgTransfer } from "../src/coingecko";
import { transfersToEvents } from "../src/normalize";

const WALLET = "WalletSelf111111111111111111111111111111111";
const OTHER = "WalletPeer22222222222222222222222222222222222";
const OUTSIDE = "Outsider333333333333333333333333333333333333";
const MINT = "TokenMint444444444444444444444444444444444444";
const SWAP_SIG = "swapSig";

function transfer(
  id: string,
  direction: "in" | "out",
  counterparty: string,
  txHash: string = SWAP_SIG,
): CgTransfer {
  return {
    id,
    type: "transfer",
    attributes: {
      block_number: 1,
      tx_hash: txHash,
      direction,
      token_address: MINT,
      amount_raw: "1000",
      amount: "1",
      block_timestamp: "2026-12-13T10:00:00Z",
      from_address: direction === "in" ? counterparty : WALLET,
      to_address: direction === "out" ? counterparty : WALLET,
      name: null,
      symbol: "TKN",
      decimals: 3,
    },
  };
}

describe("transfers inside a swap's own transaction", () => {
  it("drops a transfer whose counterparty is the wallet itself when the wallet is in the group", () => {
    const group = new Set([WALLET, OTHER]);
    const self = transfer("self-out", "out", WALLET);
    expect(transfersToEvents(WALLET, [self], new Set([SWAP_SIG]), new Map(), group)).toEqual([]);

    const selfIn = transfer("self-in", "in", WALLET);
    expect(transfersToEvents(WALLET, [selfIn], new Set([SWAP_SIG]), new Map(), group)).toEqual([]);
  });

  it("keeps a transfer to another group member inside a swap's transaction", () => {
    const group = new Set([WALLET, OTHER]);
    const moves = transfersToEvents(
      WALLET,
      [transfer("to-peer", "out", OTHER)],
      new Set([SWAP_SIG]),
      new Map(),
      group,
    );
    expect(moves).toHaveLength(1);
    expect(moves[0]?.counterparty).toBe(OTHER);
    expect(moves[0]?.sig).toBe(SWAP_SIG);
  });

  it("drops a transfer to an outside address inside a swap's transaction", () => {
    const group = new Set([WALLET, OTHER]);
    const moves = transfersToEvents(
      WALLET,
      [transfer("to-outside", "out", OUTSIDE)],
      new Set([SWAP_SIG]),
      new Map(),
      group,
    );
    expect(moves).toEqual([]);
  });

  it("keeps a self-counterparty transfer when its transaction is not a swap", () => {
    const group = new Set([WALLET]);
    const moves = transfersToEvents(
      WALLET,
      [transfer("self-plain", "out", WALLET, "otherSig")],
      new Set([SWAP_SIG]),
      new Map(),
      group,
    );
    expect(moves).toHaveLength(1);
  });
});
```

### src/normalize.ts:101 ConditionalExpression

Test: test/normalize-zero-amount.test.ts

```diff
--- a/src/normalize.ts
+++ b/src/normalize.ts
@@ -99,5 +99,5 @@
     if (swapSigs.has(a.tx_hash) && !(counterparty !== wallet && group.has(counterparty))) continue;
     const qty = transferAmount(t);
-    if (qty.lte(0)) continue;
+    if (false) continue;
     const mint = mintOf(a.token_address);
     out.push({
```

```js
import { describe, expect, it } from "vitest";
import type { CgTransfer } from "../src/coingecko";
import { walletEvents } from "../src/normalize";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BOT = "BotWa11et22222222222222222222222222222222222";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

function row(id: string, amount: string, amountRaw: string): CgTransfer {
  return {
    id,
    type: "transfer",
    attributes: {
      tx_hash: `sig-${id}`,
      block_timestamp: "2026-12-01T00:00:00Z",
      direction: "out",
      from_address: MAIN,
      to_address: BOT,
      token_address: USDC,
      symbol: "USDC",
      decimals: 6,
      amount,
      amount_raw: amountRaw,
    },
  } as unknown as CgTransfer;
}

describe("transfers with no value", () => {
  it("drops a zero-amount transfer and keeps the normal one", () => {
    const transfers = [row("zero", "0", "0"), row("normal", "2", "2000000")];
    const events = walletEvents(MAIN, [], transfers, [], new Map());
    expect(events.map((e) => e.id)).toEqual(["normal"]);
    const [only] = events;
    if (only?.kind !== "transfer") throw new Error("expected a transfer");
    expect(only.leg.amount.toString()).toBe("2");
  });

  it("drops a zero amount read from amount_raw when amount is null", () => {
    const transfers = [row("zero-raw", null as never, "0"), row("normal", "2", "2000000")];
    const events = walletEvents(MAIN, [], transfers, [], new Map());
    expect(events.map((e) => e.id)).toEqual(["normal"]);
  });

  it("drops a negative-amount transfer and keeps the normal one", () => {
    const transfers = [row("negative", "-1", "-1000000"), row("normal", "2", "2000000")];
    const events = walletEvents(MAIN, [], transfers, [], new Map());
    expect(events.map((e) => e.id)).toEqual(["normal"]);
  });
});
```

### src/normalize.ts:116 ObjectLiteral

Test: test/normalize.test.ts

```diff
--- a/src/normalize.ts
+++ b/src/normalize.ts
@@ -114,5 +114,5 @@
         amount: qty,
         usd: null,
-        price: { kind: "missing" },
+        price: {},
       },
     });
```

```js
import { describe, expect, it } from "vitest";
import type { CgTransfer } from "../src/coingecko";
import { transfersToEvents } from "../src/normalize";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const OTHER = "OtherWa11et333333333333333333333333333333333";
const TOKEN = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";

describe("transfersToEvents", () => {
  it("emits a transfer outside any swap with no price, so the leg reads as missing", () => {
    const row: CgTransfer = {
      id: "t1",
      type: "transfer",
      attributes: {
        block_number: 1,
        tx_hash: "sigPlainTransfer",
        direction: "in",
        token_address: TOKEN,
        amount_raw: "5000000",
        amount: "5",
        block_timestamp: "2026-12-01T00:00:00Z",
        from_address: OTHER,
        to_address: MAIN,
        name: "Bonk",
        symbol: "BONK",
        decimals: 6,
      },
    };
    const [event] = transfersToEvents(MAIN, [row], new Set(), new Map());
    expect(event).toBeDefined();
    if (event?.kind !== "transfer") throw new Error("expected a transfer");
    expect(event.leg.amount.toString()).toBe("5");
    expect(event.leg.usd).toBeNull();
    expect(event.leg.price).toEqual({ kind: "missing" });
  });
});
```

### src/normalize.ts:116 StringLiteral

Test: test/transfer-missing-price.test.ts

```diff
--- a/src/normalize.ts
+++ b/src/normalize.ts
@@ -114,5 +114,5 @@
         amount: qty,
         usd: null,
-        price: { kind: "missing" },
+        price: { kind: "" },
       },
     });
```

```js
import { describe, expect, it } from "vitest";
import type { CgTransfer } from "../src/coingecko";
import { transfersToEvents } from "../src/normalize";

const WALLET = "MainWa11et1111111111111111111111111111111111";
const OTHER = "BotWa11et22222222222222222222222222222222222";
const TOKEN = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";

// A plain token transfer that is not part of any swap in its transaction.
const plainTransfer: CgTransfer = {
  id: "plain-1",
  type: "transfer",
  attributes: {
    block_number: 1,
    tx_hash: "plainSig",
    direction: "in",
    token_address: TOKEN,
    amount_raw: "5000000",
    amount: "5",
    block_timestamp: "2026-01-01T00:00:00Z",
    from_address: OTHER,
    to_address: WALLET,
    name: null,
    symbol: "BONK",
    decimals: 6,
  },
};

describe("plain transfers carry an explicit missing price", () => {
  it("gives a transfer with no swap in its transaction a price of exactly { kind: \"missing\" }", () => {
    const events = transfersToEvents(WALLET, [plainTransfer], new Set(), new Map());
    expect(events).toHaveLength(1);
    const e = events[0];
    expect(e?.leg.price).toStrictEqual({ kind: "missing" });
    expect(e?.leg.usd).toBeNull();
    expect(e?.counterparty).toBe(OTHER);
    expect(e?.direction).toBe("in");
  });
});
```

### src/normalize.ts:127 ConditionalExpression

Test: test/learn-tokens.test.ts

```diff
--- a/src/normalize.ts
+++ b/src/normalize.ts
@@ -125,5 +125,5 @@
   for (const t of transfers) {
     const a = t.attributes;
-    if (a.token_address === NATIVE_SOL) continue;
+    if (false) continue;
     if (a.symbol && !book.has(a.token_address))
       book.set(a.token_address, { symbol: a.symbol, decimals: a.decimals });
```

```js
import { describe, expect, it } from "vitest";
import type { CgTransfer } from "../src/coingecko";
import { learnTokens, NATIVE_SOL, type TokenBook } from "../src/normalize";

const ME = "D1jViQ9EoaAF84hkwjsF8cGNPzKawh65Wzqr8panBFJM";
const OTHER = "2ugbZwoLP5tQdg8vPxDM8xEAg4wLXW5RJ2dvZUGNBALU";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";

function transfer(token_address: string, symbol: string | null, decimals: number | null, i = 0): CgTransfer {
  return {
    id: `t${i}`,
    type: "transfer",
    attributes: {
      block_number: 1,
      tx_hash: `sig${i}`,
      direction: "in",
      token_address,
      amount_raw: "1000",
      amount: null,
      block_timestamp: "2026-12-13T00:00:00Z",
      from_address: OTHER,
      to_address: ME,
      name: symbol,
      symbol,
      decimals,
    },
  };
}

describe("learnTokens", () => {
  it("never records the native SOL System program id, even when the row carries a symbol", () => {
    const book: TokenBook = new Map();
    learnTokens([transfer(NATIVE_SOL, "SOL", 9)], book);
    expect(book.has(NATIVE_SOL)).toBe(false);
    expect(book.size).toBe(0);
  });

  it("records a non-native transfer that carries a symbol", () => {
    const book: TokenBook = new Map();
    learnTokens([transfer(NATIVE_SOL, "SOL", 9, 1), transfer(BONK, "Bonk", 5, 2)], book);
    expect(book.size).toBe(1);
    expect(book.get(BONK)).toEqual({ symbol: "Bonk", decimals: 5 });
    expect(book.has(NATIVE_SOL)).toBe(false);
  });
});
```

### src/normalize.ts:128 ConditionalExpression

Test: test/learn-tokens.test.ts

```diff
--- a/src/normalize.ts
+++ b/src/normalize.ts
@@ -126,5 +126,5 @@
     const a = t.attributes;
     if (a.token_address === NATIVE_SOL) continue;
-    if (a.symbol && !book.has(a.token_address))
+    if (true)
       book.set(a.token_address, { symbol: a.symbol, decimals: a.decimals });
   }
```

```js
import { describe, expect, it } from "vitest";
import type { CgTransfer } from "../src/coingecko";
import { learnTokens, NATIVE_SOL, type TokenBook } from "../src/normalize";

const TOKEN_X = "XToken111111111111111111111111111111111111111";
const TOKEN_Y = "YToken111111111111111111111111111111111111111";

function transfer(token: string, symbol: string | null, decimals: number | null): CgTransfer {
  return {
    id: `t-${token}-${symbol}`,
    type: "transfer",
    attributes: {
      token_address: token,
      symbol,
      decimals,
      amount: "1",
      amount_raw: "1000000",
      direction: "in",
      from_address: "Someone1111111111111111111111111111111111111",
      to_address: "MainWa11et1111111111111111111111111111111111",
      tx_hash: "sigLearn",
      block_timestamp: "2026-12-01T00:00:00Z",
    },
  } as unknown as CgTransfer;
}

describe("learnTokens", () => {
  it("keeps the first symbol and decimals learned for a token", () => {
    const book: TokenBook = new Map();
    learnTokens([transfer(TOKEN_X, "AAA", 6), transfer(TOKEN_X, "BBB", 9)], book);
    expect(book.get(TOKEN_X)).toEqual({ symbol: "AAA", decimals: 6 });
  });

  it("does not record a token whose transfer carries no symbol", () => {
    const book: TokenBook = new Map();
    learnTokens([transfer(TOKEN_Y, null, 6)], book);
    expect(book.has(TOKEN_Y)).toBe(false);
  });

  it("does not let a later nameless transfer be ignored in favour of a named one", () => {
    const book: TokenBook = new Map();
    learnTokens([transfer(TOKEN_Y, null, 6), transfer(TOKEN_Y, "YYY", 6)], book);
    expect(book.get(TOKEN_Y)).toEqual({ symbol: "YYY", decimals: 6 });
  });

  it("skips native SOL under the System program id", () => {
    const book: TokenBook = new Map();
    learnTokens([transfer(NATIVE_SOL, "SOL", 9)], book);
    expect(book.has(NATIVE_SOL)).toBe(false);
  });
});
```

### src/normalize.ts:128 LogicalOperator

Test: test/learn-tokens.test.ts

```diff
--- a/src/normalize.ts
+++ b/src/normalize.ts
@@ -126,5 +126,5 @@
     const a = t.attributes;
     if (a.token_address === NATIVE_SOL) continue;
-    if (a.symbol && !book.has(a.token_address))
+    if (a.symbol || !book.has(a.token_address))
       book.set(a.token_address, { symbol: a.symbol, decimals: a.decimals });
   }
```

```js
import { describe, expect, it } from "vitest";
import type { CgTransfer } from "../src/coingecko";
import { learnTokens, NATIVE_SOL, type TokenBook } from "../src/normalize";

const TOKEN = "TokenMint1111111111111111111111111111111111";

function transfer(token_address: string, symbol: string | null, decimals: number | null, id = "t"): CgTransfer {
  return {
    id,
    type: "transfer",
    attributes: {
      block_number: 1,
      tx_hash: `sig-${id}`,
      direction: "in",
      token_address,
      amount_raw: "1000000",
      amount: null,
      block_timestamp: "2026-12-13T00:00:00Z",
      from_address: "Other",
      to_address: "Me",
      name: null,
      symbol,
      decimals,
    },
  };
}

describe("learnTokens", () => {
  it("does not record a token whose transfer row carries no symbol", () => {
    const book: TokenBook = new Map();
    learnTokens([transfer(TOKEN, null, 6, "a"), transfer(TOKEN, "", 6, "b")], book);
    expect(book.has(TOKEN)).toBe(false);
    expect(book.size).toBe(0);
  });

  it("keeps the first symbol and decimals seen for a token and ignores later rows", () => {
    const book: TokenBook = new Map();
    learnTokens([transfer(TOKEN, "AAA", 6, "1"), transfer(TOKEN, "BBB", 9, "2")], book);
    expect(book.get(TOKEN)).toEqual({ symbol: "AAA", decimals: 6 });
  });

  it("adds no entry for native SOL", () => {
    const book: TokenBook = new Map();
    learnTokens([transfer(NATIVE_SOL, "SOL", 9)], book);
    expect(book.has(NATIVE_SOL)).toBe(false);
    expect(book.size).toBe(0);
  });
});
```

### src/normalize.ts:146 MethodExpression

Test: test/trade-ownership.test.ts

```diff
--- a/src/normalize.ts
+++ b/src/normalize.ts
@@ -144,6 +144,5 @@
 ): ChainEvent[] {
   learnTokens(transfers, book);
-  const swaps = trades
-    .filter((t) => t.attributes.tx_from_address === wallet)
+  const swaps = trades
     .map((t) => tradeToSwap(wallet, t, book));
   const sigs = new Set(swaps.map((s) => s.sig));
```

```js
import { afterEach, describe, expect, it } from "vitest";
import type { CgTrade, CgTransfer } from "../src/coingecko";
import { walletEvents } from "../src/normalize";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const OTHER = "OtherWa11et333333333333333333333333333333333";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const TIME = "2026-12-13T10:00:00Z";

function trade(id: string, sig: string, sender: string): CgTrade {
  return {
    id,
    type: "trade",
    attributes: {
      block_timestamp: TIME,
      tx_hash: sig,
      tx_from_address: sender,
      pool_address: "PoolX",
      from_token_address: USDC,
      from_token_amount: "100",
      price_from_in_usd: "1",
      to_token_address: BONK,
      to_token_amount: "4000000",
      price_to_in_usd: "0.000025",
      is_anomalous: false,
    },
  } as unknown as CgTrade;
}

function transfer(id: string, sig: string, wallet: string): CgTransfer {
  return {
    id,
    type: "transfer",
    attributes: {
      block_timestamp: TIME,
      tx_hash: sig,
      direction: "out",
      from_address: wallet,
      to_address: "Recipient1111111111111111111111111111111111",
      token_address: BONK,
      symbol: "Bonk",
      decimals: 5,
      amount: "5",
      amount_raw: "500000",
    },
  } as unknown as CgTransfer;
}

describe("trades belonging to another sender", () => {
  it("makes a swap only from the wallet's own trades, and keeps moves for the other sender's signature", () => {
    const mine = trade("trade-main", "sigMain", MAIN);
    const theirs = trade("trade-other", "sigOther", OTHER);
    // A transfer in the other sender's transaction is not part of a swap of this wallet.
    const otherMove = transfer("xfer-other", "sigOther", OTHER);

    const events = walletEvents(MAIN, [mine, theirs], [otherMove], [], new Map());

    const swaps = events.filter((e) => e.kind === "swap");
    expect(swaps).toHaveLength(1);
    expect(swaps[0]?.sig).toBe("sigMain");
    expect(swaps[0]?.wallet).toBe(MAIN);
    expect(swaps.some((s) => s.sig === "sigOther")).toBe(false);

    const moves = events.filter((e) => e.kind === "transfer");
    expect(moves.map((m) => m.sig)).toEqual(["sigOther"]);
  });
});
```

### src/normalize.ts:147 ConditionalExpression

Test: test/normalize-initiator.test.ts

```diff
--- a/src/normalize.ts
+++ b/src/normalize.ts
@@ -145,5 +145,5 @@
   learnTokens(transfers, book);
   const swaps = trades
-    .filter((t) => t.attributes.tx_from_address === wallet)
+    .filter((t) => true)
     .map((t) => tradeToSwap(wallet, t, book));
   const sigs = new Set(swaps.map((s) => s.sig));
```

```js
import { describe, expect, it } from "vitest";
import type { CgTrade } from "../src/coingecko";
import { walletEvents } from "../src/normalize";

const WALLET = "MainWa11et1111111111111111111111111111111111";
const OTHER = "OtherWa11et2222222222222222222222222222222222";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";

function trade(id: string, sig: string, initiator: string): CgTrade {
  return {
    id,
    type: "trade",
    attributes: {
      pool_address: "PoolX",
      block_number: 1,
      block_timestamp: "2026-01-02T00:00:00Z",
      tx_hash: sig,
      tx_from_address: initiator,
      kind: "buy",
      from_token_address: USDC,
      to_token_address: BONK,
      from_token_amount: "100",
      to_token_amount: "4000000",
      price_from_in_usd: "1",
      price_to_in_usd: "0.000025",
    },
  };
}

describe("walletEvents only counts trades the wallet initiated", () => {
  it("drops a trade whose tx_from_address is another wallet and keeps the wallet's own", () => {
    const trades = [trade("t-own", "sigOwn", WALLET), trade("t-other", "sigOther", OTHER)];
    const events = walletEvents(WALLET, trades, [], [], new Map());
    const swaps = events.filter((e) => e.kind === "swap");

    expect(swaps).toHaveLength(1);
    expect(swaps.map((s) => s.sig)).toEqual(["sigOwn"]);
    expect(swaps.some((s) => s.sig === "sigOther")).toBe(false);
  });
});
```

### src/normalize.ts:152 MethodExpression

Test: test/sol-extra-dedupe.test.ts

```diff
--- a/src/normalize.ts
+++ b/src/normalize.ts
@@ -150,5 +150,5 @@
   const moves = transfersToEvents(wallet, transfers, sigs, book, group);
   // SOL moves read from RPC are kept only for transactions CoinGecko did not already return SOL for.
-  const solSigs = new Set(moves.filter((m) => m.leg.mint === SOL_MINT).map((m) => m.sig));
+  const solSigs = new Set(moves.map((m) => m.sig));
   return [
     ...swaps,
```

```js
import { D, SOL_MINT, type TransferEvent } from "@owo/core";
import { describe, expect, it } from "vitest";
import type { CgTransfer } from "../src/coingecko";
import { walletEvents } from "../src/normalize";

const WALLET = "MainWa11et1111111111111111111111111111111111";
const OTHER = "OtherWa11et222222222222222222222222222222222";
const TOKEN = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";

function tokenTransfer(sig: string): CgTransfer {
  return {
    id: `${sig}:tok:0`,
    type: "transfer",
    attributes: {
      block_number: 1,
      tx_hash: sig,
      direction: "out",
      token_address: TOKEN,
      amount_raw: "5000000",
      amount: "5",
      block_timestamp: "2026-12-13T10:00:00Z",
      from_address: WALLET,
      to_address: OTHER,
      name: "Bonk",
      symbol: "BONK",
      decimals: 6,
    },
  };
}

function rpcSolEvent(sig: string): TransferEvent {
  return {
    kind: "transfer",
    id: `${sig}:sol:0`,
    wallet: WALLET,
    time: 1785356261,
    sig,
    direction: "out",
    counterparty: OTHER,
    leg: {
      mint: SOL_MINT,
      symbol: "SOL",
      amount: D("0.5"),
      usd: null,
      price: { kind: "missing" },
    },
  };
}

describe("SOL moves from RPC against CoinGecko transfers", () => {
  it("keeps an RPC SOL move when its signature only has a non-SOL CoinGecko transfer", () => {
    const sig = "sigNonSolOnly";
    const events = walletEvents(WALLET, [], [tokenTransfer(sig)], [rpcSolEvent(sig)], new Map());
    const sol = events.filter((e) => e.kind === "transfer" && e.leg.mint === SOL_MINT);
    expect(sol).toHaveLength(1);
    expect(sol[0]?.sig).toBe(sig);
    expect(events.filter((e) => e.kind === "transfer" && e.leg.mint !== SOL_MINT)).toHaveLength(1);
  });

  it("drops an RPC SOL move when CoinGecko already returned SOL for the same signature", () => {
    const sig = "sigWithSol";
    const solRow: CgTransfer = {
      ...tokenTransfer(sig),
      id: `${sig}:sol:cg`,
      attributes: {
        ...tokenTransfer(sig).attributes,
        token_address: SOL_MINT,
        amount_raw: "500000000",
        amount: "0.5",
        decimals: 9,
        symbol: "SOL",
      },
    };
    const events = walletEvents(WALLET, [], [solRow], [rpcSolEvent(sig)], new Map());
    const sol = events.filter((e) => e.kind === "transfer" && e.leg.mint === SOL_MINT);
    expect(sol).toHaveLength(1);
    expect(sol[0]?.id).toBe(`${sig}:sol:cg`);
  });
});
```

### src/normalize.ts:152 ConditionalExpression

Test: test/sol-extra.test.ts

```diff
--- a/src/normalize.ts
+++ b/src/normalize.ts
@@ -150,5 +150,5 @@
   const moves = transfersToEvents(wallet, transfers, sigs, book, group);
   // SOL moves read from RPC are kept only for transactions CoinGecko did not already return SOL for.
-  const solSigs = new Set(moves.filter((m) => m.leg.mint === SOL_MINT).map((m) => m.sig));
+  const solSigs = new Set(moves.filter((m) => true).map((m) => m.sig));
   return [
     ...swaps,
```

```js
import { D, SOL_MINT, type TransferEvent } from "@owo/core";
import { describe, expect, it } from "vitest";
import { walletEvents } from "../src/normalize";

const WALLET = "MainWa11et1111111111111111111111111111111111";
const OTHER = "OtherWa11et33333333333333333333333333333333333";
const TOKEN = "TokenMint4444444444444444444444444444444444444";
const SIG = "sigX";

describe("RPC SOL moves for a transaction CoinGecko only reported a non-SOL token for", () => {
  it("keeps the RPC SOL move when the same signature has no SOL transfer and no trade", () => {
    // A non-SOL token transfer under SIG X; no trade exists for SIG X.
    const transfers = [
      {
        id: "tok-x",
        attributes: {
          tx_hash: SIG,
          direction: "in",
          from_address: OTHER,
          to_address: WALLET,
          token_address: TOKEN,
          symbol: "TKN",
          decimals: 6,
          amount: "1",
          amount_raw: "1000000",
          block_timestamp: "2026-12-01T00:00:00Z",
        },
      },
    ] as never;
    // An extra SOL move read from RPC under the same signature.
    const solExtra: TransferEvent = {
      kind: "transfer",
      id: "sol-x",
      wallet: WALLET,
      time: Date.parse("2026-12-01T00:00:00Z") / 1000,
      sig: SIG,
      direction: "in",
      counterparty: OTHER,
      leg: { mint: SOL_MINT, symbol: "SOL", amount: D("0.5"), usd: null, price: { kind: "missing" } },
    };

    const events = walletEvents(WALLET, [], transfers, [solExtra], new Map());

    expect(events.map((e) => e.id)).toContain("tok-x");
    const kept = events.find((e) => e.id === "sol-x");
    expect(kept).toBeDefined();
    expect(kept?.kind === "transfer" && kept.leg.mint).toBe(SOL_MINT);
  });
});
```

### src/normalize.ts:158 ConditionalExpression

Test: test/extra-events.test.ts

```diff
--- a/src/normalize.ts
+++ b/src/normalize.ts
@@ -156,5 +156,5 @@
     ...extra.filter(
       (e) =>
-        (!sigs.has(e.sig) || group.has(e.counterparty)) && !(e.leg.mint === SOL_MINT && solSigs.has(e.sig)),
+        (true) && !(e.leg.mint === SOL_MINT && solSigs.has(e.sig)),
     ),
   ];
```

```js
import { D, type TransferEvent } from "@owo/core";
import { describe, expect, it } from "vitest";
import type { CgTrade } from "../src/coingecko";
import { walletEvents } from "../src/normalize";

const MAIN = "MainWa11et1111111111111111111111111111111111";
const BOT = "BotWa11et22222222222222222222222222222222222";
const STRANGER = "Stranger33333333333333333333333333333333333";
const OTHER_MINT = "OtherMint4444444444444444444444444444444444";
const S = "sigS";

const trade: CgTrade = {
  id: "trade-S",
  type: "trade",
  attributes: {
    pool_address: "PoolS",
    block_number: 1,
    block_timestamp: "2026-12-13T10:00:00Z",
    tx_hash: S,
    tx_from_address: MAIN,
    kind: "buy",
    from_token_address: "UsdcMint",
    to_token_address: "BonkMint",
    from_token_amount: "100",
    to_token_amount: "4000000",
    price_from_in_usd: "1",
    price_to_in_usd: "0.000025",
  },
};

function extra(counterparty: string): TransferEvent {
  return {
    kind: "transfer",
    id: `${S}:extra:0`,
    wallet: MAIN,
    time: 1786616400,
    sig: S,
    direction: "out",
    counterparty,
    leg: {
      mint: OTHER_MINT,
      symbol: "OTHR",
      amount: D("5"),
      usd: null,
      price: { kind: "missing" },
    },
  };
}

describe("extra transfers that share a swap's signature", () => {
  it("drops an extra transfer to a wallet outside the group", () => {
    const group = new Set([MAIN, BOT]);
    const events = walletEvents(MAIN, [trade], [], [extra(STRANGER)], new Map(), group);
    expect(events.map((e) => e.kind)).toEqual(["swap"]);
    expect(events.filter((e) => e.sig === S)).toHaveLength(1);
  });

  it("keeps an extra transfer whose counterparty is in the group", () => {
    const group = new Set([MAIN, BOT]);
    const kept = extra(BOT);
    const events = walletEvents(MAIN, [trade], [], [kept], new Map(), group);
    expect(events).toHaveLength(2);
    expect(events).toContainEqual(kept);
  });
});
```

### src/normalize.ts:158 ConditionalExpression

Test: test/sol-duplicate-filter.test.ts

```diff
--- a/src/normalize.ts
+++ b/src/normalize.ts
@@ -156,5 +156,5 @@
     ...extra.filter(
       (e) =>
-        (!sigs.has(e.sig) || group.has(e.counterparty)) && !(e.leg.mint === SOL_MINT && solSigs.has(e.sig)),
+        (!sigs.has(e.sig) || group.has(e.counterparty)) && !(true && solSigs.has(e.sig)),
     ),
   ];
```

```js
import { D, SOL_MINT, type TransferEvent } from "@owo/core";
import { describe, expect, it } from "vitest";
import type { CgTransfer } from "../src/coingecko";
import { NATIVE_SOL, walletEvents } from "../src/normalize";

const ME = "D1jViQ9EoaAF84hkwjsF8cGNPzKawh65Wzqr8panBFJM";
const OTHER = "2ugbZwoLP5tQdg8vPxDM8xEAg4wLXW5RJ2dvZUGNBALU";
const OUTSIDE = "OutsideWa11et333333333333333333333333333333";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const SIG = "sigX";

describe("RPC SOL duplicate filter", () => {
  it("removes only the SOL RPC duplicate and keeps a same-signature token event", () => {
    // CoinGecko returned a native SOL move for SIG; there is no trade for SIG.
    const transfers: CgTransfer[] = [
      {
        id: "cg-sol-1",
        type: "transfer",
        attributes: {
          block_number: 1,
          tx_hash: SIG,
          direction: "out",
          token_address: NATIVE_SOL,
          amount_raw: "500000000",
          amount: "0.5",
          block_timestamp: "2026-12-13T10:00:00Z",
          from_address: ME,
          to_address: OTHER,
          name: null,
          symbol: null,
          decimals: 9,
        },
      },
    ];
    const sol = (id: string, sig: string): TransferEvent => ({
      kind: "transfer",
      id,
      wallet: ME,
      time: 1786183200,
      sig,
      direction: "out",
      counterparty: OTHER,
      leg: { mint: SOL_MINT, symbol: "SOL", amount: D("0.5"), usd: null, price: { kind: "missing" } },
    });
    // The RPC read repeats the SOL move for SIG (duplicate, must go) ...
    const rpcSolDuplicate = sol(`${SIG}:sol:0`, SIG);
    // ... and reads a USDC leg in the same transaction, to a wallet outside the group (must stay).
    const usdcLeg: TransferEvent = {
      kind: "transfer",
      id: `${SIG}:usdc:1`,
      wallet: ME,
      time: 1786183200,
      sig: SIG,
      direction: "in",
      counterparty: OUTSIDE,
      leg: { mint: USDC, symbol: "USDC", amount: D("25"), usd: null, price: { kind: "missing" } },
    };
    // An unrelated SOL RPC move for another signature is kept too.
    const otherSol = sol("otherSig:sol:0", "otherSig");

    const events = walletEvents(ME, [], transfers, [rpcSolDuplicate, usdcLeg, otherSol], new Map());
    const ids = events.map((e) => e.id);

    expect(ids).toContain(`${SIG}:usdc:1`);
    expect(ids).toContain("otherSig:sol:0");
    expect(ids).not.toContain(`${SIG}:sol:0`);
    expect(events.filter((e) => e.sig === SIG && e.kind === "transfer" && e.leg.mint === SOL_MINT)).toHaveLength(
      1,
    );
    expect(events.filter((e) => e.sig === SIG && e.kind === "transfer" && e.leg.mint === USDC)).toHaveLength(1);
  });
});
```

### src/normalize.ts:172 ConditionalExpression

Test: test/link-swap-deliveries.test.ts

```diff
--- a/src/normalize.ts
+++ b/src/normalize.ts
@@ -170,5 +170,5 @@
 export function linkSwapDeliveries(events: ChainEvent[], group: ReadonlySet<string>): ChainEvent[] {
   const bySig = new Map<string, SwapEvent[]>();
-  for (const e of events) if (e.kind === "swap") bySig.set(e.sig, [...(bySig.get(e.sig) ?? []), e]);
+  for (const e of events) if (true) bySig.set(e.sig, [...(bySig.get(e.sig) ?? []), e]);
   const out: ChainEvent[] = [];
   for (const e of events) {
```

```js
import { type ChainEvent, D, type TransferEvent } from "@owo/core";
import { describe, expect, it } from "vitest";
import { linkSwapDeliveries } from "../src/normalize";

const A = "WalletA111111111111111111111111111111111111";
const B = "WalletB111111111111111111111111111111111111";
const OUTSIDE = "Outside11111111111111111111111111111111111";
const MINT = "Mint1111111111111111111111111111111111111111";
const SIG = "sig-shared-1";
const group: ReadonlySet<string> = new Set([A, B]);

function transfer(id: string, wallet: string, direction: "in" | "out", counterparty: string, sig = SIG): TransferEvent {
  return {
    kind: "transfer",
    id,
    wallet,
    time: 1,
    sig,
    direction,
    counterparty,
    leg: { mint: MINT, symbol: "TKN", amount: D("5"), usd: null, price: { kind: "missing" } },
  };
}

describe("linkSwapDeliveries with no swap in the signature", () => {
  it("returns an incoming transfer unchanged when another group wallet's outgoing transfer shares its signature", () => {
    // Wallet B receives from outside; wallet A sends to B in the same transaction. No swap is involved,
    // so nothing should be relinked and nothing should throw.
    const events: ChainEvent[] = [transfer("in-b", B, "in", OUTSIDE), transfer("out-a", A, "out", B)];
    let result: ChainEvent[] = [];
    expect(() => {
      result = linkSwapDeliveries(events, group);
    }).not.toThrow();
    expect(result).toEqual(events);
  });

  it("returns the events unchanged when a non-swap event shares the signature but its wallet is outside the group", () => {
    const events: ChainEvent[] = [
      transfer("in-b", B, "in", OUTSIDE),
      transfer("out-stranger", OUTSIDE, "out", B),
    ];
    expect(linkSwapDeliveries(events, group)).toEqual(events);
  });
});
```

### src/normalize.ts:175 ConditionalExpression

Test: test/link-swap.test.ts

```diff
--- a/src/normalize.ts
+++ b/src/normalize.ts
@@ -173,5 +173,5 @@
   const out: ChainEvent[] = [];
   for (const e of events) {
-    if (e.kind !== "transfer" || e.direction !== "in" || group.has(e.counterparty)) {
+    if (false || group.has(e.counterparty)) {
       out.push(e);
       continue;
```

```js
import { type ChainEvent, D, type SwapEvent, type TransferEvent } from "@owo/core";
import { describe, expect, it } from "vitest";
import { linkSwapDeliveries } from "../src/normalize";

const A = "WalletA1111111111111111111111111111111111111";
const B = "WalletB1111111111111111111111111111111111111";
const POOL = "Pool11111111111111111111111111111111111111";
const OUTSIDE = "Outside111111111111111111111111111111111111";
const MINT = "MintM111111111111111111111111111111111111111";
const OTHER = "MintX111111111111111111111111111111111111111";
const group = new Set([A, B]);

const leg = (mint: string, amount: string) => ({
  mint,
  symbol: mint.slice(0, 4),
  amount: D(amount),
  usd: null,
  price: { kind: "missing" as const },
});

const swap = (wallet: string, sig: string, sold: string, bought: string): SwapEvent => ({
  kind: "swap",
  id: `${wallet}-${sig}`,
  wallet,
  time: 1,
  sig,
  pool: POOL,
  sold: leg(sold, "10"),
  bought: leg(bought, "20"),
});

const transfer = (
  wallet: string,
  sig: string,
  direction: "in" | "out",
  counterparty: string,
  mint: string,
): TransferEvent => ({
  kind: "transfer",
  id: `${wallet}-${sig}-${direction}`,
  wallet,
  time: 1,
  sig,
  direction,
  counterparty,
  leg: leg(mint, "5"),
});

const sentBySwap = (events: ChainEvent[]) => events.filter((e) => e.id.endsWith(":sent-by-swap"));

describe("linkSwapDeliveries leaves non-delivery events alone", () => {
  it("passes an outgoing transfer through unchanged when its sig matches a group swap", () => {
    const events: ChainEvent[] = [
      swap(A, "S1", OTHER, MINT),
      transfer(B, "S1", "out", OUTSIDE, MINT),
    ];
    const out = linkSwapDeliveries(events, group);
    expect(out).toEqual(events);
    expect(sentBySwap(out)).toHaveLength(0);
  });

  it("passes a swap sharing a sig with another group wallet's swap through untouched, without throwing", () => {
    const events: ChainEvent[] = [swap(A, "S1", OTHER, MINT), swap(B, "S1", MINT, OTHER)];
    let out: ChainEvent[] = [];
    expect(() => {
      out = linkSwapDeliveries(events, group);
    }).not.toThrow();
    expect(out).toEqual(events);
    expect(sentBySwap(out)).toHaveLength(0);
  });

  it("still links an incoming delivery from a group wallet's swap, so the linking is not disabled", () => {
    const incoming = transfer(B, "S1", "in", POOL, MINT);
    const out = linkSwapDeliveries([swap(A, "S1", OTHER, MINT), incoming], group);
    expect(out).toHaveLength(3);
    expect(sentBySwap(out)).toEqual([
      { ...incoming, id: `${B}-S1-in:sent-by-swap`, wallet: A, direction: "out", counterparty: B },
    ]);
  });
});
```

### src/normalize.ts:175 LogicalOperator

Test: test/link-swap.test.ts

```diff
--- a/src/normalize.ts
+++ b/src/normalize.ts
@@ -173,5 +173,5 @@
   const out: ChainEvent[] = [];
   for (const e of events) {
-    if (e.kind !== "transfer" || e.direction !== "in" || group.has(e.counterparty)) {
+    if (e.kind !== "transfer" && e.direction !== "in" || group.has(e.counterparty)) {
       out.push(e);
       continue;
```

```js
import { type ChainEvent, D, type SwapEvent, type TransferEvent } from "@owo/core";
import { describe, expect, it } from "vitest";
import { linkSwapDeliveries } from "../src/normalize";

const G = "GroupWalletG111111111111111111111111111111";
const H = "GroupWalletH111111111111111111111111111111";
const OUTSIDE = "OutsideWallet11111111111111111111111111111";
const M = "MintM11111111111111111111111111111111111111";
const S = "sigS";

const group = new Set([G, H]);

const swap: SwapEvent = {
  kind: "swap",
  id: "trade-1",
  wallet: G,
  time: 1,
  sig: S,
  pool: "pool",
  sold: {
    mint: "SOLMINT",
    symbol: "SOL",
    amount: D("1"),
    usd: D("100"),
    price: { kind: "trade", ref: "trade-1" },
  },
  bought: {
    mint: M,
    symbol: "M",
    amount: D("10"),
    usd: D("100"),
    price: { kind: "trade", ref: "trade-1" },
  },
};

// Wallet H sends M out in the same transaction, to an address outside the group.
const outgoing: TransferEvent = {
  kind: "transfer",
  id: "transfer-1",
  wallet: H,
  time: 1,
  sig: S,
  direction: "out",
  counterparty: OUTSIDE,
  leg: {
    mint: M,
    symbol: "M",
    amount: D("10"),
    usd: null,
    price: { kind: "missing" },
  },
};

describe("linkSwapDeliveries", () => {
  it("leaves an outgoing transfer unchanged when no group wallet receives it", () => {
    const input: ChainEvent[] = [swap, outgoing];
    const output = linkSwapDeliveries(input, group);

    expect(output).toHaveLength(input.length);
    expect(output).toEqual(input);

    const transfers = output.filter((e) => e.kind === "transfer");
    expect(transfers).toHaveLength(1);
    expect(transfers[0]?.id).toBe("transfer-1");
    expect(transfers[0]?.counterparty).toBe(OUTSIDE);
    expect(output.some((e) => e.id.endsWith(":sent-by-swap"))).toBe(false);
  });
});
```

### src/normalize.ts:175 ConditionalExpression

Test: test/swap-deliveries.test.ts

```diff
--- a/src/normalize.ts
+++ b/src/normalize.ts
@@ -173,5 +173,5 @@
   const out: ChainEvent[] = [];
   for (const e of events) {
-    if (e.kind !== "transfer" || e.direction !== "in" || group.has(e.counterparty)) {
+    if (e.kind !== "transfer" || false || group.has(e.counterparty)) {
       out.push(e);
       continue;
```

```js
import { type ChainEvent, D, type SwapEvent, type TransferEvent } from "@owo/core";
import { describe, expect, it } from "vitest";
import { linkSwapDeliveries } from "../src/normalize";

const GROUP_WALLET = "GroupWa11et1111111111111111111111111111111111";
const OTHER_WALLET = "OtherWa11et1111111111111111111111111111111111";
const OUTSIDE = "Outs1de11111111111111111111111111111111111111";
const MINT = "MintX1111111111111111111111111111111111111111";
const SIG = "sig-S";
const group = new Set([GROUP_WALLET]);

function buySwap(): SwapEvent {
  return {
    kind: "swap",
    id: "trade-1",
    wallet: GROUP_WALLET,
    time: 100,
    sig: SIG,
    pool: "pool-1",
    sold: {
      mint: "UsdcMint1111111111111111111111111111111111",
      symbol: "USDC",
      amount: D(10),
      usd: D(10),
      price: { kind: "trade", ref: "trade-1" },
    },
    bought: {
      mint: MINT,
      symbol: "X",
      amount: D(5),
      usd: D(10),
      price: { kind: "trade", ref: "trade-1" },
    },
  };
}

function transfer(direction: "in" | "out", wallet: string, counterparty: string): TransferEvent {
  return {
    kind: "transfer",
    id: `transfer-${direction}`,
    wallet,
    time: 101,
    sig: SIG,
    direction,
    counterparty,
    leg: {
      mint: MINT,
      symbol: "X",
      amount: D(5),
      usd: null,
      price: { kind: "missing" },
    },
  };
}

describe("linkSwapDeliveries", () => {
  it("leaves an outbound transfer from a non-group wallet untouched, even with a matching group swap", () => {
    const swap = buySwap();
    const out = transfer("out", OTHER_WALLET, OUTSIDE);
    const input: ChainEvent[] = [swap, out];

    const result = linkSwapDeliveries(input, group);

    expect(result).toHaveLength(input.length);
    expect(result[0]).toBe(swap);
    expect(result[1]).toBe(out);
    expect(result.some((e) => e.id.endsWith(":sent-by-swap"))).toBe(false);
  });

  it("control: the same inbound receipt is linked to the group swap wallet", () => {
    const swap = buySwap();
    const incoming = transfer("in", OTHER_WALLET, OUTSIDE);

    const result = linkSwapDeliveries([swap, incoming], group);

    expect(result).toHaveLength(3);
    expect(result[1]).toMatchObject({ kind: "transfer", counterparty: GROUP_WALLET });
    expect(result[2]).toMatchObject({
      kind: "transfer",
      id: "transfer-in:sent-by-swap",
      wallet: GROUP_WALLET,
      direction: "out",
      counterparty: OTHER_WALLET,
    });
  });
});
```

### src/normalize.ts:181 ConditionalExpression

Test: test/link-swap-deliveries.test.ts

```diff
--- a/src/normalize.ts
+++ b/src/normalize.ts
@@ -179,5 +179,5 @@
     const swap = bySig
       .get(e.sig)
-      ?.find((s) => s.wallet !== e.wallet && group.has(s.wallet) && s.bought.mint === e.leg.mint);
+      ?.find((s) => true && s.bought.mint === e.leg.mint);
     if (!swap) {
       out.push(e);
```

```js
import { type ChainEvent, D, type SwapEvent, type TransferEvent } from "@owo/core";
import { describe, expect, it } from "vitest";
import { linkSwapDeliveries } from "../src/normalize";

const A = "WalletA1111111111111111111111111111111111111";
const OUTSIDE = "Outside1111111111111111111111111111111111111";
const OTHER_OUTSIDE = "Outside2222222222222222222222222222222222222";
const SIG = "sig-1";
const MINT = "MintXyz1111111111111111111111111111111111111";
const GROUP: ReadonlySet<string> = new Set([A]);

function leg(mint: string) {
  return { mint, symbol: "TKN", amount: D("5"), usd: null, price: { kind: "missing" as const } };
}

function inTransfer(): TransferEvent {
  return {
    kind: "transfer",
    id: "t-in",
    wallet: A,
    time: 100,
    sig: SIG,
    direction: "in",
    counterparty: OUTSIDE,
    leg: leg(MINT),
  };
}

function swapBy(wallet: string): SwapEvent {
  return {
    kind: "swap",
    id: `swap-${wallet}`,
    wallet,
    time: 100,
    sig: SIG,
    pool: "pool",
    sold: { ...leg("SoldMint"), price: { kind: "trade", ref: "x" } },
    bought: { ...leg(MINT), price: { kind: "trade", ref: "x" } },
  };
}

describe("linkSwapDeliveries", () => {
  it("leaves an inbound transfer alone when the same-sig swap buyer is outside the group", () => {
    const transfer = inTransfer();
    const events: ChainEvent[] = [transfer, swapBy(OTHER_OUTSIDE)];

    const out = linkSwapDeliveries(events, GROUP);

    expect(out).toEqual(events);
    expect(out.filter((e) => e.kind === "transfer")).toEqual([transfer]);
    expect(out.some((e) => e.kind === "transfer" && e.direction === "out")).toBe(false);
  });

  it("leaves an inbound transfer alone when the only matching swap is by the transfer's own wallet", () => {
    const events: ChainEvent[] = [inTransfer(), swapBy(A)];

    const out = linkSwapDeliveries(events, GROUP);

    expect(out).toEqual(events);
    expect(out.some((e) => e.kind === "transfer" && e.direction === "out")).toBe(false);
  });
});
```

### src/normalize.ts:181 LogicalOperator

Test: test/swap-delivery.test.ts

```diff
--- a/src/normalize.ts
+++ b/src/normalize.ts
@@ -179,5 +179,5 @@
     const swap = bySig
       .get(e.sig)
-      ?.find((s) => s.wallet !== e.wallet && group.has(s.wallet) && s.bought.mint === e.leg.mint);
+      ?.find((s) => s.wallet !== e.wallet || group.has(s.wallet) && s.bought.mint === e.leg.mint);
     if (!swap) {
       out.push(e);
```

```js
import { type ChainEvent, D, type SwapEvent, type TransferEvent } from "@owo/core";
import { describe, expect, it } from "vitest";
import { linkSwapDeliveries } from "../src/normalize";

const SIG = "SIG-DELIVERY";
const POOL = "PoolAddress11111111111111111111111111111111";
const MINT_BOUGHT = "MintBought111111111111111111111111111111";
const MINT_OTHER = "MintOther1111111111111111111111111111111";
const MINT_SOLD = "MintSold11111111111111111111111111111111";
const GROUP_A = "GroupA111111111111111111111111111111111111";
const GROUP_B = "GroupB111111111111111111111111111111111111";
const OUTSIDE = "Outside11111111111111111111111111111111111";

const group = new Set([GROUP_A, GROUP_B]);

function leg(mint: string, amount: string) {
  return {
    mint,
    symbol: mint.slice(0, 4),
    amount: D(amount),
    usd: null,
    price: { kind: "missing" as const },
  };
}

function swap(wallet: string, boughtMint: string): SwapEvent {
  return {
    kind: "swap",
    id: `swap-${wallet}-${boughtMint}`,
    wallet,
    time: 1_700_000_000,
    sig: SIG,
    pool: POOL,
    sold: leg(MINT_SOLD, "1"),
    bought: leg(boughtMint, "10"),
  };
}

/** Incoming delivery to `wallet` from the pool, paid in `mint`. */
function delivery(wallet: string, mint: string): TransferEvent {
  return {
    kind: "transfer",
    id: `transfer-${wallet}`,
    wallet,
    time: 1_700_000_000,
    sig: SIG,
    direction: "in",
    counterparty: POOL,
    leg: leg(mint, "5"),
  };
}

describe("linkSwapDeliveries counterparty selection", () => {
  it("links a delivery to the group wallet's matching swap, not an outside swap in the same tx", () => {
    const outsideSwap = swap(OUTSIDE, MINT_BOUGHT);
    const groupSwap = swap(GROUP_A, MINT_BOUGHT);
    const receipt = delivery(GROUP_B, MINT_BOUGHT);
    const events: ChainEvent[] = [outsideSwap, groupSwap, receipt];

    const out = linkSwapDeliveries(events, group);

    const linked = out.filter((e): e is TransferEvent => e.kind === "transfer" && e.wallet === GROUP_B);
    expect(linked).toHaveLength(1);
    expect(linked[0]?.counterparty).toBe(GROUP_A);

    const sent = out.filter(
      (e): e is TransferEvent => e.kind === "transfer" && e.id === `${receipt.id}:sent-by-swap`,
    );
    expect(sent).toHaveLength(1);
    expect(sent[0]?.direction).toBe("out");
    expect(sent[0]?.wallet).toBe(GROUP_A);
    expect(sent[0]?.counterparty).toBe(GROUP_B);

    const sourcedFromOutside = out.filter(
      (e) => e.kind === "transfer" && e.id.endsWith(":sent-by-swap") && e.wallet === OUTSIDE,
    );
    expect(sourcedFromOutside).toHaveLength(0);
  });

  it("leaves the delivery unchanged when only an outside swap or a mismatched-mint group swap exists", () => {
    const receipt = delivery(GROUP_B, MINT_BOUGHT);
    const events: ChainEvent[] = [swap(OUTSIDE, MINT_BOUGHT), swap(GROUP_A, MINT_OTHER), receipt];

    const out = linkSwapDeliveries(events, group);

    expect(out).toHaveLength(events.length);
    expect(out.find((e) => e.id === receipt.id)).toBe(receipt);
    expect(out.some((e) => e.kind === "transfer" && e.id.endsWith(":sent-by-swap"))).toBe(false);
  });

  it("leaves the delivery unchanged when only an outside swap buying the delivered mint exists", () => {
    const receipt = delivery(GROUP_B, MINT_BOUGHT);
    const events: ChainEvent[] = [swap(OUTSIDE, MINT_BOUGHT), receipt];

    const out = linkSwapDeliveries(events, group);

    expect(out).toEqual(events);
    expect(out[1]).toBe(receipt);
    expect(out.some((e) => e.kind === "transfer" && e.id.endsWith(":sent-by-swap"))).toBe(false);
  });
});
```

### src/normalize.ts:181 ConditionalExpression

Test: test/link-swap-deliveries.test.ts

```diff
--- a/src/normalize.ts
+++ b/src/normalize.ts
@@ -179,5 +179,5 @@
     const swap = bySig
       .get(e.sig)
-      ?.find((s) => s.wallet !== e.wallet && group.has(s.wallet) && s.bought.mint === e.leg.mint);
+      ?.find((s) => true && group.has(s.wallet) && s.bought.mint === e.leg.mint);
     if (!swap) {
       out.push(e);
```

```js
import { type ChainEvent, D, type SwapEvent, type TransferEvent } from "@owo/core";
import { describe, expect, it } from "vitest";
import { linkSwapDeliveries } from "../src/normalize";

const W = "WalletW1111111111111111111111111111111111111";
const V = "WalletV1111111111111111111111111111111111111";
const OUTSIDE = "OutsideWallet11111111111111111111111111111";
const M = "MintM11111111111111111111111111111111111111";
const OTHER = "MintOther1111111111111111111111111111111111";
const SIG = "sigS";

function leg(mint: string) {
  return { mint, symbol: mint.slice(0, 4), amount: D("1"), usd: D("1"), price: { kind: "missing" as const } };
}

function swap(wallet: string, boughtMint: string, sig = SIG): SwapEvent {
  return {
    kind: "swap",
    id: `swap-${wallet}-${sig}`,
    wallet,
    time: 1,
    sig,
    pool: "pool",
    sold: leg(OTHER),
    bought: leg(boughtMint),
  };
}

function transferIn(wallet: string, mint: string, counterparty: string, sig = SIG): TransferEvent {
  return {
    kind: "transfer",
    id: `transfer-${wallet}-${sig}`,
    wallet,
    time: 1,
    sig,
    direction: "in",
    counterparty,
    leg: { ...leg(mint), usd: null, price: { kind: "missing" } },
  };
}

describe("linkSwapDeliveries", () => {
  it("does not link a wallet's own swap as the source of its receipt", () => {
    const t = transferIn(W, M, OUTSIDE);
    const events: ChainEvent[] = [swap(W, M), t];
    const out = linkSwapDeliveries(events, new Set([W]));

    // The transfer comes back unchanged, and no synthetic send is added.
    expect(out).toContainEqual(t);
    expect(out.filter((e) => e.kind === "transfer" && e.counterparty === W)).toHaveLength(0);
    expect(
      out.filter(
        (e) => e.kind === "transfer" && e.direction === "out" && e.wallet === W && e.counterparty === W,
      ),
    ).toHaveLength(0);
    expect(out).toHaveLength(2);
  });

  it("links the receipt to another group wallet that bought the mint in the same transaction", () => {
    const t = transferIn(W, M, OUTSIDE);
    const events: ChainEvent[] = [swap(W, M), swap(V, M), t];
    const out = linkSwapDeliveries(events, new Set([W, V]));

    const receipt = out.find((e): e is TransferEvent => e.kind === "transfer" && e.id === t.id);
    expect(receipt?.counterparty).toBe(V);
    const send = out.find(
      (e): e is TransferEvent => e.kind === "transfer" && e.direction === "out" && e.wallet === V,
    );
    expect(send?.counterparty).toBe(W);
  });
});
```

### src/normalize.ts:189 StringLiteral

Test: test/swap-delivery-ids.test.ts

```diff
--- a/src/normalize.ts
+++ b/src/normalize.ts
@@ -187,5 +187,5 @@
     out.push({
       ...e,
-      id: `${e.id}:sent-by-swap`,
+      id: ``,
       wallet: swap.wallet,
       direction: "out",
```

```js
import { type ChainEvent, D, type SwapEvent, type TransferEvent } from "@owo/core";
import { describe, expect, it } from "vitest";
import { linkSwapDeliveries } from "../src/normalize";

const A = "WalletA1111111111111111111111111111111111111";
const B = "WalletB1111111111111111111111111111111111111";
const POOL = "Pool11111111111111111111111111111111111111";
const MINT = "Mint111111111111111111111111111111111111111";
const SIG = "sig-swap-delivery";

const leg = (mint: string, amount: string) => ({
  mint,
  symbol: "TKN",
  amount: D(amount),
  usd: D(amount),
  price: { kind: "trade" as const, ref: "t-1" },
});

// Wallet A swaps 10 USD-ish of SOL into MINT, and the pool pays the MINT to wallet B in the same tx.
function swapByA(): SwapEvent {
  return {
    kind: "swap",
    id: "t-1",
    wallet: A,
    time: 1_800_000_000,
    sig: SIG,
    pool: POOL,
    sold: leg("SoL", "10"),
    bought: leg(MINT, "500"),
  };
}

function inboundToB(id: string): TransferEvent {
  return {
    kind: "transfer",
    id,
    wallet: B,
    time: 1_800_000_000,
    sig: SIG,
    direction: "in",
    counterparty: POOL,
    leg: { mint: MINT, symbol: "TKN", amount: D("500"), usd: null, price: { kind: "missing" } },
  };
}

describe("linkSwapDeliveries ids", () => {
  it("gives the generated out-leg the inbound id plus the sent-by-swap suffix", () => {
    const inbound = inboundToB("t-1:in");
    const group = new Set([A, B]);
    const out = linkSwapDeliveries([swapByA(), inbound] as ChainEvent[], group);

    const transfers = out.filter((e): e is TransferEvent => e.kind === "transfer");
    expect(transfers).toHaveLength(2);

    const receipt = transfers.find((e) => e.wallet === B);
    const sent = transfers.find((e) => e.wallet === A);
    expect(receipt).toBeDefined();
    expect(sent).toBeDefined();
    expect(sent?.direction).toBe("out");
    expect(sent?.counterparty).toBe(B);
    expect(sent?.id).toBe(`${inbound.id}:sent-by-swap`);
    expect(sent?.id).toBe("t-1:in:sent-by-swap");
  });

  it("keeps every id in the output non-empty and unique", () => {
    const group = new Set([A, B]);
    const out = linkSwapDeliveries([swapByA(), inboundToB("t-2:in")] as ChainEvent[], group);

    const ids = out.map((e) => e.id);
    expect(ids.every((id) => typeof id === "string" && id.length > 0)).toBe(true);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("leaves a receipt alone when the sender is outside the group", () => {
    const group = new Set([B]);
    const inbound = inboundToB("t-3:in");
    const out = linkSwapDeliveries([swapByA(), inbound] as ChainEvent[], group);

    expect(out).toHaveLength(2);
    expect(out.find((e) => e.kind === "transfer")?.id).toBe("t-3:in");
  });
});
```

## AT LARGE (0)

None.

## HARMLESS (6)

- src/coingecko.ts:206 ArrayDeclaration: The array is pre-sized only as a capacity hint. Each worker writes results[i] for every index in 0..spans.length-1 before the function reads the results, so the final contents and length are identical whether the array starts as new Array(n) or new Array(). Out-of-order writes only make the array temporarily holey, which is not observable here. If a fetch throws, the error propagates the same way in both versions.
- src/pricing.ts:88 ConditionalExpression: When `list` is empty, `list.every(...)` returns true (vacuous truth), so the original `list.length === 0 ||` disjunct is already subsumed by the `every` check. Replacing it with `false` leaves the condition's truth value unchanged for every input, so the mutant is equivalent.
- src/pricing.ts:129 ConditionalExpression: When `c` is undefined, the original `continue` skips the swap without calling `checks.set`. The mutant falls through to `D(c[3])`, which throws a TypeError. That throw is caught by the surrounding try/catch, which also sets nothing, and the loop moves on to the next pick. Both versions leave `checks` unchanged for that swap and produce the same output, so no test can tell them apart.
- src/pricing.ts:145 ConditionalExpression: `checks` is keyed by SwapEvent object identity and is only populated from `picked`, which is drawn from `candidates` filtered to `kind === "swap"`. A non-swap event can never be a key in `checks`, so `checks.has(e)` is already false for every non-swap event. Replacing `e.kind === "swap"` with `true` therefore never changes which events get a `priceCheck`.
- src/normalize.ts:172 ArrayDeclaration: The mutant prepends the string "Stryker was here" to each new swap bucket. In the later find, that element has s.wallet === undefined, so `s.wallet !== e.wallet` is true, but `group.has(undefined)` is false for a ReadonlySet&lt;string>. The &amp;&amp; short-circuits before s.bought is read, so find never returns the sentinel and the output is identical for every input.
- src/normalize.ts:175 ConditionalExpression: The mutant replaces the `e.kind !== "transfer"` disjunct with `false`. That only changes behaviour for non-transfer events whose `direction` is `"in"`. The `direction` field exists only on transfer legs, so for every other event kind the first disjunct is already false and the `||` chain gives the same result. The suite passing on recorded real wallets is consistent with this. The one unverified assumption is that no other ChainEvent kind carries `direction: "in"`.

## SKIPPED (0)

None.
