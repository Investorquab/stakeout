import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import { computeZa2027 } from "../src/packs/za-2027";
import { BOT, leg, MAIN, move, opening, swap, USDC } from "./build";

const TOK = "TokenMint1111111111111111111111111111111111";
const wallets = [
  { address: MAIN, label: "Main", proof: "signed" as const },
  { address: BOT, label: "Bot", proof: "signed" as const },
];
const BASE = ["za-swap", "za-fifo", "za-rate"];
const nil = { kind: "nil" as const, evidence: "pool had no trades for 30 days" };

/** The 2027-year rows for TOK sales, from a ledger built by `events`. Lots of TOK are held from before the year. */
function tokRows(events: Parameters<typeof readLedger>[0]["events"]) {
  const reading = readLedger({
    wallets,
    opening: [opening(MAIN, TOK, "1000", "1000")],
    events,
  });
  return computeZa2027(reading).rows.filter((r) => r.disposal.mint === TOK);
}

describe("South Africa 2027: rule tags on each disposal", () => {
  it("tags a plain in-year sale with the three base rules and nothing else", () => {
    const rows = tokRows([
      swap(MAIN, "2026-06-01T10:00:00Z", leg(TOK, "1000", "1500"), leg(USDC, "1500", "1500")),
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.rules).toStrictEqual(BASE);
  });

  it("adds own-move when the cost was paid in another wallet", () => {
    const rows = tokRows([
      ...move(MAIN, BOT, "2026-04-15T10:00:00Z", leg(TOK, "1000", "1000")),
      swap(BOT, "2026-06-01T10:00:00Z", leg(TOK, "1000", "1500"), leg(USDC, "1500", "1500")),
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.disposal.costFromOtherWallet).toBe(true);
    expect(rows[0]?.rules).toStrictEqual([...BASE, "own-move"]);
  });

  it("adds nil when the sold token has a nil price", () => {
    const rows = tokRows([
      swap(MAIN, "2026-06-01T10:00:00Z", leg(TOK, "1000", "0", nil), leg(USDC, "1", null)),
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.disposal.price.kind).toBe("nil");
    expect(rows[0]?.rules).toStrictEqual([...BASE, "nil"]);
  });

  it("adds both own-move and nil together, and never emits an empty-string rule", () => {
    const rows = tokRows([
      ...move(MAIN, BOT, "2026-04-15T10:00:00Z", leg(TOK, "1000", "1000")),
      swap(BOT, "2026-06-01T10:00:00Z", leg(TOK, "1000", "0", nil), leg(USDC, "1", null)),
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.rules).toStrictEqual([...BASE, "own-move", "nil"]);
    expect(rows[0]?.rules).not.toContain("");
  });
});
