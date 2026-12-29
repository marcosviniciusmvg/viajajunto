import { test } from "node:test";
import assert from "node:assert/strict";
import { parseBR } from "../src/lib/date.ts";
test("Data brasileira preserva dia e mês e rejeita datas inexistentes", () => {
  assert.equal(parseBR("05/01/2026"), "2026-01-05");
  assert.equal(parseBR("29/02/2024"), "2024-02-29");
  for (const v of ["29/02/2026", "31/04/2026", "01/13/2026", "1/1/26", ""])
    assert.throws(() => parseBR(v));
});
