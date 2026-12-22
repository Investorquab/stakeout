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
