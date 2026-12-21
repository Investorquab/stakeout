// A stand-in test writer for the sample project: reads the task file, writes a test into the cwd.
import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

/** `file` resolved, or an exit when that is not inside `base`. */
function inside(base, file) {
  const resolved = path.resolve(file);
  if (!base || !resolved.startsWith(path.resolve(base) + path.sep)) {
    console.error(`Refused the path ${file}: not inside ${base || "a known folder"}`);
    process.exit(1);
  }
  return resolved;
}

const taskFile = inside(process.env.STAKEOUT_TASKS_DIR, process.argv[2] ?? "");
if (path.extname(taskFile) !== ".md") {
  console.error(`Refused the path ${taskFile}: not a .md task file`);
  process.exit(1);
}
const task = readFileSync(taskFile, "utf8");
const id = /^Mutant id: (.+)$/m.exec(task)?.[1];
const key = /^Mutant key: (.+)$/m.exec(task)?.[1];
// Test hooks, set through the config's `writer.env`.
const { FAKE_INVOCATIONS, FAKE_WAIT_ID, FAKE_WAIT_FLAG, FAKE_STRONG_FIRST } = process.env;
if (FAKE_INVOCATIONS) {
  appendFileSync(inside(tmpdir(), FAKE_INVOCATIONS), `${id}\n`);
}
if (FAKE_WAIT_FLAG && id === FAKE_WAIT_ID) {
  const flag = inside(tmpdir(), FAKE_WAIT_FLAG);
  writeFileSync(`${flag}.waiting`, "");
  while (!existsSync(flag)) {
    await sleep(50);
  }
}
const retry = FAKE_STRONG_FIRST === "1" || task.includes("Your previous test was refused:");

const test = (module, names, body) => `import { expect, it } from "vitest";
import { ${names} } from "../src/${module}.js";

it("catches mutant ${id}", () => {
  ${body}
});
`;

// Passes on the real code and on any mutant of it.
const weak = test("cart", "shipping", "expect(shipping(100)).toBeDefined();");

const tests = {
  'src/cart.js:9 "item.price / item.qty"': () =>
    test("cart", "subtotal", "expect(subtotal([{ price: 120, qty: 3 }])).toBe(360);"),
  // Weak first, good once the referee has said so.
  'src/cart.js:15 "total <= FREE_SHIPPING_FROM"': () =>
    retry ? test("cart", "shipping", "expect(shipping(5000)).toBe(0);") : weak,
  'src/cart.js:26 "total + SHIPPING_FEE"': () =>
    test("cart", "applyDiscount", 'expect(applyDiscount(6000, "FREESHIP")).toBe(5500);'),
  'src/cart.js:33 "sum - shipping(sum)"': () =>
    test("cart", "total", "expect(total([{ price: 1000, qty: 1 }])).toBe(1500);"),
  // Deliberately weak both times.
  'src/stock.js:18 "onHand <= item.qty"': () => weak,
};

const make = tests[key];
if (make === undefined) {
  console.error(`No test for ${key}`);
  process.exit(1);
}
writeFileSync(inside("test", `test/mutant-${id}.test.js`), make());
