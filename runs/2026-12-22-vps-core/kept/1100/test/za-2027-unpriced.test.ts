import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import { computeZa2027 } from "../src/packs/za-2027";
import { leg, MAIN, opening, swap, USDC } from "./build";

const TOK = "TokenMint1111111111111111111111111111111111";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const wallets = [{ address: MAIN, label: "Main", proof: "signed" as const }];

describe("South Africa 2027: unpriced disposals", () => {
  it("marks a sale with no USD value unpriced and leaves it out of the rand gain", () => {
    const reading = readLedger({
      wallets,
      opening: [opening(MAIN, TOK, "1000", "1000"), opening(MAIN, BONK, "1000", "1000")],
      events: [
        // Priced: 1,000 TOK sold for $1,500 against $1,000 of cost.
        swap(MAIN, "2026-06-01T10:00:00Z", leg(TOK, "1000", "1500"), leg(USDC, "1500", "1500")),
        // Unpriced: BONK sold for USDC with no USD value on either side.
        swap(MAIN, "2026-06-02T10:00:00Z", leg(BONK, "1000", null), leg(USDC, "500", null)),
      ],
    });

    const report = computeZa2027(reading);
    const unpricedRow = report.rows.find((r) => r.disposal.mint === BONK);
    const pricedRow = report.rows.find((r) => r.disposal.mint === TOK);

    expect(unpricedRow?.disposal.gainUsd).toBeNull();
    expect(unpricedRow?.status).toBe("unpriced");
    expect(unpricedRow?.gainZar).toBeNull();

    expect(pricedRow?.disposal.gainUsd).not.toBeNull();
    expect(pricedRow?.status).toBe("counted");
    expect(pricedRow?.gainZar).not.toBeNull();

    expect(report.counts.unpriced).toBe(1);
  });
});
