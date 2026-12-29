import { test } from "node:test";
import assert from "node:assert/strict";
import { eventPreference, chooseEvent } from "../src/lib/selection.ts";
test("Último evento é isolado por conta e perde preferência após revogação", () => {
  const data = new Map(),
    store = {
      getItem: (k) => data.get(k),
      setItem: (k, v) => data.set(k, v),
      removeItem: (k) => data.delete(k),
    };
  eventPreference("a", "dois", store);
  assert.equal(eventPreference("b", undefined, store), "");
  assert.equal(
    chooseEvent(["um", "dois"], eventPreference("a", undefined, store)),
    "dois",
  );
  assert.equal(chooseEvent(["um"], "dois"), "um");
  assert.equal(chooseEvent([], "dois"), "");
  eventPreference("a", "", store);
  assert.equal(data.size, 0);
  assert.equal(
    eventPreference("a", undefined, {
      getItem() {
        throw Error();
      },
    }),
    "",
  );
});
