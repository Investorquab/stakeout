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
