import { statementDays } from "../src/lib/calc.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  paidByCategory,
  calculate,
  breakdown,
  defaults,
  settlement,
} from "../src/lib/calc.ts";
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

test("Eu paguei soma despesas por categoria, inclusive com cota zero, sem misturar acertos", () => {
  const data = {
    categories: [{ id: 9, disabled: true }, { id: 0 }, { id: 6 }],
    groups: [{ weights: [0, 1, 1] }, { weights: [1, 1, 1] }],
    entries: [
      { cat: 9, from: 0, value: 500 },
      { cat: 9, from: 0, value: 250 },
      { cat: 0, from: 1, value: 3000 },
      { cat: 6, from: 0, value: 100 },
      { cat: settlement, from: 0, to: 1, value: 200 },
    ],
  };
  assert.deepEqual(paidByCategory(data, 0), [750, 0, 100]);
  assert.deepEqual(paidByCategory(data, 1), [0, 3000, 0]);
  calculate(data).rows.forEach((r, i) =>
    assert.equal(
      paidByCategory(data, i).reduce((s, v) => s + v, 0),
      r.paid,
    ),
  );
});

test("Extrato por dia mantém o índice original e separa despesas de transferências", () => {
  const entries = [
    { date: "2026-12-30", cat: 0, value: 1500 },
    { date: "2027-01-01", cat: settlement, value: 300 },
    { date: "2026-12-30", cat: settlement, value: 600 },
    { date: "2026-12-29", cat: 2, value: 120 },
    { date: "2026-12-30", cat: 2, value: 501 },
  ];
  const filtered = statementDays(entries, false, (entry) => entry.cat === 2);
  assert.deepEqual(filtered[0], {
    date: "2026-12-30",
    expenses: 501,
    payments: 0,
    indices: [4],
  });
  const days = statementDays(entries);
  assert.deepEqual(
    days.map((d) => d.indices),
    [[1], [4, 2, 0], [3]],
  );
  assert.deepEqual(days[1], {
    date: "2026-12-30",
    expenses: 2001,
    payments: 600,
    indices: [4, 2, 0],
  });
  assert.deepEqual(
    statementDays(entries, true).map((d) => d.indices),
    [[1], [2]],
  );
  assert.deepEqual(statementDays([], true), []);
});

test("Metade do aluguel enviada em acerto reduz o saldo e preserva a parte do grupo", () => {
  const trip = {
    categories: [{ id: 0, name: "Aluguel" }],
    groups: Array.from({ length: 4 }, (_, i) => ({
      name: String(i),
      weights: [1],
    })),
    entries: [
      { cat: 0, from: 0, value: 1235000 },
      { cat: settlement, from: 1, to: 0, value: 154375 },
    ],
  };
  const { rows, total } = calculate(trip);
  assert.equal(total, 1235000);
  assert.equal(rows[1].due, 308750);
  assert.equal(rows[1].settled, 154375);
  assert.equal(rows[1].balance, -154375);
  assert.deepEqual(paidByCategory(trip, 1), [0]);
});
