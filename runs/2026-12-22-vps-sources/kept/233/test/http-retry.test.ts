import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defaultRetry } from "../src/http";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("defaultRetry.sleep", () => {
  it("returns a promise that resolves only after the requested delay", async () => {
    const pending = defaultRetry.sleep(800);
    expect(typeof (pending as Promise<void>).then).toBe("function");

    let resolved = false;
    const done = pending.then(() => {
      resolved = true;
    });

    await vi.advanceTimersByTimeAsync(799);
    expect(resolved).toBe(false);

    await vi.advanceTimersByTimeAsync(1);
    await done;
    expect(resolved).toBe(true);
  });
});
