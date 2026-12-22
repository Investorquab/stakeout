import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import type { GroupWallet } from "../src/types";
import { BONK, DEAD, leg, MAIN, opening, swap, USDC } from "./build";

const wallets: GroupWallet[] = [{ address: MAIN, label: "Main", proof: "signed" }];

describe("market pricing of swap legs", () => {
  it("does not treat a sold leg with a trade price and no USD value as market-priced", () => {
    // The sold leg has a trade price kind but usd = null, so proceeds come from the bought leg.
    const r = readLedger({
      wallets,
      events: [
        swap(
          MAIN,
          "2026-02-01T10:00:00Z",
          leg(BONK, "10", null, { kind: "trade", ref: "sold-x" }),
          leg(USDC, "300", "300", { kind: "trade", ref: "bought-t" }),
        ),
      ],
      opening: [opening(MAIN, BONK, "10", "50")],
    });
    const sale = r.disposals[0];
    expect(sale?.proceedsUsd?.toString()).toBe("300");
    expect(sale?.price).toEqual({ kind: "trade", ref: "bought-t" });
    expect(sale?.gainUsd?.toString()).toBe("250");
  });

  it("does not treat a sold leg with a candle price and no USD value as market-priced", () => {
    const r = readLedger({
      wallets,
      events: [
        swap(
          MAIN,
          "2026-02-01T10:00:00Z",
          leg(BONK, "10", null, { kind: "candle", pool: "P", minute: 1 }),
          leg(USDC, "300", "300", { kind: "trade", ref: "bought-t" }),
        ),
      ],
      opening: [opening(MAIN, BONK, "10", "50")],
    });
    const sale = r.disposals[0];
    expect(sale?.proceedsUsd?.toString()).toBe("300");
    expect(sale?.price.kind).toBe("trade");
  });

  it("reports a swap with neither leg market-priced as unpriced, not as a trade or null-valued sale", () => {
    const r = readLedger({
      wallets,
      events: [
        swap(
          MAIN,
          "2026-02-01T10:00:00Z",
          leg(BONK, "10", null, { kind: "trade", ref: "sold-x" }),
          leg(USDC, "300", null, { kind: "candle", pool: "P", minute: 1 }),
        ),
      ],
      opening: [opening(MAIN, BONK, "10", "50")],
    });
    const sale = r.disposals[0];
    expect(sale?.proceedsUsd).toBeNull();
    expect(sale?.gainUsd).toBeNull();
    expect(sale?.price).toEqual({ kind: "missing" });
    // The bought lot has no USD cost either: it is not given a value from the unpriced legs.
    expect(r.lotsLeft.find((l) => l.mint === USDC)?.costUsd).toBeNull();
  });

  it("does not take a bought leg with a candle price and no USD value as the cost of the lot", () => {
    // Sold leg is market-priced at 200; the bought leg has no USD value, so its cost is 200.
    const r = readLedger({
      wallets,
      events: [
        swap(
          MAIN,
          "2026-02-01T10:00:00Z",
          leg(BONK, "10", "200", { kind: "trade", ref: "sold-t" }),
          leg(USDC, "200", null, { kind: "candle", pool: "P", minute: 1 }),
        ),
      ],
      opening: [opening(MAIN, BONK, "10", "50")],
    });
    expect(r.disposals[0]?.proceedsUsd?.toString()).toBe("200");
    expect(r.lotsLeft.find((l) => l.mint === USDC)?.costUsd?.toString()).toBe("200");
  });

  it("does not treat a sold leg with a USD value and a missing price as market-priced", () => {
    // Sold leg has a USD figure but no market price kind, so the bought leg's trade price wins.
    const r = readLedger({
      wallets,
      events: [
        swap(
          MAIN,
          "2026-02-01T10:00:00Z",
          leg(DEAD, "5", "500", { kind: "missing" }),
          leg(BONK, "1", "400", { kind: "trade", ref: "bought-t" }),
        ),
      ],
      opening: [opening(MAIN, DEAD, "5", "10")],
    });
    const sale = r.disposals[0];
    expect(sale?.proceedsUsd?.toString()).toBe("400");
    expect(sale?.price).toEqual({ kind: "trade", ref: "bought-t" });
  });

  it("does not treat a sold leg with a USD value and a nil price as market-priced", () => {
    // A nil leg is valued by its own rule; the bought leg's market value is the proceeds.
    const nil = { kind: "nil" as const, evidence: "pool had no trades for 30 days" };
    const r = readLedger({
      wallets,
      events: [
        swap(
          MAIN,
          "2026-02-01T10:00:00Z",
          leg(DEAD, "5", "100", nil),
          leg(BONK, "1", "50", { kind: "trade", ref: "bought-t" }),
        ),
      ],
      opening: [opening(MAIN, DEAD, "5", "10")],
    });
    const sale = r.disposals[0];
    expect(sale?.proceedsUsd?.toString()).toBe("50");
    expect(sale?.price.kind).toBe("trade");
  });
});
