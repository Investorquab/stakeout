import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import { computeZa2027 } from "../src/packs/za-2027";
import { BONK, DEAD, leg, MAIN, opening, swap, USDC } from "./build";

const wallets = [{ address: MAIN, label: "Main", proof: "signed" as const }];

describe("South Africa 2027: unpriced sales are counted", () => {
  it("counts an in-year sale with no USD value as unpriced", () => {
    const r = readLedger({
      wallets,
      opening: [opening(MAIN, DEAD, "5", "5")],
      events: [swap(MAIN, "2026-03-06T10:00:00Z", leg(DEAD, "5", null), leg(BONK, "1", null))],
    });
    const za = computeZa2027(r);
    expect(za.rows).toHaveLength(1);
    expect(za.rows[0]?.status).toBe("unpriced");
    expect(za.counts.unpriced).toBe(1);
  });

  it("counts only the unpriced sales when priced and unpriced sales are mixed", () => {
    const r = readLedger({
      wallets,
      opening: [opening(MAIN, DEAD, "5", "5"), opening(MAIN, USDC, "1000", "1000")],
      events: [
        swap(MAIN, "2026-03-06T10:00:00Z", leg(DEAD, "5", null), leg(BONK, "1", null)),
        swap(MAIN, "2026-04-01T10:00:00Z", leg(USDC, "100", "100"), leg(BONK, "100", "100")),
        swap(MAIN, "2026-06-01T10:00:00Z", leg(BONK, "100", "150"), leg(USDC, "150", "150")),
      ],
    });
    const za = computeZa2027(r);
    expect(za.rows.filter((row) => row.status === "unpriced")).toHaveLength(1);
    expect(za.counts.unpriced).toBe(1);
  });

  it("reports zero unpriced when every in-year sale is priced", () => {
    const r = readLedger({
      wallets,
      opening: [opening(MAIN, USDC, "1000", "1000")],
      events: [
        swap(MAIN, "2026-04-01T10:00:00Z", leg(USDC, "1000", "1000"), leg(BONK, "1000", "1000")),
        swap(MAIN, "2026-06-01T10:00:00Z", leg(BONK, "1000", "1200"), leg(USDC, "1200", "1200")),
      ],
    });
    const za = computeZa2027(r);
    expect(za.rows.every((row) => row.status === "counted")).toBe(true);
    expect(za.counts.unpriced).toBe(0);
  });
});
