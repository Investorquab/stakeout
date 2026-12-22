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
