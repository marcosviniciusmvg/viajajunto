import { test } from "node:test";
import assert from "node:assert/strict";
import {
  groupUrl,
  parseLink,
  message,
  preference,
} from "../src/lib/sharing.ts";
const key = "a".repeat(48),
  url = "https://example.org/#" + key,
  groups = [{ name: "Lia" }, { name: "Casal", id: "b".repeat(32) }];
test("Link geral, grupos legados e identificadores permanentes", () => {
  assert.equal(parseLink("#" + key).key, key);
  for (const [i, g] of groups.entries())
    assert.equal(
      parseLink(new URL(groupUrl(url, g, i)).hash).group,
      g.id ?? "g1",
    );
  for (const suffix of ["/", "/g0", "/g1/other", "/demo", "?id=3"])
    assert.equal(parseLink("#" + key + suffix), undefined);
});
test("Lista padrão não divulga valores e respeita filtros", () => {
  const input = ["Férias", groups, url, "31/01/2027"];
  const text = message(...input, "", [], true);
  assert.equal(text.split(url).length, 4);
  assert.ok(!text.includes("R$"));
  const other = message(
    ...input,
    "R$ 20",
    ["Recebe R$ 10", "Paga R$ 10"],
    false,
  );
  assert.equal(other.split(url).length, 3);
  assert.ok(
    other.includes("R$ 20") &&
      other.includes("Paga R$ 10") &&
      !other.includes("Resumo geral"),
  );
});
test("Seleção por evento, inclusive sem armazenamento disponível", () => {
  const m = new Map();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: { setItem: (k, v) => m.set(k, v), getItem: (k) => m.get(k) },
  });
  preference("a", "g1");
  preference("b", "all");
  assert.equal(preference("a"), "g1");
  assert.equal(preference("b"), "all");
  delete globalThis.localStorage;
  assert.equal(preference("a"), null);
});
