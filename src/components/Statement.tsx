import { useState } from "react";
import { calculate, breakdown } from "@/lib/calc";
import { settlement, statementDays, type Trip } from "@/lib/calc";
import { EntryDescription } from "./EntryDescription";
const dateLabel = (date: string) => date.split("-").reverse().join("/");
type Selection = { selected: string; toggle: (key: string) => void };
export function StatementRow({
  id,
  selection,
  children,
  actions,
}: {
  id: string;
  selection?: Selection;
  children: React.ReactNode;
  actions: React.ReactNode;
}) {
  if (!selection) return <div className="lineItem">{children}</div>;
  const active = selection.selected === id;
  return (
    <div className="record">
      <button
        type="button"
        className="lineItem"
        aria-expanded={active}
        onClick={() => selection.toggle(active ? "" : id)}
      >
        {children}
      </button>
      {active && <div className="recordActions">{actions}</div>}
    </div>
  );
}
export function Statement({
  d,
  paymentsOnly = false,
  person,
  onlyMine,
  editable,
  onEdit,
  onRemove,
  selection,
  money,
}: {
  d: Trip;
  paymentsOnly?: boolean;
  person: number;
  onlyMine: boolean;
  editable: boolean;
  onEdit: (index: number) => void;
  onRemove: (index: number) => void;
  selection?: Selection;
  money: (n: number) => string;
}) {
  const [filter, setFilter] = useState("Todos"),
    [query, search] = useState(""),
    [category, setCategory] = useState("");
  const normalize = (v: string) =>
    v
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
  const days = statementDays(d.entries, paymentsOnly, (e) => {
    const involved = e.from === person || e.to === person;
    if (paymentsOnly) return !onlyMine || involved;
    if (filter === "Eu paguei" && (e.from !== person || e.cat === settlement))
      return false;
    if (filter === "Meus acertos" && (e.cat !== settlement || !involved))
      return false;
    return (
      (!category || String(e.cat) === category) &&
      normalize(
        [
          e.name,
          d.groups[e.from].name,
          e.to === undefined ? "" : d.groups[e.to].name,
          d.categories.find((c) => c.id === e.cat)?.name,
        ].join(" "),
      ).includes(normalize(query))
    );
  });
  function detail(index: number) {
    const e = d.entries[index];
    if (e.cat === settlement)
      return (
        d.groups[e.from].name +
        " transferiu " +
        money(e.value) +
        " para " +
        d.groups[e.to!].name +
        ". Este acerto não aumenta as despesas."
      );
    const j = d.categories.findIndex((c) => c.id === e.cat),
      w = d.groups[person]?.weights[j];
    if (person < 0)
      return "Pagamento de uma despesa. Escolha um participante para ver sua parte.";
    if (!w)
      return (
        "Você não participa desta divisão." +
        (person === e.from ? " O pagamento conta a seu favor." : "")
      );
    const { rows, totals } = calculate(d),
      r = rows[person],
      due = breakdown(r.weights, totals, r.due)[j];
    const list = d.entries.filter((a) => a.cat === e.cat),
      count = totals[j].count;
    const share = breakdown(
      list.map(() => w),
      list.map((a) => ({ value: a.value, count })),
      due,
    )[list.indexOf(e)];
    return (
      "Sua parte neste pagamento é " +
      money(share) +
      " (" +
      w +
      " de " +
      count +
      " cotas)." +
      (person === e.from ? " O valor integral pago conta a seu favor." : "")
    );
  }
  return (
    <div className="statement">
      {!paymentsOnly && (
        <>
          <div className="filters">
            {person >= 0 &&
              ["Todos", "Eu paguei", "Meus acertos"].map((v) => (
                <button
                  key={v}
                  aria-pressed={filter === v}
                  onClick={() => {
                    setFilter(v);
                    setCategory("");
                    selection?.toggle("");
                  }}
                >
                  {v}
                </button>
              ))}
          </div>
          <div className="findEntry">
            <input
              type="search"
              aria-label="Buscar no extrato"
              placeholder="Descrição ou nome"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            {filter !== "Meus acertos" && (
              <select
                aria-label="Filtrar categoria"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                <option value="">Todas as categorias</option>
                {d.categories
                  .filter(
                    (c) => !c.disabled || d.entries.some((e) => e.cat === c.id),
                  )
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
            )}
          </div>
          <small>Toque em um lançamento para ver os detalhes.</small>
        </>
      )}
      {!days.length && (
        <p>
          {paymentsOnly
            ? "Nenhum acerto registrado."
            : "Nenhum lançamento encontrado."}
        </p>
      )}
      {days.map((day) => (
        <article key={day.date}>
          <h3>
            <time dateTime={day.date}>{dateLabel(day.date)}</time>
          </h3>
          {day.indices.map((index) => {
            const entry = d.entries[index];
            return (
              <StatementRow
                key={index}
                id={"entry" + index}
                selection={selection}
                actions={
                  <>
                    {selection?.selected === "entry" + index && (
                      <p>{detail(index)}</p>
                    )}
                    {editable && (
                      <>
                        <button
                          onClick={() => {
                            selection?.toggle("");
                            onEdit(index);
                          }}
                        >
                          Editar
                        </button>
                        <button
                          className="deleteEntry"
                          onClick={() => onRemove(index)}
                        >
                          Excluir
                        </button>
                      </>
                    )}
                  </>
                }
              >
                <EntryDescription d={d} entry={entry} showDate={false} />
                <span>
                  <b
                    className={
                      entry.cat === settlement
                        ? "settledAmount"
                        : "expenseAmount"
                    }
                  >
                    {money(entry.value)}
                  </b>
                  {!paymentsOnly && (
                    <span
                      className={
                        entry.cat === settlement
                          ? "entryType settlementType"
                          : "entryType"
                      }
                    >
                      {entry.cat === settlement ? "Acerto" : "Pagamento"}
                    </span>
                  )}
                </span>
              </StatementRow>
            );
          })}
          {day.indices.length > 1 && (
            <div className="dayTotals">
              {!!day.expenses && (
                <div>
                  <span>Despesas do dia</span>
                  <b className={day.expenses ? "expenseAmount" : undefined}>
                    {money(day.expenses)}
                  </b>
                </div>
              )}
              {!!day.payments && (
                <div>
                  <span>Acertos do dia</span>
                  <b className={"settledAmount"}>{money(day.payments)}</b>
                </div>
              )}
            </div>
          )}
        </article>
      ))}
    </div>
  );
}
