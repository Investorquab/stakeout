import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import { D } from "../src/money";
import { computeZa2027, ZA_USD_RATE } from "../src/packs/za-2027";
import { BONK, DEAD, leg, MAIN, opening, swap, USDC } from "./build";

const TOK = "TokenMint1111111111111111111111111111111111";
const wallets = [{ address: MAIN, label: "Main", proof: "signed" as const }];

describe("South Africa 2027: unpriced disposals are counted, not totalled", () => {
  it("counts one unpriced sale alongside one priced sale in the 2026/27 year", () => {
    const gainZar = 10_000;
    const gainUsd = D(gainZar).div(ZA_USD_RATE.rate);
    const proceeds = D(1000).plus(gainUsd).toString();
    const reading = readLedger({
      wallets,
      // Held TOK from before the year, so the buy is not itself a sale.
      opening: [opening(MAIN, TOK, "1000", "1000")],
      events: [
        swap(MAIN, "2026-06-01T10:00:00Z", leg(TOK, "1000", proceeds), leg(USDC, proceeds, proceeds)),
        // Neither leg has a price, so this sale has no USD proceeds and no gain.
        swap(MAIN, "2026-07-01T10:00:00Z", leg(DEAD, "5", null), leg(BONK, "1", null)),
      ],
    });

    const report = computeZa2027(reading);

    expect(report.counts.sales).toBe(2);
    expect(report.counts.unpriced).toBe(1);

    const unpriced = report.rows.filter((r) => r.status === "unpriced");
    expect(unpriced).toHaveLength(1);
    expect(unpriced[0].gainZar).toBeNull();

    const priced = report.rows.filter((r) => r.status === "counted");
    expect(priced).toHaveLength(1);
    expect(priced[0].gainZar).not.toBeNull();
  });
});
