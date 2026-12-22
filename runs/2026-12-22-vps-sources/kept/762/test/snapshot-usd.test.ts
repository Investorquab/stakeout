import { describe, expect, it } from "vitest";
import { decodeSnapshot } from "../src/snapshot";

// A swap leg as it sits in a saved snapshot: amount and usd are strings or null.
function snapshotWithLeg(leg: Record<string, unknown>): string {
  const swap = {
    kind: "swap",
    sold: { ...leg },
    bought: { mint: "So11111111111111111111111111111111111111112", amount: "2", usd: "2.5" },
  };
  return JSON.stringify({
    takenAt: "2026-12-13T15:00:00Z",
    historyFrom: "2026-03-01T00:00:00Z",
    wallets: [],
    events: [swap],
    partialSol: [],
  });
}

describe("snapshot leg usd", () => {
  it("reads a leg whose usd key is missing as usd null", () => {
    const back = decodeSnapshot(
      snapshotWithLeg({ mint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263", amount: "1500" }),
    );
    const s = back.events[0];
    if (s?.kind !== "swap") throw new Error("expected a swap");
    expect(s.sold.usd).toBeNull();
    expect(s.sold.amount.toString()).toBe("1500");
  });

  it("keeps an explicit usd null as null", () => {
    const back = decodeSnapshot(
      snapshotWithLeg({ mint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263", amount: "1500", usd: null }),
    );
    const s = back.events[0];
    if (s?.kind !== "swap") throw new Error("expected a swap");
    expect(s.sold.usd).toBeNull();
  });

  it("turns a provided usd value into a decimal", () => {
    const back = decodeSnapshot(
      snapshotWithLeg({ mint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263", amount: "1500", usd: "0.75" }),
    );
    const s = back.events[0];
    if (s?.kind !== "swap") throw new Error("expected a swap");
    expect(s.sold.usd?.toString()).toBe("0.75");
    expect(s.sold.usd?.plus(1).toString()).toBe("1.75");
  });
});
