import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { DEFAULT_CONFIG, loadConfig, parseConfig, writerArgv } from "../src/config.js";

describe("the default writer", () => {
  const argv = (env: NodeJS.ProcessEnv) => writerArgv(DEFAULT_CONFIG.writer.command, "/n/task.md", env);

  it("runs Tirion unattended and bounded", () => {
    expect(argv({})).toEqual([
      "tirion",
      "--prompt",
      "@/n/task.md",
      "--format",
      "jsonl",
      "--access",
      "workspace",
      "--allow-network",
      "--prompt-permission-mode",
      "allow-and-record",
      "--build-base-model",
      "~anthropic/claude-sonnet-latest",
      "--timeout",
      "420",
      "--max-model-requests",
      "25",
    ]);
    expect(DEFAULT_CONFIG.writer.timeoutMs).toBe(480_000);
    expect(DEFAULT_CONFIG.writer.passEnv).toEqual(
      expect.arrayContaining(["SSL_CERT_FILE", "NODE_EXTRA_CA_CERTS"]),
    );
  });

  it("takes its model from STAKEOUT_WRITER_MODEL", () => {
    expect(argv({ STAKEOUT_WRITER_MODEL: "some/model" })).toContain("some/model");
  });
});

describe("workspaceRoot", () => {
  /** Loads a config with this `workspaceRoot` for the target `<temp>/packages/p`. */
  function load(workspaceRoot: unknown) {
    const root = mkdtempSync(path.join(tmpdir(), "stakeout-config-"));
    try {
      const target = path.join(root, "packages/p");
      mkdirSync(path.join(target, "src"), { recursive: true });
      mkdirSync(path.join(root, "packages/other"));
      writeFileSync(path.join(target, "stakeout.config.json"), JSON.stringify({ workspaceRoot }));
      return loadConfig(target).config.workspaceRoot;
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }

  it("defaults to the target", () => {
    expect(parseConfig({}).workspaceRoot).toBe(".");
  });

  it.each([".", "..", "../.."])("accepts %j", (workspaceRoot) => {
    expect(load(workspaceRoot)).toBe(workspaceRoot);
  });

  it.each(["src", "../other", "../missing"])("refuses %j, which is not above the target", (workspaceRoot) => {
    expect(() => load(workspaceRoot)).toThrow("stakeout.config.json: workspaceRoot");
  });

  it.each(["", 2, null])("refuses %j", (workspaceRoot) => {
    expect(() => load(workspaceRoot)).toThrow("workspaceRoot must be a non-empty string");
  });
});

describe("prices", () => {
  it("keeps the defaults beside the target's own, which win", () => {
    const price = { inputPerMillionUsd: 1, outputPerMillionUsd: 2 };
    const { prices } = parseConfig({ prices: { "~anthropic/claude-haiku-latest": price, other: price } });

    expect(prices).toEqual({
      "~anthropic/claude-haiku-latest": price,
      "~anthropic/claude-sonnet-latest": { inputPerMillionUsd: 2, outputPerMillionUsd: 10 },
      other: price,
    });
  });
});
