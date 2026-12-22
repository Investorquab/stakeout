import { describe, expect, it } from "vitest";
import { legValue } from "../src/ledger";
import { D } from "../src/money";
import { BONK, leg, USDC } from "./build";

describe("legValue", () => {
  it("values a nil-priced leg at exactly zero, even when it carries a usd figure", () => {
    const nil = { kind: "nil" as const, evidence: "pool had no trades for 30 days" };
    const nilLeg = leg(BONK, "5", "42", nil);
    const value = legValue(nilLeg);
    expect(value).not.toBeNull();
    expect(value?.toString()).toBe("0");
    expect(value?.eq(D("0"))).toBe(true);
    expect(value?.eq(D("42"))).toBe(false);
  });

  it("returns the leg's usd for a leg with a known price", () => {
    const priced = leg(USDC, "3", "3", { kind: "trade", ref: "t" });
    expect(legValue(priced)?.toString()).toBe("3");
  });

  it("returns null for a leg with no price and no usd", () => {
    expect(legValue(leg(BONK, "1", null))).toBeNull();
  });
});
