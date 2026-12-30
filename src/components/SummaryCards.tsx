import { useState } from "react";
import { settlement, type Trip, type calculate } from "@/lib/calc";
import { groupKey, preference } from "@/lib/sharing";
import { ChevronRight } from "lucide-react";
export const money = (n: number) =>
  (n / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const result = (n: number) =>
  n === 0 ? "Em dia" : (n > 0 ? "Recebe " : "Paga ") + money(Math.abs(n));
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
}: {
  d: Trip;
  scope: string;
  initial?: string;
  guest: boolean;
  edit: boolean;
  go: (i: number) => void;
  add: () => void;
} & ReturnType<typeof calculate>) {
  const [selected, set] = useState(() => initial || preference(scope) || ""),
    [all, expand] = useState(false);
  const i = rows.findIndex((g, j) => groupKey(g, j) === selected),
    g = rows[i];
  function choose(value: string) {
    set(value);
    preference(scope, value);
    window.scrollTo(0, 0);
  }
  const entries = d.entries.filter((e) => e.cat !== settlement);
  const options = rows.map((r, j) => (
    <option key={j} value={groupKey(r, j)}>
      {r.name}
    </option>
  ));
  const list = rows.map((r, j) => (
    <button
      key={j}
      className="balanceRow"
      onClick={() => choose(groupKey(r, j))}
    >
      <span>
        {r.name}
        <small>{r.type}</small>
      </span>
      <b className={r.balance < 0 ? "owed" : "green"}>{result(r.balance)}</b>
      <ChevronRight size={16} />
    </button>
  ));
  if (guest && !g && selected !== "all" && rows.length)
    return (
      <div className="panel picker">
        <h2>Qual é o seu grupo?</h2>
        <p>Escolha uma pessoa, casal ou família para ver o saldo parcial.</p>
        {rows.map((r, j) => (
          <button
            key={j}
            className="balanceRow"
            onClick={() => choose(groupKey(r, j))}
          >
            <span>
              {r.name}
              <small>{r.type}</small>
            </span>
            <ChevronRight size={17} />
          </button>
        ))}
        <button onClick={() => choose("all")}>Ver resumo geral</button>
        <p>A escolha fica neste navegador e pode ser alterada.</p>
      </div>
    );
  const spent = totals
    .map((t, j) => ({ ...t, j, c: d.categories[j] }))
    .filter((t) => t.value > 0)
    .sort((a, b) => b.value - a.value);
  const selector = !!rows.length && (
    <label className="switcher">
      Ver saldo de
      <select
        value={g ? selected : "all"}
        onChange={(e) => choose(e.target.value)}
      >
        <option value="all">Todos os grupos</option>
        {options}
      </select>
    </label>
  );
  const balances = (
    <div className="panel">
      <div className="row">
        <h2>Saldo dos grupos</h2>
        <button onClick={() => go(3)}>Acertos ›</button>
      </div>
      {all ? list : list.slice(0, 4)}
      {rows.length > 4 && (
        <button onClick={() => expand(!all)}>
          {all ? "Mostrar menos" : "Ver todos (" + rows.length + ")"}
        </button>
      )}
      {!rows.length && <p>Sem participantes.</p>}
      {edit && !rows.length && <button onClick={add}>＋ Participante</button>}
    </div>
  );
  return (
    <div className="dash">
      <div>
        {g ? (
          <div className="panel personal">
            {selector}
            <small>
              Saldo parcial ·{" "}
              {g.balance < 0
                ? "A pagar"
                : g.balance > 0
                  ? "A receber"
                  : "Em dia"}
            </small>
            <strong>{money(Math.abs(g.balance))}</strong>
            {transfers.map((t, j) =>
              t.from === i || t.to === i ? (
                <div className="pair" key={j}>
                  <span>
                    {t.from === i
                      ? "Para " + rows[t.to].name
                      : "De " + rows[t.from].name}
                  </span>
                  <b>{money(t.value)}</b>
                </div>
              ) : null,
            )}
            <div className="metrics">
              <span>
                <small>Sua parte</small>
                {money(g.due)}
              </span>
              <span>
                <small>Pagou em despesas</small>
                {money(g.paid)}
              </span>
            </div>
            {!!g.settled && (
              <div className="pair">
                <span>
                  Acertos líquidos {g.settled > 0 ? "pagos" : "recebidos"}
                </span>
                {money(Math.abs(g.settled))}
              </div>
            )}
            <details>
              <summary>Como foi calculado?</summary>
              {spent.map(({ c, j, count, value }) => (
                <div className="pair" key={j}>
                  <span>
                    {c.name}
                    <small>
                      {g.weights[j]
                        ? g.weights[j] + " de " + count + " cotas"
                        : "Não participa"}
                    </small>
                  </span>
                  {money((value * g.weights[j]) / count)}
                </div>
              ))}
              <small>
                Saldo = despesas pagas + acertos pagos − acertos recebidos − sua
                parte. A divisão final compensa centavos de arredondamento.
              </small>
            </details>
          </div>
        ) : (
          <>
            {selector}
            {balances}
          </>
        )}
        <div className="panel mutedStats">
          <div className="pair">
            <span>Total do evento</span>
            <b>{money(total)}</b>
          </div>
          <small>
            {entries.length} despesas · {rows.length} grupos
          </small>
          {!g && (
            <div className="pair">
              <span>Falta acertar</span>
              {money(transfers.reduce((s, t) => s + t.value, 0))}
            </div>
          )}
        </div>
        {g && (
          <details className="other">
            <summary>Ver saldos dos grupos</summary>
            {balances}
          </details>
        )}
      </div>
      <div>
        <div className="panel">
          <div className="row">
            <h2>Gastos por categoria</h2>
            <button onClick={() => go(2)}>Cotas ›</button>
          </div>
          {!spent.length ? (
            <p>Sem despesas registradas.</p>
          ) : (
            <>
              <div className="bands">
                {spent.map(({ c, value }) => (
                  <span
                    key={c.id}
                    style={{ background: c.color, flex: value }}
                  />
                ))}
              </div>
              {spent.map(({ c, value }) => (
                <div className="pair" key={c.id}>
                  <span>
                    <span className="dot" style={{ background: c.color }} />
                    {c.name}
                  </span>
                  {money(value)}
                </div>
              ))}
            </>
          )}
        </div>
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
                <span>
                  {e.name}
                  <small>
                    {rows[e.from].name} ·{" "}
                    {e.date.split("-").reverse().join("/")}
                  </small>
                </span>
                {money(e.value)}
              </div>
            ))}
          {!d.entries.length && <small>Sem lançamentos.</small>}
        </div>
      </div>
    </div>
  );
}
