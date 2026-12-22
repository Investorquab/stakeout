// F-2: the window must count elapsed time (now - t), so an old take still counts until it ages out.
import { describe, expect, it } from "vitest";
import { budget } from "../lib/budget";

describe("wallet budget window", () => {
  it("still counts a unit taken 50s ago against perKey within a 60s window", () => {
    const b = budget({ perKey: 1, total: 100, windowMs: 60000 });
    expect(b.take("a", 1, 50000)).toBe(true);
    expect(b.take("a", 1, 100000)).toBe(false);
  });
  it("frees a unit taken at t=0 once the window has passed at now=100000", () => {
    const b = budget({ perKey: 1, total: 1, windowMs: 60000 });
    expect(b.take("a", 1, 0)).toBe(true);
    expect(b.take("a", 1, 100000)).toBe(true);
  });
  it("counts a unit taken 50s ago against the total within a 60s window", () => {
    const b = budget({ perKey: 10, total: 1, windowMs: 60000 });
    expect(b.take("a", 1, 50000)).toBe(true);
    expect(b.take("b", 1, 100000)).toBe(false);
  });
});
