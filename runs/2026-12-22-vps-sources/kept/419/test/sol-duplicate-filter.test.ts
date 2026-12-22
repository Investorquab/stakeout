import { D, SOL_MINT, type TransferEvent } from "@owo/core";
import { describe, expect, it } from "vitest";
import type { CgTransfer } from "../src/coingecko";
import { NATIVE_SOL, walletEvents } from "../src/normalize";

const ME = "D1jViQ9EoaAF84hkwjsF8cGNPzKawh65Wzqr8panBFJM";
const OTHER = "2ugbZwoLP5tQdg8vPxDM8xEAg4wLXW5RJ2dvZUGNBALU";
const OUTSIDE = "OutsideWa11et333333333333333333333333333333";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const SIG = "sigX";

describe("RPC SOL duplicate filter", () => {
  it("removes only the SOL RPC duplicate and keeps a same-signature token event", () => {
    // CoinGecko returned a native SOL move for SIG; there is no trade for SIG.
    const transfers: CgTransfer[] = [
      {
        id: "cg-sol-1",
        type: "transfer",
        attributes: {
          block_number: 1,
          tx_hash: SIG,
          direction: "out",
          token_address: NATIVE_SOL,
          amount_raw: "500000000",
          amount: "0.5",
          block_timestamp: "2026-12-13T10:00:00Z",
          from_address: ME,
          to_address: OTHER,
          name: null,
          symbol: null,
          decimals: 9,
        },
      },
    ];
    const sol = (id: string, sig: string): TransferEvent => ({
      kind: "transfer",
      id,
      wallet: ME,
      time: 1786183200,
      sig,
      direction: "out",
      counterparty: OTHER,
      leg: { mint: SOL_MINT, symbol: "SOL", amount: D("0.5"), usd: null, price: { kind: "missing" } },
    });
    // The RPC read repeats the SOL move for SIG (duplicate, must go) ...
    const rpcSolDuplicate = sol(`${SIG}:sol:0`, SIG);
    // ... and reads a USDC leg in the same transaction, to a wallet outside the group (must stay).
    const usdcLeg: TransferEvent = {
      kind: "transfer",
      id: `${SIG}:usdc:1`,
      wallet: ME,
      time: 1786183200,
      sig: SIG,
      direction: "in",
      counterparty: OUTSIDE,
      leg: { mint: USDC, symbol: "USDC", amount: D("25"), usd: null, price: { kind: "missing" } },
    };
    // An unrelated SOL RPC move for another signature is kept too.
    const otherSol = sol("otherSig:sol:0", "otherSig");

    const events = walletEvents(ME, [], transfers, [rpcSolDuplicate, usdcLeg, otherSol], new Map());
    const ids = events.map((e) => e.id);

    expect(ids).toContain(`${SIG}:usdc:1`);
    expect(ids).toContain("otherSig:sol:0");
    expect(ids).not.toContain(`${SIG}:sol:0`);
    expect(events.filter((e) => e.sig === SIG && e.kind === "transfer" && e.leg.mint === SOL_MINT)).toHaveLength(
      1,
    );
    expect(events.filter((e) => e.sig === SIG && e.kind === "transfer" && e.leg.mint === USDC)).toHaveLength(1);
  });
});
