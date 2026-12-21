// A stand-in test writer for the sample project: reads the task file, writes a test into the cwd.
import { readFileSync, writeFileSync } from "node:fs";

const task = readFileSync(process.argv[2], "utf8");
const id = /^Mutant id: (.+)$/m.exec(task)?.[1];
const key = /^Mutant key: (.+)$/m.exec(task)?.[1];
const retry = task.includes("Your previous test was refused:");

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
writeFileSync(`test/mutant-${id}.test.js`, make());
