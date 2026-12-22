// F-2: the wallet budget's limits come from env vars, with safe defaults when they are unset or invalid.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const KEYS = ["OWO_WALLETS_PER_VISITOR", "OWO_WALLETS_PER_HOUR"] as const;
const saved: Record<string, string | undefined> = {};

// lib/budget.ts reads env at import time, so each case loads a fresh copy of the module.
async function loadWalletBudget(env: Partial<Record<(typeof KEYS)[number], string>>) {
  for (const k of KEYS) {
    if (env[k] === undefined) delete process.env[k];
    else process.env[k] = env[k];
  }
  vi.resetModules();
  const mod = await import("../lib/budget");
  return mod.walletBudget;
}

beforeEach(() => {
  for (const k of KEYS) saved[k] = process.env[k];
});

afterEach(() => {
  for (const k of KEYS) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
  vi.resetModules();
});

describe("wallet budget configuration", () => {
  it("defaults to 16 new wallets per visitor and 300 in total per hour when unset", async () => {
    const b = await loadWalletBudget({});
    expect(b.take("visitor", 16, 0)).toBe(true);
    expect(b.take("visitor", 1, 0)).toBe(false);

    // 18 visitors at 16 = 288, then 12 more fills the total of 300.
    const other = await loadWalletBudget({});
    for (let i = 0; i < 18; i++) expect(other.take(`v${i}`, 16, 0)).toBe(true);
    expect(other.take("last", 12, 0)).toBe(true);
    expect(other.take("extra", 1, 0)).toBe(false);
  });

  it("uses a valid positive integer override from the env", async () => {
    const b = await loadWalletBudget({ OWO_WALLETS_PER_VISITOR: "5", OWO_WALLETS_PER_HOUR: "7" });
    expect(b.take("visitor", 5, 0)).toBe(true);
    expect(b.take("visitor", 1, 0)).toBe(false);

    expect(b.take("a", 2, 0)).toBe(true);
    expect(b.take("b", 1, 0)).toBe(false);
  });

  it.each(["abc", "0", "-1", "1.5"])("falls back to the default when the env value is %s", async (bad) => {
    const b = await loadWalletBudget({ OWO_WALLETS_PER_VISITOR: bad, OWO_WALLETS_PER_HOUR: bad });
    expect(b.take("visitor", 16, 0)).toBe(true);
    expect(b.take("visitor", 1, 0)).toBe(false);

    const fresh = await loadWalletBudget({ OWO_WALLETS_PER_VISITOR: bad, OWO_WALLETS_PER_HOUR: bad });
    for (let i = 0; i < 18; i++) expect(fresh.take(`v${i}`, 16, 0)).toBe(true);
    expect(fresh.take("last", 12, 0)).toBe(true);
    expect(fresh.take("extra", 1, 0)).toBe(false);
  });
});
