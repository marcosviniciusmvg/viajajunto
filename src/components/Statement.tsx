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
  onEdit,
  onRemove,
  selection,
  money,
}: {
  d: Trip;
  paymentsOnly?: boolean;
  onEdit: (index: number) => void;
  onRemove: (index: number) => void;
  selection?: Selection;
  money: (n: number) => string;
}) {
  const days = statementDays(d.entries, paymentsOnly);
  if (!days.length)
    return (
      <p>{paymentsOnly ? "Nenhum acerto registrado." : "Sem lançamentos."}</p>
    );
  return (
    <div className="statement">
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
                }
              >
                <EntryDescription d={d} entry={entry} showDate={false} />
                <span>
                  <b>{money(entry.value)}</b>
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
                  <b>{money(day.expenses)}</b>
                </div>
              )}
              {!!day.payments && (
                <div>
                  <span>Acertos do dia</span>
                  <b>{money(day.payments)}</b>
                </div>
              )}
            </div>
          )}
        </article>
      ))}
    </div>
  );
}
