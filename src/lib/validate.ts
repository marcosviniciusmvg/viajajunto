import { criteria } from "./calc";
import { calculate, icons, settlement, type Trip } from "./calc";
export class Problem extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
  }
}
export function check(
  ok: unknown,
  msg = "Acesso negado",
  code = 403,
): asserts ok {
  if (!ok) throw new Problem(msg, code);
}
const valid = (s: string) =>
  typeof s === "string" && s.trim() && s.length <= 100;
export function validate(d: Trip, previous?: Trip) {
  check(
    d.phase === undefined || ["open", "settling", "closed"].includes(d.phase),
    "Status inválido.",
    400,
  );
  const cats = d.categories;
  check(
    Array.isArray(cats) && cats.length <= 80,
    "Use até 80 categorias.",
    400,
  );
  const ids = new Set(),
    names = new Set(["acerto"]);
  for (const c of cats) {
    check(
      (c.disabled === undefined || typeof c.disabled === "boolean") &&
        Number.isSafeInteger(c.id) &&
        c.id >= 0 &&
        c.id !== settlement &&
        !ids.has(c.id) &&
        valid(c.name) &&
        (c.criterion === undefined || criteria.includes(c.criterion)) &&
        c.name.length <= 40 &&
        icons.includes(c.icon) &&
        typeof c.color === "string" &&
        /^#[a-f0-9]{6}$/i.test(c.color),
      "Confira nome, ícone e cor da categoria.",
      400,
    );
    const name = c.name.trim().toLowerCase();
    check(
      !names.has(name),
      "Nome de categoria repetido ou reservado para acertos.",
      400,
    );
    ids.add(c.id);
    names.add(name);
  }
  if (previous)
    check(
      previous.entries.every((e) => e.cat === settlement || ids.has(e.cat)),
      "Há lançamentos vinculados à categoria.",
      400,
    );
  const { groups: g, entries: e } = d;
  const ref = (i: number) => Number.isInteger(i) && i >= 0 && i < g.length;
  check(
    valid(d.name) &&
      Array.isArray(g) &&
      g.length <= 300 &&
      g.every(
        (r) =>
          valid(r.name) &&
          (r.id === undefined || /^[a-f0-9]{32}$/.test(r.id)) &&
          ["Individual", "Casal", "Família"].includes(r.type) &&
          Array.isArray(r.weights) &&
          r.weights.length === cats.length &&
          r.weights.every((w) => Number.isInteger(w) && w >= 0 && w <= 100),
      ) &&
      Array.isArray(e) &&
      e.length <= 5000 &&
      e.every(
        (r) =>
          valid(r.name) &&
          typeof r.date === "string" &&
          /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(r.date) &&
          ref(r.from) &&
          (ids.has(r.cat) ||
            (r.cat === settlement && ref(r.to!) && r.from !== r.to)) &&
          Number.isInteger(r.value) &&
          r.value > 0 &&
          r.value <= 1e10,
      ),
    "Confira os campos, valores e participantes.",
    400,
  );
  try {
    calculate(d);
  } catch (err) {
    check(false, (err as Error).message, 400);
  }
}
