import { useState } from "react";
import {
  breakdown,
  paidByCategory,
  type Trip,
  type calculate,
} from "@/lib/calc";
import { money } from "./SummaryCards";

export function CategoryReport({
  d,
  rows,
  totals,
  total,
  go,
}: { d: Trip; go: (tab: number) => void } & Pick<
  ReturnType<typeof calculate>,
  "rows" | "totals" | "total"
>) {
  const [mode, setMode] = useState("matrix");
  const [quotas, showQuotas] = useState(false);
  const sum = (key: "paid" | "settled" | "balance") =>
    rows.reduce((s, r) => s + r[key], 0);
  const cats = d.categories
    .map((c, j) => ({ ...c, j, ...totals[j] }))
    .filter((c) => c.value > 0);
  const cat = cats.find((c) => String(c.id) === mode);
  const matrix = mode === "matrix";
  const groups =
    matrix || cat
      ? rows.map((r, i) => ({
          ...r,
          parts: breakdown(r.weights, totals, r.due),
          direct: cat ? paidByCategory(d, i)[cat.j] : 0,
        }))
      : [];
  return (
    <section className="panel categoryReport">
      <div className="row">
        <h2>Relatório geral</h2>
        <button onClick={() => go(0)}>Resumo ›</button>
      </div>
      {!cats.length && !d.entries.length ? (
        <p>O relatório aparece após a primeira despesa.</p>
      ) : (
        <>
          <label>
            Visualização
            <select
              value={cat || matrix ? mode : "summary"}
              onChange={(e) => setMode(e.target.value)}
            >
              <option value="matrix">Todos os grupos e categorias</option>
              <option value="summary">Resumo por categoria</option>
              <optgroup label="Detalhes da categoria">
                {cats.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </optgroup>
            </select>
          </label>
          {cat ? (
            <>
              <div className="pair">
                <b>{cat.name}</b>
                <b>{money(cat.value)}</b>
              </div>
              <small>
                {cat.criterion && cat.criterion + " · "}
                {cat.count} {cat.count === 1 ? "cota" : "cotas"} ·{" "}
                {money(cat.value / cat.count)} por cota
              </small>
              <p>
                “Parte” mostra quanto cabe a cada grupo. “Pago direto” mostra
                quem pagou a despesa, mesmo se ficou fora da divisão.
              </p>
            </>
          ) : matrix ? (
            <>
              <label className="quotaToggle">
                <input
                  type="checkbox"
                  checked={quotas}
                  onChange={(e) => showQuotas(e.target.checked)}
                />
                Mostrar cotas
              </label>
              <small>
                Deslize a tabela para conferir o saldo de cada grupo. Toque em
                uma categoria para ver os detalhes.
              </small>
            </>
          ) : (
            <p>
              Toque no nome de uma categoria para ver como ela foi dividida.
            </p>
          )}
          <div
            key={mode}
            className="scroll"
            role="region"
            aria-label="Tabela de despesas"
            tabIndex={0}
          >
            {cat || matrix ? (
              <table>
                <thead>
                  <tr>
                    <th scope="col">Grupo</th>
                    {cat ? (
                      <>
                        <th scope="col">Cotas</th>
                        <th scope="col">Parte</th>
                        <th scope="col">Pago direto</th>
                      </>
                    ) : (
                      <>
                        {cats.map((c) => (
                          <th scope="col" key={c.id}>
                            <button onClick={() => setMode(String(c.id))}>
                              {c.name} ›
                            </button>
                          </th>
                        ))}
                        <th scope="col">Total da parte</th>
                        <th scope="col">Pago direto</th>
                        <th scope="col">Acertos</th>
                        <th scope="col">Saldo</th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {groups.map((r, i) => (
                    <tr key={i}>
                      <th scope="row">
                        {r.name}
                        <small>{r.type}</small>
                      </th>
                      {cat ? (
                        <>
                          <td>{r.weights[cat.j]}</td>
                          <td>
                            {r.weights[cat.j]
                              ? money(r.parts[cat.j])
                              : "Não participa"}
                          </td>
                          <td>
                            {r.direct ? (
                              <b className="expenseAmount">{money(r.direct)}</b>
                            ) : (
                              "—"
                            )}
                          </td>
                        </>
                      ) : (
                        <>
                          {cats.map((c) => (
                            <td key={c.id}>
                              {r.weights[c.j] ? money(r.parts[c.j]) : "—"}
                              {quotas && (
                                <small>
                                  {r.weights[c.j]}{" "}
                                  {r.weights[c.j] === 1 ? "cota" : "cotas"}
                                </small>
                              )}
                            </td>
                          ))}
                          <td>{money(r.due)}</td>
                          <td>
                            {r.paid ? (
                              <b className="expenseAmount">{money(r.paid)}</b>
                            ) : (
                              "—"
                            )}
                          </td>
                          <td>
                            {r.settled ? (
                              <b className="settledAmount">
                                {r.settled > 0 ? "+" : "−"}
                                {money(Math.abs(r.settled))}
                              </b>
                            ) : (
                              "—"
                            )}
                          </td>
                          <td>
                            <b>
                              {r.balance
                                ? money(Math.abs(r.balance))
                                : "Em dia"}
                            </b>
                            {!!r.balance && (
                              <small>
                                {r.balance > 0 ? "A receber" : "A pagar"}
                              </small>
                            )}
                          </td>
                        </>
                      )}
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <th scope="row">Total</th>
                    {cat ? (
                      <>
                        <td>{cat.count}</td>
                        <td>{money(cat.value)}</td>
                        <td>{money(cat.value)}</td>
                      </>
                    ) : (
                      <>
                        {cats.map((c) => (
                          <td key={c.id}>
                            {money(c.value)}
                            {quotas && (
                              <small>
                                {c.count} {c.count === 1 ? "cota" : "cotas"}
                              </small>
                            )}
                          </td>
                        ))}
                        <td>{money(total)}</td>
                        <td>{money(sum("paid"))}</td>
                        <td>{money(sum("settled"))}</td>
                        <td>{money(sum("balance"))}</td>
                      </>
                    )}
                  </tr>
                </tfoot>
              </table>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th scope="col">Categoria</th>
                    <th scope="col">Total</th>
                    <th scope="col">Cotas</th>
                    <th scope="col">Por cota</th>
                  </tr>
                </thead>
                <tbody>
                  {cats.map((c) => (
                    <tr key={c.id}>
                      <th scope="row">
                        <button onClick={() => setMode(String(c.id))}>
                          {c.name} ›
                        </button>
                      </th>
                      <td>{money(c.value)}</td>
                      <td>{c.count}</td>
                      <td>{money(c.value / c.count)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <th scope="row">Total</th>
                    <td>{money(total)}</td>
                    <td colSpan={2} />
                  </tr>
                </tfoot>
              </table>
            )}
          </div>
          {!matrix && (
            <button onClick={() => setMode("matrix")}>‹ Relatório geral</button>
          )}
          {cats.some((c) => c.value % c.count !== 0) && (
            <small>
              O arredondamento das cotas pode gerar diferenças de centavos nas
              colunas.
            </small>
          )}
          {matrix ? (
            <>
              <p>
                Em Acertos, o sinal + indica que o grupo enviou mais do que
                recebeu. O sinal − indica que recebeu mais do que enviou.
              </p>
              <details>
                <summary>Como ler o saldo?</summary>
                <p>
                  Some as despesas pagas pelo grupo e os acertos enviados.
                  Desconte os acertos recebidos e a parte do grupo nas despesas.
                  Se sobrar, o grupo recebe. Se faltar, paga.
                </p>
                <p>
                  O saldo total é zero porque a soma dos valores a pagar é igual
                  à soma dos valores a receber. Consulte as linhas dos grupos
                  para ver o que ainda está pendente.
                </p>
              </details>
            </>
          ) : (
            <p>
              Os acertos alteram o saldo de cada grupo e não entram nas
              despesas.
            </p>
          )}
          <button onClick={() => go(3)}>Ver acertos ›</button>
        </>
      )}
    </section>
  );
}
