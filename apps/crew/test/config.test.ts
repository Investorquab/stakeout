import { describe, expect, it } from "vitest";
import { DEFAULT_CONFIG, parseConfig, writerArgv } from "../src/config.js";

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
