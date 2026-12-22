import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import type { GroupWallet } from "../src/types";
import { BONK, DEAD, leg, MAIN, swap } from "./build";

const me: GroupWallet[] = [{ address: MAIN, label: "Main", proof: "signed" }];
const nil = { kind: "nil" as const, evidence: "pool had no trades for 30 days" };

describe("swap proceeds when neither leg is market-priced", () => {
  it("stays unpriced when the sold leg is missing and the bought leg is nil", () => {
    // Neither leg has a market, so the bought leg's USD value must not be used.
    const r = readLedger({
      wallets: me,
      events: [
        swap(
          MAIN,
          "2026-02-01T00:00:00Z",
          leg(DEAD, "5", null, { kind: "missing" }),
          leg(BONK, "1", "7", nil),
        ),
      ],
    });
    const d = r.disposals[0];
    expect(d?.proceedsUsd).toBeNull();
    expect(d?.price).toEqual({ kind: "missing" });
    expect(d?.gainUsd).toBeNull();
  });

  it("values a nil sold leg at zero when the bought leg is unpriced", () => {
    // Sold leg is nil, so proceeds are zero and keep the sold leg's price, not the bought leg's USD.
    const soldLeg = leg(DEAD, "5", "0", nil);
    const r = readLedger({
      wallets: me,
      events: [swap(MAIN, "2026-02-01T00:00:00Z", soldLeg, leg(BONK, "1", "7", { kind: "missing" }))],
    });
    const d = r.disposals[0];
    expect(d?.proceedsUsd?.toString()).toBe("0");
    expect(d?.price).toEqual(soldLeg.price);
    expect(d?.gainUsd?.toString()).toBe("0");
  });
});
