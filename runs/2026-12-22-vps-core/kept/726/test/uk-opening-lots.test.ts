import { describe, expect, it, vi } from "vitest";
import { computeUk2026 } from "../src/packs/uk-2026";
import * as ukMatch from "../src/packs/uk-match";
import { hmrcUsdMonthly } from "../src/rates/hmrc-monthly";
import type { GroupWallet } from "../src/types";
import { BONK, leg, MAIN, opening, swap, USDC } from "./build";

vi.mock("../src/packs/uk-match", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../src/packs/uk-match")>();
  return { ...actual, matchUk: vi.fn(actual.matchUk) };
});

const group: GroupWallet[] = [{ address: MAIN, label: "Main", proof: "signed" }];
const rates = hmrcUsdMonthly();

describe("UK 2026 to 2027 opening lots", () => {
  it("gives each opening lot its own id, so matching sees them as separate lots", () => {
    const lots = [opening(MAIN, BONK, "500", "6706"), opening(MAIN, BONK, "500", "6706")];
    const events = [
      swap(MAIN, "2026-08-20T10:00:00Z", leg(BONK, "1000", "13367"), leg(USDC, "13367", "13367")),
    ];
    const spy = vi.mocked(ukMatch.matchUk);
    spy.mockClear();

    computeUk2026({ wallets: group, events, opening: lots }, rates);

    expect(spy).toHaveBeenCalledTimes(1);
    const ids = spy.mock.calls[0]?.[0].map((t) => t.id) ?? [];
    expect(ids).toContain("opening:0");
    expect(ids).toContain("opening:1");
    expect(new Set(ids).size).toBe(ids.length);
  });
});
