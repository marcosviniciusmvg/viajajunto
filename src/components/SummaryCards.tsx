import { EntryDescription } from "./EntryDescription";
import { useState } from "react";
import {
  paidByCategory,
  settlement,
  breakdown,
  type Trip,
  type calculate,
} from "@/lib/calc";
import { groupKey, preference } from "@/lib/sharing";
import { ChevronRight } from "lucide-react";
export const money = (n: number) =>
  (n / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const result = (n: number) =>
  n === 0
    ? "Tudo acertado!"
    : (n > 0 ? "Recebe " : "Paga ") + money(Math.abs(n));
const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
const tone = (n: number) => (n < 0 ? "owed" : n ? "green" : "even");
type Props = ReturnType<typeof calculate> & {
  d: Trip;
  scope: string;
  initial?: string;
  guest: boolean;
  edit: boolean;
  go: (i: number) => void;
  add: () => void;
};
export function SummaryCards({
  d,
  rows,
  transfers,
  total,
  totals,
  scope,
  initial,
  guest,
  edit,
  go,
  add,
}: Props) {
  const [selected, set] = useState(() => initial || preference(scope) || ""),
    [all, expand] = useState(false),
    [query, search] = useState(""),
    [more, showMore] = useState(false);
  const i = rows.findIndex((g, j) => groupKey(g, j) === selected),
    g = rows[i];
  const empty = !d.entries.length;
  function choose(value: string) {
    set(value);
    preference(scope, value);
    expand(false);
    search("");
    showMore(false);
    window.scrollTo(0, 0);
  }
  const entries = d.entries.filter((e) => e.cat !== settlement);
  const picking = guest && !g && selected !== "all" && rows.length > 0;
  const matches = rows
    .map((r, j) => ({ r, j }))
    .filter(({ r }) => normalize(r.name).includes(normalize(query)));
  const find = rows.length > 5 && (
    <input
      type="search"
      aria-label="Buscar participante"
      placeholder="Buscar pessoa, casal ou família"
      value={query}
      onChange={(e) => {
        search(e.target.value);
        expand(false);
      }}
    />
  );
  const groups = (
    <>
      {find}
      {!matches.length && rows.length > 0 && (
        <p>Nenhum participante encontrado.</p>
      )}
      {matches.slice(0, picking || all ? undefined : 4).map(({ r, j }) => (
        <button
          key={j}
          className="balanceRow"
          onClick={() => choose(groupKey(r, j))}
        >
          <span>
            {r.name}
            <small>{r.type}</small>
          </span>
          {!picking && !empty && (
            <b className={tone(r.balance)}>{result(r.balance)}</b>
          )}
          <ChevronRight size={16} />
        </button>
      ))}
      {!picking && matches.length > 4 && (
        <button onClick={() => expand(!all)}>
          {all ? "Mostrar menos" : "Ver todos (" + matches.length + ")"}
        </button>
      )}
    </>
  );
  if (picking)
    return (
      <div className="panel picker">
        <h2>Qual é o seu grupo?</h2>
        <p>
          Escolha uma pessoa, casal ou família. Este navegador lembrará sua
          escolha.
        </p>
        <button onClick={() => choose("all")}>Ver resumo geral ›</button>
        {groups}
      </div>
    );
  const selector = !!rows.length && (
    <label className="switcher">
      Ver saldo de
      <select
        value={g ? selected : "all"}
        onChange={(e) => choose(e.target.value)}
      >
        <option value="all">Todos os grupos</option>
        {rows.map((r, j) => (
          <option key={j} value={groupKey(r, j)}>
            {r.name}
          </option>
        ))}
      </select>
    </label>
  );
  const balances = (
    <div className="panel">
      <div className="row">
        <h2>Saldo dos grupos</h2>
        <button onClick={() => go(3)}>Acertos ›</button>
      </div>
      {groups}
      {!rows.length && <p>Sem participantes.</p>}
      {edit && !rows.length && <button onClick={add}>＋ Participante</button>}
    </div>
  );
  const pending = transfers.reduce((s, t) => s + t.value, 0);
  const general = (
    <div className="panel mutedStats">
      <div className="pair">
        <span>Total do evento</span>
        <b>{money(total)}</b>
      </div>
      <small>
        {entries.length} {entries.length === 1 ? "despesa" : "despesas"} ·{" "}
        {rows.length} {rows.length === 1 ? "grupo" : "grupos"}
      </small>
    </div>
  );
  const spent = totals
    .map((t, j) => ({ ...t, j, c: d.categories[j] }))
    .filter((t) => t.value > 0)
    .sort((a, b) => b.value - a.value);
  const paymentsByCategory = g ? paidByCategory(d, i) : [];
  const shares = g ? breakdown(g.weights, totals, g.due) : [];
  const payments = transfers.filter((t) => t.from === i || t.to === i);
  const sent = d.entries.reduce(
    (s, e) => s + (e.cat === settlement && e.from === i ? e.value : 0),
    0,
  );
  const received = sent - (g?.settled ?? 0);
  const paid = (
    <>
      <div className="pair">
        <span>Você já pagou em despesas</span>
        <b>{money(g?.paid ?? 0)}</b>
      </div>
      {sent > 0 && (
        <div className="pair">
          <span>Transferências realizadas</span>
          <b>{money(sent)}</b>
        </div>
      )}
      {received > 0 && (
        <div className="pair">
          <span>Transferências recebidas</span>
          <b>{money(received)}</b>
        </div>
      )}
    </>
  );
  const recent = (
    <div className="panel">
      <div className="row">
        <h2>Últimos lançamentos</h2>
        <button onClick={() => go(1)}>Ver todos ›</button>
      </div>
      {d.entries
        .slice(-3)
        .reverse()
        .map((e, j) => (
          <div key={j} className="pair">
            <EntryDescription d={d} entry={e} />
            <b>{money(e.value)}</b>
          </div>
        ))}
    </div>
  );
  return (
    <div className="dash" key={selected}>
      <div>
        {g ? (
          <>
            <div className="panel personal">
              {selector}
              {empty ? (
                <h2>Ainda não há despesas</h2>
              ) : (
                <>
                  <h2 className={tone(g.balance)}>
                    {g.balance < 0
                      ? "Você tem a pagar"
                      : g.balance > 0
                        ? "Você tem a receber"
                        : "Tudo acertado!"}
                  </h2>
                  {!!g.balance && <strong>{money(Math.abs(g.balance))}</strong>}
                  {payments.slice(0, more ? undefined : 3).map((t, j) => (
                    <div key={j} className="pair">
                      <span>
                        {t.from === i
                          ? "Para " + rows[t.to].name
                          : "De " + rows[t.from].name}
                      </span>
                      {payments.length > 1 && <b>{money(t.value)}</b>}
                    </div>
                  ))}
                  {payments.length > 3 && (
                    <button onClick={() => showMore(!more)}>
                      {more
                        ? "Mostrar menos"
                        : "Ver todas as transferências (" +
                          payments.length +
                          ")"}
                    </button>
                  )}
                  <div className="personalBill">
                    <div className="pair">
                      <span>Sua participação</span>
                      <b>{money(g.due)}</b>
                    </div>
                    {paid}
                  </div>
                  <details>
                    <summary>Como foi calculado?</summary>
                    <p>
                      {g.settled >= 0
                        ? "Sua parte é " +
                          money(g.due) +
                          ". Você já pagou " +
                          money(g.paid + g.settled) +
                          " ao todo."
                        : "Dos " +
                          money(g.paid) +
                          " que pagou, você já recebeu " +
                          money(-g.settled) +
                          " de volta. Sua parte é " +
                          money(g.due) +
                          "."}
                    </p>
                    <small>Abra uma categoria para conferir suas cotas.</small>
                  </details>
                </>
              )}
            </div>
          </>
        ) : (
          <>
            {selector}
            <div className="panel personal">
              <h2 className={empty ? "" : pending ? "" : "even"}>
                {empty
                  ? "Ainda não há despesas"
                  : pending
                    ? "Falta acertar"
                    : "Tudo acertado!"}
              </h2>
              {!!pending && (
                <>
                  <strong>{money(pending)}</strong>
                  <button onClick={() => go(3)}>
                    {transfers.length}{" "}
                    {transfers.length === 1
                      ? "transferência sugerida"
                      : "transferências sugeridas"}{" "}
                    ›
                  </button>
                </>
              )}
            </div>
            {balances}
          </>
        )}
        {!g && general}
      </div>
      <div>
        {spent.length > 0 && (
          <div className="panel categories">
            <div className="row">
              <h2>{g ? "Minha participação" : "Gastos por categoria"}</h2>
              <button onClick={() => go(2)}>Cotas ›</button>
            </div>
            {!g && (
              <div className="bands">
                {spent.map(({ c, value }) => (
                  <span
                    key={c.id}
                    style={{ background: c.color, flex: value }}
                  />
                ))}
              </div>
            )}
            {g && (
              <div className="costRow costHead">
                <span>Categoria</span>
                <span>Minha parte</span>
                <span>Eu paguei</span>
              </div>
            )}
            {spent.map(({ j, c, count, value }) =>
              !g ? (
                <div className="pair" key={j}>
                  <span>
                    <span className="dot" style={{ background: c.color }} />
                    {c.name}
                  </span>
                  <b>{money(value)}</b>
                </div>
              ) : (
                <details key={j}>
                  <summary className="costRow">
                    <span>{c.name}</span>
                    {g.weights[j] ? (
                      <b>{money(shares[j])}</b>
                    ) : (
                      <small>Não participa</small>
                    )}
                    <b>{money(paymentsByCategory[j])}</b>
                  </summary>
                  <div className="pair">
                    <span>Total da categoria</span>
                    <b>{money(value)}</b>
                  </div>
                  <div className="pair">
                    <span>Total de cotas</span>
                    <b>{count}</b>
                  </div>
                  <div className="pair">
                    <span>Valor por cota</span>
                    <b>{money(value / count)}</b>
                  </div>
                  <div className="pair">
                    <span>Suas cotas</span>
                    <b>{g.weights[j]}</b>
                  </div>
                  <div className="pair">
                    <span>Sua participação</span>
                    <b>{money(shares[j])}</b>
                  </div>
                  <div className="pair">
                    <span>Pagamento em despesas</span>
                    <b>{money(paymentsByCategory[j])}</b>
                  </div>
                  {!!g.weights[j] && value % count !== 0 && (
                    <small>
                      O valor por cota é aproximado. Os centavos são compensados
                      na divisão.
                    </small>
                  )}
                </details>
              ),
            )}
            {g && (
              <>
                <div className="costRow costTotal">
                  <b>Total</b>
                  <b>{money(g.due)}</b>
                  <b>{money(g.paid)}</b>
                </div>
                <small>
                  “Eu paguei” inclui só despesas. Os acertos ficam separados.
                </small>
              </>
            )}
          </div>
        )}
        {g && (
          <details className="other">
            <summary>Informações do evento</summary>
            {general}
            {balances}
          </details>
        )}
        {!empty && recent}
      </div>
    </div>
  );
}
