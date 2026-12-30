export const criteria = [
  "Por pessoa",
  "Por família",
  "Por dia",
  "Por pessoa por dia",
  "Por consumo",
  "Personalizado",
];
export type Category = {
  criterion?: string;
  disabled?: boolean;
  id: number;
  name: string;
  color: string;
  icon: string;
};
export type Group = {
  id?: string;
  name: string;
  type: string;
  weights: number[];
};
export type Entry = {
  name: string;
  date: string;
  cat: number;
  from: number;
  to?: number;
  value: number;
};
export const phases = {
  open: "Em andamento",
  settling: "Em acerto",
  closed: "Finalizado",
} as const;
export type Phase = keyof typeof phases;
export type Trip = {
  phase?: Phase;
  name: string;
  groups: Group[];
  entries: Entry[];
  categories: Category[];
};
export type Access = "owner" | "editor" | "viewer";
export type Member = { uid: string; email: string; role: "viewer" | "editor" };
export type View = {
  eventId?: string;
  data: Trip;
  rev: number;
  access?: Access;
  roles?: Member[];
  key?: string;
  expiresAt?: number;
};
// O código 4 já identifica transferências nos eventos existentes.
export const settlement = 4;
export const icons = [
  "🏠",
  "🛒",
  "🔥",
  "📦",
  "🍽️",
  "🥤",
  "🚗",
  "⛽",
  "🎟️",
  "🍺",
  "✈️",
  "🏖️",
  "🎂",
  "🎵",
  "🧾",
  "🐾",
  "💊",
  "🎁",
  "⚽",
  "🏕️",
];
const colors = [
  "#42e5b4",
  "#58a3ff",
  "#ffbc64",
  "#bf9cff",
  "#ff8d94",
  "#65d7ff",
  "#f4da62",
  "#ff9955",
  "#92db83",
];
const legacy = ["Aluguel", "Compras", "Churrasco", "Outros"].map(
  (name, id) => ({ name, id, icon: icons[id], color: colors[id] }),
);
const extra = [
  "Alimentação",
  "Bebidas",
  "Transporte",
  "Combustível",
  "Passeios",
].map((name, i) => ({
  name,
  id: 5 + i,
  icon: icons[4 + i],
  color: colors[4 + i],
}));
export const defaults = [
  legacy[0],
  extra[0],
  legacy[2],
  ...extra.slice(1),
  legacy[3],
];
export function removeCategory(d: Trip, index: number) {
  const category = d.categories[index];
  if (d.entries.some((e) => e.cat === category.id))
    throw Error("Há lançamentos vinculados a esta categoria.");
  d.categories.splice(index, 1);
  for (const g of d.groups) g.weights.splice(index, 1);
}
export function calculate({ groups, entries, categories = legacy }: Trip) {
  const rows = groups.map((g) => ({
    ...g,
    paid: 0,
    due: 0,
    settled: 0,
    balance: 0,
  }));
  // Somar frações exatas antes de repartir centavos entre os grupos.
  let divisor = 1n;
  const shares = rows.map(() => 0n);
  const totals = categories.map((category, i) => {
    const value = entries
      .filter((e) => e.cat === category.id)
      .reduce((s, e) => s + e.value, 0);
    const count = rows.reduce((s, g) => s + g.weights[i], 0);
    if (value && !count) throw Error("Defina cotas para " + category.name);
    if (count && value) {
      rows.forEach((g, j) => {
        shares[j] =
          shares[j] * BigInt(count) +
          BigInt(value) * BigInt(g.weights[i]) * divisor;
      });
      divisor *= BigInt(count);
    }
    return { value, count };
  });
  const parts = rows.map((g, j) => {
    g.due = Number(shares[j] / divisor);
    return { g, rest: shares[j] % divisor };
  });
  const spare =
    totals.reduce((s, t) => s + t.value, 0) -
    rows.reduce((s, g) => s + g.due, 0);
  parts
    .sort((a, b) => (a.rest === b.rest ? 0 : a.rest > b.rest ? -1 : 1))
    .slice(0, spare)
    .forEach(({ g }) => g.due++);
  for (const e of entries) {
    if (e.cat === settlement) {
      rows[e.from].settled += e.value;
      rows[e.to!].settled -= e.value;
    } else rows[e.from].paid += e.value;
  }
  for (const g of rows) g.balance = g.paid + g.settled - g.due;
  const pending = rows.map((g) => g.balance),
    transfers = [];
  for (let i = 0; i < rows.length; i++)
    for (let j = 0; j < rows.length; j++) {
      const v = Math.min(-pending[i], pending[j]);
      if (v > 0) {
        pending[i] += v;
        pending[j] -= v;
        transfers.push({ from: i, to: j, value: v });
      }
    }
  return {
    rows,
    totals,
    transfers,
    total: totals.reduce((s, t) => s + t.value, 0),
  };
}
export const demo: Trip = {
  categories: legacy,
  name: "Sapé em família",
  groups: [
    "Ana e Bruno",
    "Lia e Pedro",
    "Célia e João",
    "Lu e Marcos",
    "Rita",
    "Felipe",
  ].map((name, i) => ({
    name,
    type: i < 4 ? "Casal" : "Individual",
    weights: Array(4).fill(i < 4 ? 2 : 1),
  })),
  entries: [42876, 48339, 24000, 24000, 12000, 12000]
    .flatMap((value, from) => [
      {
        from,
        value: from < 4 ? 96000 : 48000,
        cat: 0,
        date: "2026-08-14",
        name: "Reserva da casa",
      },
      { from, value, cat: 1, date: "2026-09-22", name: "Compras consolidadas" },
    ])
    .concat({
      from: 2,
      value: 4000,
      cat: 2,
      date: "2026-09-24",
      name: "Carnes",
    }),
};

// Distribui apenas os centavos do demonstrativo, sem mudar o saldo do grupo.
export function breakdown(
  weights: number[],
  totals: { value: number; count: number }[],
  due: number,
) {
  const shares = totals.map(({ value, count }, j) => {
    const numerator = value * weights[j];
    return {
      j,
      value: count ? Math.floor(numerator / count) : 0,
      remainder: count ? (numerator % count) / count : 0,
    };
  });
  const delta = due - shares.reduce((s, t) => s + t.value, 0);
  for (const part of [...shares]
    .sort((a, b) => b.remainder - a.remainder)
    .slice(0, delta))
    part.value++;
  return shares.map((t) => t.value);
}

export function selectCategories(categories: Category[], ids: number[]) {
  const selected = new Set(ids);
  if (!categories.some((c) => selected.has(c.id)))
    throw Error("Escolha pelo menos uma categoria.");
  return categories.map(({ disabled, ...c }) =>
    selected.has(c.id) ? c : { ...c, disabled: true },
  );
}
export function entryCategories(d: Trip, index: number) {
  return d.categories.filter(
    (c) => !c.disabled || d.entries[index]?.cat === c.id,
  );
}
export function participantWeights(
  d: Trip,
  index: number,
  base: number,
  read: (i: number) => number,
) {
  return d.categories.map((c, i) =>
    c.disabled
      ? (d.groups[index]?.weights[i] ??
        (d.entries.some((e) => e.cat === c.id) ? 0 : base))
      : read(i),
  );
}

export function paidByCategory(trip: Trip, group: number) {
  const paid = new Map<number, number>();
  for (const e of trip.entries) {
    if (e.from === group && e.cat !== settlement)
      paid.set(e.cat, (paid.get(e.cat) ?? 0) + e.value);
  }
  return trip.categories.map((c) => paid.get(c.id) ?? 0);
}

// Mantém o índice persistido para editar a entrada certa após ordenar o extrato.
export function statementDays(
  entries: Entry[],
  paymentsOnly = false,
  include?: (entry: Entry) => boolean,
) {
  const days = new Map<
    string,
    { date: string; expenses: number; payments: number; indices: number[] }
  >();
  for (let index = entries.length - 1; index >= 0; index--) {
    const entry = entries[index];
    const payment = entry.cat === settlement;
    if ((include && !include(entry)) || (paymentsOnly && !payment)) continue;
    let day = days.get(entry.date);
    if (!day) {
      day = { date: entry.date, expenses: 0, payments: 0, indices: [] };
      days.set(entry.date, day);
    }
    day.indices.push(index);
    if (payment) day.payments += entry.value;
    else day.expenses += entry.value;
  }
  return Array.from(days.values()).sort((a, b) => b.date.localeCompare(a.date));
}
