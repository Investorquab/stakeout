import { describe, expect, it } from "vitest";
import { pairMoves } from "../src/ledger";
import type { TransferEvent } from "../src/types";
import { BONK, BOT, leg, MAIN, move, STRANGER, t } from "./build";

describe("pairMoves with an unmatched incoming transfer", () => {
  it("reports a lone 'in' transfer as an unpaired move from its counterparty", () => {
    const inn: TransferEvent = {
      kind: "transfer",
      id: "lone:in",
      sig: "lone-sig",
      wallet: MAIN,
      time: t("2026-01-05T00:00:00Z"),
      direction: "in",
      counterparty: STRANGER,
      leg: leg(BONK, "5", "5"),
    } as TransferEvent;

    const moves = pairMoves([inn]);

    expect(moves).toHaveLength(1);
    const m = moves[0];
    expect(m?.from).toBe(STRANGER);
    expect(m?.to).toBe(MAIN);
    expect(m?.mint).toBe(BONK);
    expect(m?.symbol).toBe(inn.leg.symbol);
    expect(m?.qty.toString()).toBe(inn.leg.amount.toString());
    expect(m?.time).toBe(inn.time);
    expect(m?.sig).toBe("lone-sig");
    expect(m?.paired).toBe(false);
  });

  it("leaves an 'in' transfer unpaired when its matching 'out' is outside the window", () => {
    const [out, inn] = move(MAIN, BOT, "2026-01-01T00:00:00Z", leg(BONK, "7", "7"));
    if (!out || !inn) throw new Error("builder");
    const far = { ...inn, id: "far:in", sig: "far", time: out.time + 3600 };

    const moves = pairMoves([out, far]);

    const lone = moves.find((m) => m.sig === "far");
    expect(lone?.from).toBe(MAIN);
    expect(lone?.to).toBe(BOT);
    expect(lone?.paired).toBe(false);
    expect(lone?.qty.toString()).toBe(far.leg.amount.toString());
    expect(lone?.time).toBe(far.time);
    expect(lone?.sig).toBe("far");
  });
});
