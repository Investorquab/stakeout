import { describe, expect, it } from "vitest";
import { readLedger } from "../src/ledger";
import { computeZa2027 } from "../src/packs/za-2027";
import { BOT, BONK, DEAD, leg, MAIN, move, opening, swap, USDC } from "./build";

const wallets = [
  { address: MAIN, label: "Main", proof: "signed" as const },
  { address: BOT, label: "Bot", proof: "signed" as const },
];

describe("South Africa 2027: own-move rule", () => {
  it("is attached only to a sale whose cost came from another of your wallets", () => {
    const reading = readLedger({
      wallets,
      opening: [opening(MAIN, USDC, "1000", "1000")],
      events: [
        // Bought BONK in the main wallet, moved it to the bot wallet, sold it there: cost is from another wallet.
        swap(MAIN, "2026-04-01T09:00:00Z", leg(USDC, "100", "100"), leg(BONK, "1000", "100")),
        ...move(MAIN, BOT, "2026-04-02T09:00:00Z", leg(BONK, "1000", "100")),
        swap(BOT, "2026-05-02T12:00:00Z", leg(BONK, "1000", "150"), leg(USDC, "150", "150")),
        // Bought DEAD in the main wallet and sold it there: cost is from the same wallet.
        swap(MAIN, "2026-05-03T09:00:00Z", leg(USDC, "200", "200"), leg(DEAD, "100", "200")),
        swap(MAIN, "2026-05-04T09:00:00Z", leg(DEAD, "100", "250"), leg(USDC, "250", "250")),
      ],
    });

    const report = computeZa2027(reading);
    const rowsFor = (mint: string) => report.rows.filter((r) => r.disposal.mint === mint);

    const [moved] = rowsFor(BONK);
    const [local] = rowsFor(DEAD);
    expect(moved?.disposal.costFromOtherWallet).toBe(true);
    expect(moved?.rules).toContain("own-move");
    expect(local?.disposal.costFromOtherWallet).toBe(false);
    expect(local?.rules).not.toContain("own-move");
  });
});
