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
