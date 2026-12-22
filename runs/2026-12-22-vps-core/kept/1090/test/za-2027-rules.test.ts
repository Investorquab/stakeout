import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import { computeZa2027 } from "../src/packs/za-2027";
import { leg, MAIN, opening, swap, USDC } from "./build";
import { BONK, DEAD } from "./build";

const TOK = "TokenMint1111111111111111111111111111111111";
const wallets = [{ address: MAIN, label: "Main", proof: "signed" as const }];
const nil = { kind: "nil" as const, evidence: "pool had no trades for 30 days" };

describe("South Africa 2027: per-disposal rules", () => {
  it("tags only a nil-priced disposal with the nil rule", () => {
    const r = readLedger({
      wallets,
      opening: [opening(MAIN, DEAD, "5", "0"), opening(MAIN, TOK, "1000", "1000")],
      events: [
        // Nil-priced sale of DEAD for nil-priced BONK, inside 2026/27.
        swap(MAIN, "2026-04-01T10:00:00Z", leg(DEAD, "5", "0", nil), leg(BONK, "1", "0", nil)),
        // Priced sale of TOK for USDC, inside 2026/27.
        swap(MAIN, "2026-06-01T10:00:00Z", leg(TOK, "1000", "1500"), leg(USDC, "1500", "1500")),
      ],
    });
    const report = computeZa2027(r);

    const nilRow = report.rows.find((row) => row.disposal.mint === DEAD);
    const pricedRow = report.rows.find((row) => row.disposal.mint === TOK);
    expect(nilRow?.disposal.price.kind).toBe("nil");
    expect(pricedRow?.disposal.price.kind).toBe("trade");

    expect(nilRow?.rules).toEqual(["za-swap", "za-fifo", "za-rate", "nil"]);
    expect(pricedRow?.rules).toEqual(["za-swap", "za-fifo", "za-rate"]);
    expect(nilRow?.rules).toContain("nil");
    expect(pricedRow?.rules).not.toContain("nil");
  });
});
