import { beforeEach, describe, expect, it, vi } from "vitest";
import { computeUk2026 } from "../src/packs/uk-2026";
import * as ukMatch from "../src/packs/uk-match";
import { hmrcUsdMonthly } from "../src/rates/hmrc-monthly";
import type { GroupWallet } from "../src/types";
import { BONK, BOT, leg, MAIN, swap, USDC } from "./build";

vi.mock("../src/packs/uk-match", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../src/packs/uk-match")>();
  return { ...actual, matchUk: vi.fn(actual.matchUk) };
});

const group: GroupWallet[] = [
  { address: MAIN, label: "Main", proof: "signed" },
  { address: BOT, label: "Bot", proof: "signed" },
];
const rates = hmrcUsdMonthly();

describe("UK 2026 swap acquisition ids", () => {
  beforeEach(() => {
    vi.mocked(ukMatch.matchUk).mockClear();
  });

  it("gives each swap buy the id '<eventId>:buy' and keeps two swap buys distinct", () => {
    const buyOne = swap(MAIN, "2026-05-10T10:00:00Z", leg(USDC, "1350.2", "1350.2"), leg(BONK, "1000", "1350.2"));
    const buyTwo = swap(MAIN, "2026-05-11T10:00:00Z", leg(USDC, "1347.5", "1347.5"), leg(BONK, "1000", "1347.5"));
    const sell = swap(MAIN, "2026-08-20T10:00:00Z", leg(BONK, "2000", "5346.8"), leg(USDC, "5346.8", "5346.8"));
    const events = [buyOne, buyTwo, sell];

    const report = computeUk2026({ wallets: group, events }, rates);

    // The sale is still matched against the two acquisitions.
    expect(report.rows.filter((r) => r.disposal.trade.mint === BONK)).toHaveLength(1);

    const trades = vi.mocked(ukMatch.matchUk).mock.calls[0]?.[0] ?? [];
    const bonkBuyIds = trades
      .filter((t) => t.mint === BONK && t.side === "buy")
      .map((t) => t.id);

    expect(bonkBuyIds).toHaveLength(2);
    expect(bonkBuyIds).toContain(`${buyOne.id}:buy`);
    expect(bonkBuyIds).toContain(`${buyTwo.id}:buy`);
    expect(bonkBuyIds.every((id) => id.length > 0)).toBe(true);
    expect(new Set(bonkBuyIds).size).toBe(bonkBuyIds.length);
  });
});
