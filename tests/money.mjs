import test from "node:test";
import assert from "node:assert/strict";
import {
  bankAmount,
  inputCents,
  pastedCents,
  maxCents,
} from "../src/lib/money.ts";
test("Digitação à direita, retrocesso e limpeza", () => {
  let value = bankAmount(0);
  assert.equal(value, "0,00");
  for (const [i, next] of [
    "0,01",
    "0,12",
    "1,23",
    "12,34",
    "123,45",
    "1.234,56",
  ].entries()) {
    value = bankAmount(inputCents(value + String(i + 1)));
    assert.equal(value, next);
  }
  assert.equal(bankAmount(inputCents(value.slice(0, -1))), "123,45");
  assert.equal(bankAmount(inputCents("")), "0,00");
});
test("Edição em centavos e colagem de valores bancários", () => {
  for (const n of [1, 10, 120, 1999, 123456, maxCents])
    assert.equal(inputCents(bankAmount(n)), n);
  for (const s of ["123456", "1.234,56", "R$ 1.234,56", "1234.56"])
    assert.equal(pastedCents(s), 123456);
  assert.equal(pastedCents("R$ 25"), 2500);
  assert.equal(pastedCents("25,5"), 2550);
  for (const s of ["-12,00", "1,234", "xyz", "100.000.000,01"])
    assert.throws(() => pastedCents(s));
});
