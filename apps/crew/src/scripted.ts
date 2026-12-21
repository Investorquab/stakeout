import { fileURLToPath } from "node:url";
import type { ModelProvider } from "@future-agi/omega-core";
import { functionModel } from "@future-agi/omega-core/testing";

/** The stand-ins `--scripted` uses on the sample project, so a night needs no network or keys. */

export const SCRIPTED_WRITER = [
  process.execPath,
  fileURLToPath(new URL("../test/fake-writer.mjs", import.meta.url)),
  "{taskFile}",
];

/** Sample survivors the fake writer has a test for, as `file:line "replacement"`. */
const WRITE = new Set([
  'src/cart.js:9 "item.price / item.qty"',
  'src/cart.js:15 "total <= FREE_SHIPPING_FROM"',
  'src/cart.js:26 "total + SHIPPING_FEE"',
  'src/cart.js:33 "sum - shipping(sum)"',
  'src/stock.js:18 "onHand <= item.qty"',
]);

const HARMLESS = new Map([
  ['src/stock.js:19 "``"', "Only the wording of the error message changes; the same error is still thrown."],
]);

export function scriptedOpening(): ModelProvider {
  return functionModel({
    id: "opening",
    respond: () => ({
      content:
        "The crew went through the roll while you slept.\nSee who was caught and who is still at large.",
      usage: { inputTokens: 100, outputTokens: 30, providerReportedCost: 0.0001 },
    }),
  });
}

export function scriptedTriage(): ModelProvider {
  return functionModel({
    id: "triage",
    respond: (request) => {
      const text = request.messages.map((message) => JSON.stringify(message.content)).join("\n");
      // The message content is JSON-encoded above, so decode the key line back.
      const encoded = /Mutant key: (.*?)\\n/.exec(text)?.[1] ?? "";
      const key = JSON.parse(`"${encoded}"`) as string;
      const harmless = HARMLESS.get(key);
      const answer = WRITE.has(key)
        ? { decision: "write", reason: "a test can see it", hint: "Assert the exact value." }
        : harmless
          ? { decision: "harmless", reason: harmless, hint: "" }
          : { decision: "skip", reason: "the scripted crew has no test for this mutant", hint: "" };
      return {
        content: JSON.stringify(answer),
        usage: { inputTokens: 500, outputTokens: 50, providerReportedCost: 0.0001 },
      };
    },
  });
}
