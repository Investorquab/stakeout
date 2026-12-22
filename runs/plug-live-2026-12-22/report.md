# Night plug-live-2026-12-22

> Tests were kept for mutants in both cart.js and stock.js, and none remain uncaught.
> The process crashed during the night, so this report may be incomplete.
> (written by the crew's model)

Score: 54.9% → 100% (projected: 28 killed + 23 kept of 51)
Cost: $0.2152. Crashes: 1. Resumes: 1.

## Timeline

- 2026-12-22 14:47:39Z started
- 2026-12-22 14:48:48Z crashed (last seen 2026-12-22 14:48:37Z), picked up at mutant 5
- 2026-12-22 14:58:15Z finished

## CAUGHT (23)

### src/cart.js:9 ArithmeticOperator

Test: test/subtotal-quantity.test.js

```diff
--- a/src/cart.js
+++ b/src/cart.js
@@ -7,5 +7,5 @@
   let sum = 0;
   for (const item of items) {
-    sum += item.price * item.qty;
+    sum += item.price / item.qty;
   }
   return sum;
```

```js
import { describe, expect, it } from "vitest";
import { subtotal } from "../src/cart.js";

describe("subtotal quantities", () => {
  it("multiplies price by qty for a single item with qty > 1", () => {
    expect(subtotal([{ sku: "x", price: 5, qty: 3 }])).toBe(15);
  });

  it("sums price * qty across items with differing prices and quantities", () => {
    const cart = [
      { sku: "a", price: 5, qty: 3 },
      { sku: "b", price: 120, qty: 3 },
      { sku: "c", price: 250, qty: 2 },
    ];
    expect(subtotal(cart)).toBe(15 + 360 + 500);
  });
});
```

### src/cart.js:8 BlockStatement

Test: test/subtotal-loop.test.js

```diff
--- a/src/cart.js
+++ b/src/cart.js
@@ -6,7 +6,5 @@
 export function subtotal(items) {
   let sum = 0;
-  for (const item of items) {
-    sum += item.price * item.qty;
-  }
+  for (const item of items) {}
   return sum;
 }
```

```js
import { describe, expect, it } from "vitest";
import { subtotal } from "../src/cart.js";

describe("subtotal loop body", () => {
  it("sums price times qty across every item", () => {
    expect(
      subtotal([
        { price: 2, qty: 3 },
        { price: 5, qty: 1 },
      ]),
    ).toBe(11);
  });

  it("gives a nonzero value for a non-empty cart", () => {
    expect(subtotal([{ price: 120, qty: 3 }])).not.toBe(0);
  });
});
```

### src/cart.js:15 ConditionalExpression

Test: test/cart-shipping-boundary.test.js

```diff
--- a/src/cart.js
+++ b/src/cart.js
@@ -13,5 +13,5 @@
 
 export function shipping(total) {
-  if (total < FREE_SHIPPING_FROM) {
+  if (true) {
     return SHIPPING_FEE;
   }
```

```js
import { describe, expect, it } from "vitest";
import {
  FREE_SHIPPING_FROM,
  SHIPPING_FEE,
  shipping,
} from "../src/cart.js";

describe("shipping threshold", () => {
  it("charges SHIPPING_FEE just below FREE_SHIPPING_FROM", () => {
    expect(shipping(FREE_SHIPPING_FROM - 1)).toBe(SHIPPING_FEE);
  });

  it("is free exactly at FREE_SHIPPING_FROM", () => {
    expect(shipping(FREE_SHIPPING_FROM)).toBe(0);
  });

  it("is free well above FREE_SHIPPING_FROM", () => {
    expect(shipping(FREE_SHIPPING_FROM + 1000)).toBe(0);
  });
});
```

### src/cart.js:15 EqualityOperator

Test: test/shipping-boundary.test.js

```diff
--- a/src/cart.js
+++ b/src/cart.js
@@ -13,5 +13,5 @@
 
 export function shipping(total) {
-  if (total < FREE_SHIPPING_FROM) {
+  if (total <= FREE_SHIPPING_FROM) {
     return SHIPPING_FEE;
   }
```

```js
import { describe, expect, it } from "vitest";
import { FREE_SHIPPING_FROM, SHIPPING_FEE, shipping } from "../src/cart.js";

describe("shipping threshold boundary", () => {
  it("grants free shipping exactly at the threshold (inclusive)", () => {
    expect(shipping(FREE_SHIPPING_FROM)).toBe(0);
  });

  it("still charges the fee one cent below the threshold", () => {
    expect(shipping(FREE_SHIPPING_FROM - 1)).toBe(SHIPPING_FEE);
  });
});
```

### src/cart.js:25 ConditionalExpression

Test: test/cart-freeship.test.js

```diff
--- a/src/cart.js
+++ b/src/cart.js
@@ -23,5 +23,5 @@
     return Math.round(total * 0.9);
   }
-  if (code === "FREESHIP" && total >= FREE_SHIPPING_FROM) {
+  if (false) {
     return total - SHIPPING_FEE;
   }
```

```js
import { describe, expect, it } from "vitest";
import { FREE_SHIPPING_FROM, SHIPPING_FEE, applyDiscount } from "../src/cart.js";

describe("FREESHIP discount", () => {
  it("removes the shipping fee at or above the threshold", () => {
    expect(applyDiscount(6000, "FREESHIP")).toBe(6000 - SHIPPING_FEE);
    expect(applyDiscount(FREE_SHIPPING_FROM, "FREESHIP")).toBe(
      FREE_SHIPPING_FROM - SHIPPING_FEE,
    );
  });

  it("leaves the total unchanged below the threshold", () => {
    expect(applyDiscount(FREE_SHIPPING_FROM - 1, "FREESHIP")).toBe(
      FREE_SHIPPING_FROM - 1,
    );
  });

  it("leaves the total unchanged for a different code", () => {
    expect(applyDiscount(6000, "NOPE")).toBe(6000);
  });
});
```

### src/cart.js:25 LogicalOperator

Test: test/freeshipping.test.js

```diff
--- a/src/cart.js
+++ b/src/cart.js
@@ -23,5 +23,5 @@
     return Math.round(total * 0.9);
   }
-  if (code === "FREESHIP" && total >= FREE_SHIPPING_FROM) {
+  if (code === "FREESHIP" || total >= FREE_SHIPPING_FROM) {
     return total - SHIPPING_FEE;
   }
```

```js
import { describe, expect, it } from "vitest";
import {
  FREE_SHIPPING_FROM,
  SHIPPING_FEE,
  applyDiscount,
} from "../src/cart.js";

describe("FREESHIP discount", () => {
  it("takes the shipping fee off when the total reaches the threshold", () => {
    expect(applyDiscount(FREE_SHIPPING_FROM, "FREESHIP")).toBe(
      FREE_SHIPPING_FROM - SHIPPING_FEE,
    );
  });

  it("leaves the total unchanged just below the threshold", () => {
    expect(applyDiscount(FREE_SHIPPING_FROM - 1, "FREESHIP")).toBe(
      FREE_SHIPPING_FROM - 1,
    );
  });

  it("leaves the total unchanged for an unknown code at the threshold", () => {
    expect(applyDiscount(FREE_SHIPPING_FROM, "NOTACODE")).toBe(
      FREE_SHIPPING_FROM,
    );
  });
});
```

### src/cart.js:25 ConditionalExpression

Test: test/cart-freeship-code.test.js

```diff
--- a/src/cart.js
+++ b/src/cart.js
@@ -23,5 +23,5 @@
     return Math.round(total * 0.9);
   }
-  if (code === "FREESHIP" && total >= FREE_SHIPPING_FROM) {
+  if (true && total >= FREE_SHIPPING_FROM) {
     return total - SHIPPING_FEE;
   }
```

```js
import { describe, expect, it } from "vitest";
import { FREE_SHIPPING_FROM, SHIPPING_FEE, applyDiscount } from "../src/cart.js";

describe("applyDiscount free shipping code", () => {
  it("does not waive shipping for other codes at the free-shipping threshold", () => {
    const total = FREE_SHIPPING_FROM;
    expect(applyDiscount(total, "OTHER")).toBe(total);
    expect(applyDiscount(total, "")).toBe(total);
    expect(applyDiscount(total, undefined)).toBe(total);
  });

  it("waives shipping for FREESHIP at the same threshold total", () => {
    const total = FREE_SHIPPING_FROM;
    expect(applyDiscount(total, "FREESHIP")).toBe(total - SHIPPING_FEE);
  });
});
```

### src/cart.js:25 EqualityOperator

Test: test/cart-freeship.test.js

```diff
--- a/src/cart.js
+++ b/src/cart.js
@@ -23,5 +23,5 @@
     return Math.round(total * 0.9);
   }
-  if (code === "FREESHIP" && total >= FREE_SHIPPING_FROM) {
+  if (code !== "FREESHIP" && total >= FREE_SHIPPING_FROM) {
     return total - SHIPPING_FEE;
   }
```

```js
import { describe, expect, it } from "vitest";
import { applyDiscount, FREE_SHIPPING_FROM, SHIPPING_FEE } from "../src/cart.js";

describe("FREESHIP discount", () => {
  it("leaves the total unchanged for unknown codes at or above the threshold", () => {
    expect(applyDiscount(FREE_SHIPPING_FROM, "BOGUS")).toBe(FREE_SHIPPING_FROM);
    expect(applyDiscount(FREE_SHIPPING_FROM + 1000, "BOGUS")).toBe(FREE_SHIPPING_FROM + 1000);
    expect(applyDiscount(FREE_SHIPPING_FROM + 1000, undefined)).toBe(FREE_SHIPPING_FROM + 1000);
  });

  it("takes the shipping fee off FREESHIP at or above the threshold", () => {
    expect(applyDiscount(FREE_SHIPPING_FROM, "FREESHIP")).toBe(FREE_SHIPPING_FROM - SHIPPING_FEE);
    expect(applyDiscount(6000, "FREESHIP")).toBe(6000 - SHIPPING_FEE);
  });

  it("leaves the total unchanged for FREESHIP below the threshold", () => {
    expect(applyDiscount(FREE_SHIPPING_FROM - 1, "FREESHIP")).toBe(FREE_SHIPPING_FROM - 1);
  });
});
```

### src/cart.js:25 StringLiteral

Test: test/freeship.test.js

```diff
--- a/src/cart.js
+++ b/src/cart.js
@@ -23,5 +23,5 @@
     return Math.round(total * 0.9);
   }
-  if (code === "FREESHIP" && total >= FREE_SHIPPING_FROM) {
+  if (code === "" && total >= FREE_SHIPPING_FROM) {
     return total - SHIPPING_FEE;
   }
```

```js
import { describe, expect, it } from "vitest";
import { applyDiscount, FREE_SHIPPING_FROM, SHIPPING_FEE } from "../src/cart.js";

describe("FREESHIP discount", () => {
  it("removes the shipping fee at and above the threshold", () => {
    expect(applyDiscount(FREE_SHIPPING_FROM, "FREESHIP")).toBe(
      FREE_SHIPPING_FROM - SHIPPING_FEE,
    );
    expect(applyDiscount(9000, "FREESHIP")).toBe(9000 - SHIPPING_FEE);
  });

  it("leaves the total unchanged below the threshold", () => {
    expect(applyDiscount(FREE_SHIPPING_FROM - 1, "FREESHIP")).toBe(
      FREE_SHIPPING_FROM - 1,
    );
  });

  it("does not apply the FREESHIP fee waiver to an empty code", () => {
    expect(applyDiscount(9000, "")).toBe(9000);
    expect(applyDiscount(FREE_SHIPPING_FROM, "")).toBe(FREE_SHIPPING_FROM);
  });
});
```

### src/cart.js:25 ConditionalExpression

Test: test/freeship-boundary.test.js

```diff
--- a/src/cart.js
+++ b/src/cart.js
@@ -23,5 +23,5 @@
     return Math.round(total * 0.9);
   }
-  if (code === "FREESHIP" && total >= FREE_SHIPPING_FROM) {
+  if (code === "FREESHIP" && true) {
     return total - SHIPPING_FEE;
   }
```

```js
import { describe, expect, it } from "vitest";
import { FREE_SHIPPING_FROM, SHIPPING_FEE, applyDiscount } from "../src/cart.js";

describe("FREESHIP discount boundary", () => {
  it("leaves the total unchanged just below FREE_SHIPPING_FROM", () => {
    const total = FREE_SHIPPING_FROM - 1;
    expect(applyDiscount(total, "FREESHIP")).toBe(total);
  });

  it("removes the shipping fee at exactly FREE_SHIPPING_FROM", () => {
    expect(applyDiscount(FREE_SHIPPING_FROM, "FREESHIP")).toBe(
      FREE_SHIPPING_FROM - SHIPPING_FEE,
    );
  });
});
```

### src/cart.js:25 EqualityOperator

Test: test/freeship-boundary.test.js

```diff
--- a/src/cart.js
+++ b/src/cart.js
@@ -23,5 +23,5 @@
     return Math.round(total * 0.9);
   }
-  if (code === "FREESHIP" && total >= FREE_SHIPPING_FROM) {
+  if (code === "FREESHIP" && total < FREE_SHIPPING_FROM) {
     return total - SHIPPING_FEE;
   }
```

```js
import { describe, expect, it } from "vitest";
import {
  applyDiscount,
  FREE_SHIPPING_FROM,
  SHIPPING_FEE,
} from "../src/cart.js";

describe("FREESHIP boundary", () => {
  it("leaves the total unchanged just below FREE_SHIPPING_FROM", () => {
    const total = FREE_SHIPPING_FROM - 1;
    expect(applyDiscount(total, "FREESHIP")).toBe(total);
  });

  it("removes the shipping fee exactly at FREE_SHIPPING_FROM", () => {
    const total = FREE_SHIPPING_FROM;
    expect(applyDiscount(total, "FREESHIP")).toBe(total - SHIPPING_FEE);
  });

  it("removes the shipping fee above FREE_SHIPPING_FROM", () => {
    const total = FREE_SHIPPING_FROM + 1000;
    expect(applyDiscount(total, "FREESHIP")).toBe(total - SHIPPING_FEE);
  });
});
```

### src/cart.js:25 EqualityOperator

Test: test/cart-freeship-threshold.test.js

```diff
--- a/src/cart.js
+++ b/src/cart.js
@@ -23,5 +23,5 @@
     return Math.round(total * 0.9);
   }
-  if (code === "FREESHIP" && total >= FREE_SHIPPING_FROM) {
+  if (code === "FREESHIP" && total > FREE_SHIPPING_FROM) {
     return total - SHIPPING_FEE;
   }
```

```js
import { describe, expect, it } from "vitest";
import { FREE_SHIPPING_FROM, SHIPPING_FEE, applyDiscount } from "../src/cart.js";

describe("FREESHIP threshold", () => {
  it("applies the discount at exactly the threshold", () => {
    expect(applyDiscount(FREE_SHIPPING_FROM, "FREESHIP")).toBe(FREE_SHIPPING_FROM - SHIPPING_FEE);
  });

  it("leaves the total unchanged just below the threshold", () => {
    expect(applyDiscount(FREE_SHIPPING_FROM - 1, "FREESHIP")).toBe(FREE_SHIPPING_FROM - 1);
  });
});
```

### src/cart.js:25 BlockStatement

Test: test/freeship.test.js

```diff
--- a/src/cart.js
+++ b/src/cart.js
@@ -23,7 +23,5 @@
     return Math.round(total * 0.9);
   }
-  if (code === "FREESHIP" && total >= FREE_SHIPPING_FROM) {
-    return total - SHIPPING_FEE;
-  }
+  if (code === "FREESHIP" && total >= FREE_SHIPPING_FROM) {}
   return total;
 }
```

```js
import { describe, expect, it } from "vitest";
import { applyDiscount } from "../src/cart.js";

// SHIPPING_FEE = 500, FREE_SHIPPING_FROM = 5000 (see src/cart.js).

describe("FREESHIP discount", () => {
  it("subtracts the shipping fee at the free-shipping threshold", () => {
    expect(applyDiscount(5000, "FREESHIP")).toBe(4500);
  });

  it("subtracts the shipping fee above the threshold", () => {
    expect(applyDiscount(6000, "FREESHIP")).toBe(5500);
  });

  it("leaves a total below the threshold unchanged", () => {
    expect(applyDiscount(4999, "FREESHIP")).toBe(4999);
  });
});
```

### src/cart.js:26 ArithmeticOperator

Test: test/cart-freeship.test.js

```diff
--- a/src/cart.js
+++ b/src/cart.js
@@ -24,5 +24,5 @@
   }
   if (code === "FREESHIP" && total >= FREE_SHIPPING_FROM) {
-    return total - SHIPPING_FEE;
+    return total + SHIPPING_FEE;
   }
   return total;
```

```js
import { describe, expect, it } from "vitest";
import { applyDiscount } from "../src/cart.js";

describe("FREESHIP discount", () => {
  it("subtracts the shipping fee at the free-shipping threshold", () => {
    // threshold is 5000, shipping fee is 500
    expect(applyDiscount(5000, "FREESHIP")).toBe(4500);
  });

  it("subtracts the shipping fee above the threshold", () => {
    expect(applyDiscount(7000, "FREESHIP")).toBe(6500);
  });

  it("returns a total just below the threshold unchanged", () => {
    expect(applyDiscount(4999, "FREESHIP")).toBe(4999);
  });
});
```

### src/cart.js:33 ArithmeticOperator

Test: test/cart-total.test.js

```diff
--- a/src/cart.js
+++ b/src/cart.js
@@ -31,4 +31,4 @@
 export function total(items, code) {
   const sum = subtotal(items);
-  return applyDiscount(sum + shipping(sum), code);
+  return applyDiscount(sum - shipping(sum), code);
 }
```

```js
import { describe, expect, it } from 'vitest';
import { SHIPPING_FEE, shipping, subtotal, total } from '../src/cart.js';

// subtotal 860 is below FREE_SHIPPING_FROM (5000), so shipping is SHIPPING_FEE.
const belowThreshold = [
  { sku: 'apple', price: 120, qty: 3 },
  { sku: 'pear', price: 250, qty: 2 },
];

// subtotal 5000 is at FREE_SHIPPING_FROM, so shipping is 0.
const freeShipping = [{ sku: 'desk', price: 2500, qty: 2 }];

describe('cart total', () => {
  it('adds the exact shipping fee below the free-shipping threshold', () => {
    const sum = subtotal(belowThreshold);
    expect(sum).toBe(860);
    expect(shipping(sum)).toBe(SHIPPING_FEE);
    expect(total(belowThreshold, undefined)).toBe(sum + SHIPPING_FEE);
    expect(total(belowThreshold, undefined)).toBe(1360);
  });

  it('applies a discount code on top of subtotal plus shipping', () => {
    expect(total(belowThreshold, 'SAVE10')).toBe(Math.round(1360 * 0.9));
    expect(total(belowThreshold, 'SAVE10')).toBe(1224);
  });

  it('charges no shipping at the free-shipping threshold', () => {
    const sum = subtotal(freeShipping);
    expect(sum).toBe(5000);
    expect(shipping(sum)).toBe(0);
    expect(total(freeShipping, undefined)).toBe(5000);
  });

  it('applies FREESHIP discount at the free-shipping threshold', () => {
    expect(total(freeShipping, 'FREESHIP')).toBe(5000 - SHIPPING_FEE);
  });
});
```

### src/stock.js:5 BlockStatement

Test: test/canfulfil-shortfall.test.js

```diff
--- a/src/stock.js
+++ b/src/stock.js
@@ -3,10 +3,5 @@
 
 export function canFulfil(stock, items) {
-  for (const item of items) {
-    const onHand = stock[item.sku] ?? 0;
-    if (onHand < item.qty) {
-      return false;
-    }
-  }
+  for (const item of items) {}
   return true;
 }
```

```js
import { describe, expect, it } from "vitest";
import { canFulfil } from "../src/stock.js";

describe("canFulfil shortfall", () => {
  it("returns false when stock on hand is below the requested qty", () => {
    const stock = { A: 1 };
    expect(canFulfil(stock, [{ sku: "A", qty: 2 }])).toBe(false);
  });

  it("returns false when a SKU is missing from stock and qty > 0", () => {
    const stock = { A: 5 };
    expect(canFulfil(stock, [{ sku: "B", qty: 1 }])).toBe(false);
  });

  it("returns false if any one item in the order is short", () => {
    const stock = { A: 5, B: 0 };
    expect(
      canFulfil(stock, [
        { sku: "A", qty: 1 },
        { sku: "B", qty: 1 },
      ]),
    ).toBe(false);
  });

  it("returns true when stock exactly covers the requested qty", () => {
    const stock = { A: 2 };
    expect(canFulfil(stock, [{ sku: "A", qty: 2 }])).toBe(true);
  });
});
```

### src/stock.js:7 ConditionalExpression

Test: test/stock-shortfall.test.js

```diff
--- a/src/stock.js
+++ b/src/stock.js
@@ -5,5 +5,5 @@
   for (const item of items) {
     const onHand = stock[item.sku] ?? 0;
-    if (onHand < item.qty) {
+    if (false) {
       return false;
     }
```

```js
import { describe, expect, it } from "vitest";
import { canFulfil } from "../src/stock.js";

describe("canFulfil shortfall", () => {
  it("returns false when stock on hand is lower than the requested qty", () => {
    expect(canFulfil({ A: 1 }, [{ sku: "A", qty: 2 }])).toBe(false);
  });

  it("returns false when an unknown sku is requested", () => {
    expect(canFulfil({ A: 1 }, [{ sku: "B", qty: 1 }])).toBe(false);
  });

  it("returns false when one item is short even though the others are covered", () => {
    const stock = { A: 5, B: 1 };
    const items = [
      { sku: "A", qty: 1 },
      { sku: "B", qty: 3 },
      { sku: "A", qty: 1 },
    ];
    expect(canFulfil(stock, items)).toBe(false);
  });

  it("returns true when every item is covered", () => {
    const stock = { A: 5, B: 3 };
    const items = [
      { sku: "A", qty: 2 },
      { sku: "B", qty: 3 },
    ];
    expect(canFulfil(stock, items)).toBe(true);
  });
});
```

### src/stock.js:7 EqualityOperator

Test: test/stock-boundary.test.js

```diff
--- a/src/stock.js
+++ b/src/stock.js
@@ -5,5 +5,5 @@
   for (const item of items) {
     const onHand = stock[item.sku] ?? 0;
-    if (onHand < item.qty) {
+    if (onHand <= item.qty) {
       return false;
     }
```

```js
import { describe, expect, it } from "vitest";
import { canFulfil } from "../src/stock.js";

describe("canFulfil boundary", () => {
  it("fulfils an order whose qty exactly equals stock on hand", () => {
    expect(canFulfil({ A: 2 }, [{ sku: "A", qty: 2 }])).toBe(true);
  });

  it("rejects an order one above stock on hand", () => {
    expect(canFulfil({ A: 2 }, [{ sku: "A", qty: 3 }])).toBe(false);
  });
});
```

### src/stock.js:8 BooleanLiteral

Test: test/stock-shortfall.test.js

```diff
--- a/src/stock.js
+++ b/src/stock.js
@@ -6,5 +6,5 @@
     const onHand = stock[item.sku] ?? 0;
     if (onHand < item.qty) {
-      return false;
+      return true;
     }
   }
```

```js
import { describe, expect, it } from "vitest";
import { canFulfil } from "../src/stock.js";

describe("canFulfil shortfalls", () => {
  it("returns false when one item's qty exceeds stock on hand", () => {
    const stock = { apple: 5, pear: 1 };
    expect(
      canFulfil(stock, [
        { sku: "apple", qty: 2 },
        { sku: "pear", qty: 3 },
      ]),
    ).toBe(false);
  });

  it("returns false when the sku is missing from stock", () => {
    expect(canFulfil({ apple: 5 }, [{ sku: "kiwi", qty: 1 }])).toBe(false);
  });

  it("returns true when every item is fully stocked", () => {
    const stock = { apple: 5, pear: 1 };
    expect(
      canFulfil(stock, [
        { sku: "apple", qty: 5 },
        { sku: "pear", qty: 1 },
      ]),
    ).toBe(true);
  });
});
```

### src/stock.js:7 BlockStatement

Test: test/stock-fulfil.test.js

```diff
--- a/src/stock.js
+++ b/src/stock.js
@@ -5,7 +5,5 @@
   for (const item of items) {
     const onHand = stock[item.sku] ?? 0;
-    if (onHand < item.qty) {
-      return false;
-    }
+    if (onHand < item.qty) {}
   }
   return true;
```

```js
import { describe, expect, it } from "vitest";
import { canFulfil } from "../src/stock.js";

describe("canFulfil shortfalls", () => {
  it("returns false when on-hand stock is lower than the requested qty", () => {
    expect(canFulfil({ A: 1 }, [{ sku: "A", qty: 2 }])).toBe(false);
  });

  it("returns false when one item in a multi-item order is short", () => {
    expect(
      canFulfil({ A: 5, B: 1 }, [
        { sku: "A", qty: 2 },
        { sku: "B", qty: 3 },
      ]),
    ).toBe(false);
  });

  it("returns false when a missing SKU (treated as 0) is requested", () => {
    expect(canFulfil({ A: 5 }, [{ sku: "Z", qty: 1 }])).toBe(false);
  });
});
```

### src/stock.js:18 EqualityOperator

Test: test/reserve-exact.test.js

```diff
--- a/src/stock.js
+++ b/src/stock.js
@@ -16,5 +16,5 @@
   for (const item of items) {
     const onHand = next[item.sku] ?? 0;
-    if (onHand < item.qty) {
+    if (onHand <= item.qty) {
       throw new Error(`not enough stock for ${item.sku}: have ${onHand}, need ${item.qty}`);
     }
```

```js
import { describe, expect, it } from "vitest";
import { reserve } from "../src/stock.js";

describe("reserve at exact on-hand quantity", () => {
  it("allows reserving exactly the on-hand quantity and leaves zero", () => {
    expect(() => reserve({ A: 3 }, [{ sku: "A", qty: 3 }])).not.toThrow();
    expect(reserve({ A: 3 }, [{ sku: "A", qty: 3 }])).toEqual({ A: 0 });
  });

  it("still throws when asking one above the on-hand quantity", () => {
    expect(() => reserve({ A: 3 }, [{ sku: "A", qty: 4 }])).toThrow(
      "not enough stock for A: have 3, need 4",
    );
  });
});
```

### src/stock.js:19 StringLiteral

Test: test/stock-shortfall-message.test.js

```diff
--- a/src/stock.js
+++ b/src/stock.js
@@ -17,5 +17,5 @@
     const onHand = next[item.sku] ?? 0;
     if (onHand < item.qty) {
-      throw new Error(`not enough stock for ${item.sku}: have ${onHand}, need ${item.qty}`);
+      throw new Error(``);
     }
     next[item.sku] = onHand - item.qty;
```

```js
import { describe, expect, it } from "vitest";
import { reserve } from "../src/stock.js";

describe("stock shortfall message", () => {
  it("names the sku and both quantities when stock is short", () => {
    expect(() => reserve({ A: 1 }, [{ sku: "A", qty: 3 }])).toThrow(
      "not enough stock for A: have 1, need 3",
    );
  });
});
```

### src/stock.js:21 ArithmeticOperator

Test: test/stock-reserve.test.js

```diff
--- a/src/stock.js
+++ b/src/stock.js
@@ -19,5 +19,5 @@
       throw new Error(`not enough stock for ${item.sku}: have ${onHand}, need ${item.qty}`);
     }
-    next[item.sku] = onHand - item.qty;
+    next[item.sku] = onHand + item.qty;
   }
   return next;
```

```js
import { describe, expect, it } from "vitest";
import { reserve } from "../src/stock.js";

describe("reserve remaining counts", () => {
  it("subtracts the reserved quantity from the on-hand count", () => {
    const result = reserve({ A: 10 }, [{ sku: "A", qty: 3 }]);
    expect(result).toEqual({ A: 7 });
    expect(result.A).toBe(7);
  });

  it("subtracts each line when the same sku appears several times", () => {
    const result = reserve({ A: 10, B: 4 }, [
      { sku: "A", qty: 3 },
      { sku: "B", qty: 1 },
      { sku: "A", qty: 2 },
    ]);
    expect(result).toEqual({ A: 5, B: 3 });
  });

  it("leaves the input stock object unmutated", () => {
    const stock = { A: 10, B: 4 };
    const result = reserve(stock, [{ sku: "A", qty: 3 }]);
    expect(result).not.toBe(stock);
    expect(stock).toEqual({ A: 10, B: 4 });
  });

  it("still throws when a shortfall occurs on a repeated sku", () => {
    expect(() =>
      reserve({ A: 4 }, [
        { sku: "A", qty: 3 },
        { sku: "A", qty: 2 },
      ]),
    ).toThrow(/not enough stock for A/);
  });
});
```

## AT LARGE (0)

None.

## HARMLESS (0)

None.

## SKIPPED (0)

None.
