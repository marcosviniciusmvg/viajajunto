import { test } from "node:test";
import assert from "node:assert/strict";
import {
  calculate,
  defaults,
  selectCategories,
  entryCategories,
  participantWeights,
} from "../src/lib/calc.ts";
test("Categorias isoladas por viagem, preservando índices e histórico", () => {
  const categories = defaults.slice(0, 3);
  const trip = {
    categories,
    groups: [{ weights: [1, 2, 3] }, { weights: [2, 0, 4] }],
    entries: [{ cat: categories[1].id, from: 1, value: 7500 }],
  };
  const d = {
    ...trip,
    categories: selectCategories(categories, [categories[2].id]),
  };
  assert.deepEqual(entryCategories(d, -1), [categories[2]]);
  assert.equal(entryCategories(d, 0).length, 2);
  assert.deepEqual(calculate(d), calculate(trip));
  assert.deepEqual(
    participantWeights(d, 0, 1, () => 7),
    [1, 2, 7],
  );
  assert.deepEqual(
    participantWeights(d, -1, 2, () => 5),
    [2, 0, 5],
  );
  assert.deepEqual(
    selectCategories(
      d.categories,
      categories.map((c) => c.id),
    ),
    categories,
  );
  assert.equal(entryCategories(trip, -1).length, 3);
  assert.throws(() => selectCategories(categories, []));
});
