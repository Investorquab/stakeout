// The budget's window is exclusive at its end: a unit taken at t=0 is free again at t=windowMs.
import { describe, expect, it } from "vitest";
import { budget } from "../lib/budget";

describe("wallet budget window edge", () => {
  it("frees a unit exactly when the window has passed, and not one millisecond earlier", () => {
    const W = 1000;
    const b = budget({ perKey: 1, total: 1, windowMs: W });
    expect(b.take("a", 1, 0)).toBe(true);
    expect(b.take("a", 1, W - 1)).toBe(false);
    expect(b.take("a", 1, W)).toBe(true);
  });
});
