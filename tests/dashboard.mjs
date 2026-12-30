import { test } from "node:test";
import assert from "node:assert/strict";
import { calculate, breakdown, defaults, settlement } from "../src/lib/calc.ts";
test("Demonstrativo pessoal reconcilia os centavos sem cobrar cotas zero", () => {
  for (let n = 2; n <= 60; n++) {
    const data = {
      categories: defaults.slice(0, 3),
      groups: Array.from({ length: n }, (_, i) => ({
        weights: [i % 4, 1, i % 2],
      })),
      entries: defaults
        .slice(0, 3)
        .map((c, i) => ({ value: 10001 + i, cat: c.id, from: i % n })),
    };
    const { rows, totals, total, transfers } = calculate(data);
    assert.equal(
      rows.reduce((s, r) => s + r.due, 0),
      total,
    );
    rows.forEach((r, i) => {
      const parts = breakdown(r.weights, totals, r.due);
      assert.equal(
        parts.reduce((s, v) => s + v, 0),
        r.due,
      );
      parts.forEach((v, j) => {
        if (!r.weights[j]) assert.equal(v, 0);
      });
      assert.equal(
        r.balance,
        transfers.reduce(
          (s, t) => s + (t.to === i ? t.value : t.from === i ? -t.value : 0),
          0,
        ),
      );
    });
  }
});
test("Acertos parciais alteram o saldo e preservam a despesa", () => {
  const { rows, total } = calculate({
    categories: defaults.slice(0, 1),
    groups: [{ weights: [1] }, { weights: [1] }],
    entries: [
      { from: 0, cat: 0, value: 2000 },
      { from: 1, to: 0, cat: settlement, value: 700 },
    ],
  });
  assert.equal(total, 2000);
  assert.deepEqual(
    rows.map((r) => r.balance),
    [300, -300],
  );
});
