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
