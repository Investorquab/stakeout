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
