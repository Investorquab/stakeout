import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import { D } from "../src/money";
import { computeZa2027, ZA_USD_RATE } from "../src/packs/za-2027";
import { DEAD, leg, MAIN, opening, swap, USDC } from "./build";

const wallets = [{ address: MAIN, label: "Main", proof: "signed" as const }];

describe("South Africa 2027: the nil rule on each disposal row", () => {
  it("adds the nil rule only to a disposal priced at nil", () => {
    const nil = { kind: "nil" as const, evidence: "pool had no trades for 30 days" };
    const gainZar = D(10_000);
    const proceeds = D(1000).plus(gainZar.div(ZA_USD_RATE.rate)).toString();
    const r = readLedger({
      wallets,
      opening: [opening(MAIN, USDC, "1000", "1000"), opening(MAIN, DEAD, "5", "0")],
      events: [
        // Sells a nil-valued token for nothing: the row is priced at nil.
        swap(MAIN, "2026-05-01T10:00:00Z", leg(DEAD, "5", "0", nil), leg(USDC, "0", "0", nil)),
        // Sells a priced token at a gain: the row is priced at a trade.
        swap(MAIN, "2026-06-01T10:00:00Z", leg(USDC, "1000", proceeds), leg(USDC, proceeds, proceeds)),
      ],
    });
    const report = computeZa2027(r);

    const nilRow = report.rows.find((row) => row.disposal.mint === DEAD);
    const pricedRow = report.rows.find((row) => row.disposal.mint === USDC);
    expect(nilRow, "nil-priced disposal row").toBeDefined();
    expect(pricedRow, "priced disposal row").toBeDefined();

    expect(nilRow?.disposal.price.kind).toBe("nil");
    expect(nilRow?.rules).toEqual(["za-swap", "za-fifo", "za-rate", "nil"]);
    expect(nilRow?.rules).toContain("nil");

    expect(pricedRow?.disposal.price.kind).not.toBe("nil");
    expect(pricedRow?.rules).toEqual(["za-swap", "za-fifo", "za-rate"]);
    expect(pricedRow?.rules).not.toContain("nil");
  });
});
