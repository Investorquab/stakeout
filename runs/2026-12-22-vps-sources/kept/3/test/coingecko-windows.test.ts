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
