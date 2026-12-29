import { test } from "node:test";
import assert from "node:assert/strict";
import {
  demo,
  defaults,
  calculate,
  removeCategory,
  settlement,
} from "../src/lib/calc.ts";
test("Rateio familiar e transferências sem dupla contagem", () => {
  const d = structuredClone(demo);
  const r = calculate(d);
  assert.equal(r.total, 647215);
  assert.deepEqual(
    r.rows.map((g) => g.balance),
    [9433, 14896, -5443, -9443, -4722, -4721],
  );
  d.entries.push(...r.transfers.map((t) => ({ ...t, cat: settlement })));
  assert.equal(calculate(d).transfers.length, 0);
  assert.equal(calculate(d).total, r.total);
});
test("Categorias independentes e exclusão protegida", () => {
  const d = structuredClone(demo);
  assert.throws(() => removeCategory(d, 0));
  removeCategory(d, 3);
  assert.equal(d.groups[0].weights.length, 3);
  assert.equal(calculate(d).total, 647215);
  assert.equal(new Set(defaults.map((c) => c.id)).size, 8);
  for (const c of defaults) {
    const groups = d.groups.map((g) => ({ ...g, weights: Array(8).fill(1) }));
    const r = calculate({
      groups,
      categories: defaults,
      entries: [{ cat: c.id, value: 600, from: 0 }],
    });
    assert.equal(r.rows[0].balance, 500);
  }
});
test("frações complementares das categorias não criam acertos de um centavo", () => {
  const groups = Array.from({ length: 4 }, () => ({ weights: [1, 1, 1] }));
  const entries = [1315616, 127825, 61971].map((value, cat) => ({
    cat,
    value,
    from: 0,
  }));
  assert.deepEqual(
    calculate({
      groups,
      entries,
      categories: demo.categories.slice(0, 3),
    }).rows.map((r) => r.due),
    Array(4).fill(376353),
  );
});
