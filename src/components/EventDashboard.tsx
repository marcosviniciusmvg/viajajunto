"use client";
import { useState, useEffect, type FormEvent } from "react";
import { useApp } from "@/contexts/AppContext";
import { useEvents } from "@/hooks/useEvents";
import { createEvent } from "@/firebase/events";

import { inputCents } from "@/lib/money";
import { parseBR } from "@/lib/date";
import { AppHeader } from "./AppHeader";
import { CategoryReport } from "./CategoryReport";
import { Statement, StatementRow } from "./Statement";
import { EntryFields } from "./EntryFields";
import { CategoryPicker } from "./CategoryPicker";
import { selectCategories, participantWeights } from "@/lib/calc";
import { types } from "./QuotaFields";
import { QuotaFields } from "./QuotaFields";
import { LoginScreen } from "./LoginScreen";
import { EventNav, LoadingScreen } from "./Navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sharing } from "./Sharing";
import { groupKey, preference, parseLink } from "@/lib/sharing";
import { AccountMenu } from "./Navigation";
import { SummaryCards, result } from "@/components/SummaryCards";
import {
  phases,
  type Phase,
  calculate,
  defaults,
  removeCategory,
  settlement,
} from "@/lib/calc";

const money = (n: number) =>
  (n / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
type Menu =
  | "Entrar"
  | "Criar conta"
  | "Recuperar senha"
  | "Evento"
  | "Participante"
  | "Categoria"
  | "Lançamento"
  | "Compartilhar"
  | "Status do evento"
  | "Permissões";
const fail = (e: unknown) => {
  const code = (e as { code?: string })?.code;
  if (code)
    return (
      (
        {
          "auth/popup-blocked":
            "Permita pop-ups neste site para entrar com Google.",
          "auth/network-request-failed":
            "Não foi possível conectar ao Firebase. Confira a conexão.",
          "auth/invalid-credential": "E-mail ou senha incorretos.",
          "auth/email-already-in-use": "E-mail já cadastrado.",
          "auth/weak-password": "Use pelo menos seis caracteres.",
          "auth/unauthorized-domain": "Domínio não autorizado no Firebase.",
          "auth/popup-closed-by-user": "Login cancelado.",
        } as Record<string, string>
      )[code] ?? "Não foi possível concluir: " + code
    );
  return e instanceof Error ? e.message : "Não foi possível concluir.";
};
export default function EventDashboard() {
  const { user, guest, login, loginWithGoogle, signup, reset, resend, logout } =
    useApp();
  const { loadFailed, events, id, view, notice, note, select, change, ready } =
    useEvents();
  const [full, setFull] = useState(false);
  const [tab, setTab] = useState(0),
    [busy, setBusy] = useState(false);
  const [modal, setModal] = useState<Menu>(),
    [index, setIndex] = useState(-1);
  const [cat, setCat] = useState(0),
    [pay, setPay] = useState(-1);
  useEffect(() => {
    setTab(0);
    setModal(undefined);
  }, [user]);
  const d = view.data,
    { rows, transfers, totals, total } = calculate(d);
  const owner = view.access === "owner",
    canWrite = owner || view.access === "editor",
    phase = d.phase ?? "open",
    edit = canWrite && phase === "open",
    payable = canWrite && phase !== "closed";
  const category = d.categories[index],
    group = d.groups[index],
    entry = d.entries[index],
    transfer = transfers[pay];

  const scope = guest ? "link:" + view.eventId : user?.uid + ":" + id;
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [tab, scope]);
  const [toggling, toggle] = useState<number | null>(null);
  const [categoryError, setCategoryError] = useState("");
  useEffect(() => setCategoryError(""), [id, tab]);
  async function toggleCategory(categoryId: number) {
    if (!edit || busy || toggling !== null) return;
    setCategoryError("");
    toggle(categoryId);
    try {
      const ids = d.categories
        .filter((c) => (c.id === categoryId ? c.disabled : !c.disabled))
        .map((c) => c.id);
      const categories = selectCategories(d.categories, ids);
      await change({ op: "save", data: { ...d, categories } });
    } catch (error) {
      setCategoryError(fail(error));
    } finally {
      toggle(null);
    }
  }
  function newEntry() {
    if (d.categories.length && !d.categories.some((c) => !c.disabled)) {
      setTab(4);
      note("Marque uma categoria para lançar despesas.");
      return;
    }
    open(
      !rows.length
        ? "Participante"
        : !d.categories.length
          ? "Categoria"
          : "Lançamento",
    );
  }
  useEffect(() => {
    if (guest && view.eventId) {
      const target = parseLink(location.hash)?.group;
      if (target) preference(scope, target);
    }
  }, [guest, scope, view.eventId]);
  const verified = user?.emailVerified;
  const [base, setBase] = useState("");
  const revision = id + ":" + view.rev;
  const stale =
    !!modal &&
    !["Entrar", "Criar conta", "Recuperar senha", "Evento"].includes(modal) &&
    base !== revision;
  useEffect(() => {
    if (stale && !busy) {
      setModal(undefined);
      note(
        "O evento mudou enquanto você editava. Confira os dados antes de tentar novamente.",
      );
    }
  }, [stale, busy, note]);
  useEffect(() => {
    if (!owner && (tab === 5 || tab === 6)) setTab(0);
  }, [owner, tab]);
  function open(m: Menu, i = -1, p = -1) {
    note("");
    setBase(revision);
    setIndex(i);
    setPay(p);

    setCat(
      p >= 0
        ? settlement
        : (d.entries[i]?.cat ??
            d.categories.find((c) => !c.disabled)?.id ??
            settlement),
    );
    setModal(m);
  }
  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    note("");
    try {
      await action();
      setModal(undefined);
    } catch (e) {
      note(fail(e));
    } finally {
      setBusy(false);
    }
  }
  function submit(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    if (stale || busy) return;
    const f = new FormData(ev.currentTarget);
    const val = (k: string) => String(f.get(k) ?? "").trim();
    const email = val("email").toLowerCase(),
      password = String(f.get("password")),
      name = val("name");
    run(async () => {
      if (!modal || modal === "Entrar") return login(email, password);
      if (modal === "Criar conta") return signup(email, password);
      if (modal === "Recuperar senha") {
        await reset(email);
        note("Confira seu e-mail para redefinir a senha.");
        return;
      }
      if (modal === "Evento") {
        const created = await createEvent({
          name,
          categories: selectCategories(
            defaults,
            f.getAll("activeCategory").map(Number),
          ),
          groups: [],
          entries: [],
        });
        select(created.id);
        setTab(2);
        return;
      }
      if (modal === "Status do evento") {
        const next = val("phase") as Phase;
        if (next === phase) return;
        if (next === "closed" && transfers.length)
          throw Error(
            "Ainda há valores pendentes. Registre os pagamentos em Acertos antes de finalizar.",
          );
        await change({ op: "save", data: { ...d, phase: next } });
        setTab(0);
        return;
      }
      if (modal === "Compartilhar")
        return change({ op: "share", days: Number(val("days")) });
      if (modal === "Permissões")
        return change({
          op: "grant",
          email,
          role: val("role") as "editor" | "viewer" | "remove",
        });
      if (
        !edit &&
        !(
          payable &&
          modal === "Lançamento" &&
          cat === settlement &&
          index === -1
        )
      )
        throw Error("Reabra o evento para editar.");
      const data = structuredClone(d);
      if (modal === "Participante") {
        data.groups[group ? index : d.groups.length] = {
          ...(group
            ? group.id
              ? { id: group.id }
              : {}
            : {
                id: Array.from(
                  crypto.getRandomValues(new Uint8Array(16)),
                  (n) => n.toString(16).padStart(2, "0"),
                ).join(""),
              }),
          name,
          type: val("type"),
          weights: participantWeights(
            d,
            index,
            types.indexOf(val("type")) + 1,
            (i) => +val("w" + i),
          ),
        };
      }
      if (modal === "Categoria") {
        const pos = category ? index : d.categories.length;
        data.categories[pos] = {
          name,
          id:
            category?.id ??
            Math.max(settlement, ...d.categories.map((c) => c.id)) + 1,
          ...(val("criterion") ? { criterion: val("criterion") } : {}),
          color: val("color"),
          icon: val("icon"),
        };
        data.groups.forEach((g, i) => (g.weights[pos] = +val("w" + i)));
      }
      if (modal === "Lançamento") {
        if (
          cat !== entry?.cat &&
          d.categories.some((c) => c.id === cat && c.disabled)
        )
          throw Error("Escolha uma categoria ativa.");
        const value = inputCents(val("value"));
        if (value <= 0)
          throw Error(
            "O valor precisa ser maior que zero. Se houver desconto, informe o valor líquido.",
          );
        data.entries[entry ? index : d.entries.length] = {
          name,
          date: parseBR(val("date")),
          cat,
          value,
          from: +val("from"),
          ...(cat === settlement && { to: +val("to") }),
        };
      }
      await change({ op: "save", data });
    });
  }
  const [choice, setChoice] = useState<{ scope: string; value: string }>();
  const selected =
    choice?.scope === scope
      ? choice.value
      : (guest && view.eventId && typeof location !== "undefined"
          ? parseLink(location.hash)?.group
          : undefined) ||
        preference(scope) ||
        "";
  const iPerson = rows.findIndex((r, j) => groupKey(r, j) === selected),
    g = rows[iPerson];
  const [everyone, setEveryone] = useState(false);
  const mine = !!g && !everyone;
  const related = (t: { from: number; to?: number }) =>
    t.from === iPerson || t.to === iPerson;
  function switchPerson(value: string) {
    setChoice({ scope, value });
    preference(scope, value);
    setEveryone(false);
    setRecord("");
    window.scrollTo(0, 0);
  }
  const selector = !!rows.length && (
    <label className="switcher">
      Visualizando
      <select
        aria-label="Trocar participante"
        value={g ? selected : "all"}
        onChange={(e) => switchPerson(e.target.value)}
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
  const [selectedRecord, setRecord] = useState("");
  useEffect(() => setRecord(""), [revision, tab]);
  useEffect(() => setEveryone(false), [scope, tab]);
  const selection = { selected: selectedRecord, toggle: setRecord };
  function removeRecord(i: number) {
    if (!edit || busy) return;
    const record = d.entries[i];
    if (
      !confirm("Excluir “" + record.name + "” de " + money(record.value) + "?")
    )
      return;
    setRecord("");
    run(async () => {
      const data = structuredClone(d);
      data.entries.splice(i, 1);
      await change({ op: "save", data });
    });
  }
  function remove() {
    if (modal === "Lançamento") return removeRecord(index);
    if (!confirm("Confirmar exclusão?")) return;
    run(async () => {
      const data = structuredClone(d);
      removeCategory(data, index);
      await change({ op: "save", data });
    });
  }

  if (!ready) return <LoadingScreen />;
  if (guest && !view.rev)
    return (
      <main>
        <p role="alert">{notice}</p>
        <a href="/">Ir para Viaja Junto</a>
      </main>
    );
  if (!guest && !user)
    return (
      <LoginScreen
        mode={
          modal === "Criar conta" || modal === "Recuperar senha"
            ? modal
            : "Entrar"
        }
        open={open}
        submit={submit}
        busy={busy}
        notice={notice}
        googleLogin={() => run(loginWithGoogle)}
      />
    );
  return (
    <>
      {!(id || guest) ? (
        <AppHeader run={run} />
      ) : (
        <header className="eventTop">
          <div>
            {guest ? (
              <img
                src={process.env.APP_SYMBOL}
                alt="Viaja Junto"
                width="36"
                height="36"
              />
            ) : (
              <AccountMenu
                exit={() => run(() => logout())}
                go={setTab}
                owner={owner}
                create={() => open("Evento")}
              />
            )}
            {guest ? (
              <button className="guestTitle" onClick={() => setFull(!full)}>
                {d.name}
              </button>
            ) : (
              <select
                title={d.name}
                aria-label="Meus eventos"
                value={id}
                onChange={(e) => {
                  if (e.target.value === "new-event") {
                    open("Evento");
                    return;
                  }
                  select(e.target.value);
                  setTab(0);
                  note("");
                }}
              >
                <option value="new-event">＋ Novo evento</option>
                {events.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                  </option>
                ))}
              </select>
            )}
            <em>
              {guest
                ? "Só leitura"
                : owner
                  ? "Proprietário"
                  : canWrite
                    ? "Editor"
                    : "Leitor"}
            </em>
          </div>
          {guest && full && <p className="fullName">{d.name}</p>}
        </header>
      )}
      <div className={"workspace" + (id || guest ? " has-event" : "")}>
        {(id || guest) && (
          <EventNav
            tab={tab}
            setTab={setTab}
            owner={owner}
            add={edit ? newEntry : undefined}
          />
        )}
        <main>
          {!modal && notice && <p role="alert">{notice}</p>}
          {loadFailed && (
            <Button onClick={() => location.reload()}>Tentar novamente</Button>
          )}
          {user && !verified && (
            <div className="panel">
              <h2>Confirme seu e-mail</h2>
              <p>Abra o link recebido e volte para acessar seus eventos.</p>
              <section>
                <Button
                  onClick={() =>
                    run(async () => {
                      await user.reload();
                      await user.getIdToken(true);
                      if (user.emailVerified) location.reload();
                      else note("A confirmação ainda não foi recebida.");
                    })
                  }
                >
                  Já confirmei
                </Button>
                <Button
                  onClick={() =>
                    run(async () => {
                      await resend(user);
                      note("Verificação reenviada.");
                    })
                  }
                >
                  Reenviar e-mail
                </Button>
              </section>
            </div>
          )}
          {verified && !id && !loadFailed && (
            <div className="panel">
              <h1>Meus eventos</h1>
              <p>Crie um evento para começar a dividir as despesas.</p>
              <Button className="primary" onClick={() => open("Evento")}>
                Criar primeiro evento
              </Button>
            </div>
          )}
          {(guest || (verified && id)) && (
            <>
              {(tab === 0 || phase !== "open") && (
                <div className="eventPhase">
                  <span>
                    {phases[phase]}
                    {phase === "open"
                      ? " · Saldo parcial"
                      : phase === "settling"
                        ? " · Apenas pagamentos"
                        : " · Somente consulta"}
                  </span>
                  {owner && (
                    <button onClick={() => open("Status do evento")}>
                      Alterar status
                    </button>
                  )}
                </div>
              )}
              {(tab === 1 || tab === 3) && selector}
              {tab === 0 && (
                <SummaryCards
                  key={scope}
                  selected={selected}
                  set={switchPerson}
                  selector={selector}
                  guest={guest}
                  d={d}
                  edit={edit}
                  add={() => open("Participante")}
                  go={setTab}
                  rows={rows}
                  transfers={transfers}
                  totals={totals}
                  total={total}
                />
              )}
              {tab === 1 && (
                <div className="panel">
                  <div className="row">
                    <h2>Extrato</h2>
                    {edit && <Button onClick={newEntry}>＋ Novo</Button>}
                  </div>
                  <Statement
                    d={d}
                    money={money}
                    key={scope + selected + String(mine)}
                    person={iPerson}
                    onlyMine={mine}
                    editable={edit && !busy}
                    selection={selection}
                    onRemove={removeRecord}
                    onEdit={(i) => open("Lançamento", i)}
                  />
                </div>
              )}
              {tab === 2 && (
                <>
                  <div className="panel">
                    <div className="row">
                      <h2>Parte de cada grupo nas despesas</h2>
                      {edit && (
                        <Button onClick={() => open("Participante")}>
                          ＋ Participante
                        </Button>
                      )}
                    </div>
                    {rows.map((g, i) => (
                      <div className="lineItem" key={i}>
                        <span>
                          {g.name}
                          <small>{g.type}</small>
                        </span>
                        <span>
                          {money(g.due)}
                          {edit && (
                            <button onClick={() => open("Participante", i)}>
                              Editar
                            </button>
                          )}
                        </span>
                      </div>
                    ))}
                    {!rows.length && (
                      <p>
                        Adicione pessoas, casais ou famílias antes do primeiro
                        lançamento.
                      </p>
                    )}
                  </div>
                  <div className="panel">
                    <div className="row">
                      <h2>Cotas por categoria</h2>
                      <Button onClick={() => setTab(4)}>Categorias ›</Button>
                    </div>
                    <p>
                      Uma cota é uma parte da despesa. Quem tem duas paga o
                      dobro de quem tem uma. Com zero, a pessoa não paga.{" "}
                      {edit && "Alterar cotas recalcula toda a categoria."}
                    </p>
                    {d.categories.map((c, j) =>
                      c.disabled ? null : (
                        <details key={c.id}>
                          <summary>
                            {c.icon} {c.name} · {totals[j].count} cotas{" "}
                            {c.criterion && " · " + c.criterion}
                          </summary>
                          {rows.map((r, i) => (
                            <div className="pair" key={i}>
                              <span>{r.name}</span>
                              <b>{r.weights[j] || "Não participa"}</b>
                            </div>
                          ))}
                          {edit && (
                            <Button onClick={() => open("Categoria", j)}>
                              Editar cotas
                            </Button>
                          )}
                        </details>
                      ),
                    )}
                  </div>
                </>
              )}
              {tab === 3 && (
                <>
                  <div className="panel">
                    <div className="row">
                      <h2>{mine ? "Meus acertos" : "Quem paga a quem"}</h2>
                      {g && (
                        <button
                          onClick={() => {
                            setEveryone(!everyone);
                            setRecord("");
                          }}
                        >
                          {mine ? "Ver acertos de todos" : "Ver só os meus"}
                        </button>
                      )}
                    </div>
                    {phase === "open" && (
                      <p>
                        Valores provisórios. Aguarde o fechamento antes de
                        pagar.
                      </p>
                    )}
                    <details>
                      <summary>Por que pagar a essa pessoa?</summary>
                      <p>
                        Para reduzir o número de transferências, somamos o saldo
                        de cada grupo. Você pode pagar a alguém que não pagou
                        diretamente uma despesa sua.
                      </p>
                    </details>
                    {transfers.map(
                      (t, i) =>
                        (!mine || related(t)) && (
                          <StatementRow
                            key={i}
                            id={"suggestion" + i}
                            selection={payable && !busy ? selection : undefined}
                            actions={
                              <button
                                onClick={() => {
                                  setRecord("");
                                  open("Lançamento", -1, i);
                                }}
                              >
                                Registrar pagamento
                              </button>
                            }
                          >
                            <span>
                              {rows[t.from].name}
                              <small>Para {rows[t.to].name}</small>
                            </span>
                            <span>
                              <b>{money(t.value)}</b>
                            </span>
                          </StatementRow>
                        ),
                    )}
                    {!transfers.some((t) => !mine || related(t)) && (
                      <p>
                        {d.entries.length
                          ? "Nenhum acerto pendente."
                          : "Ainda não há despesas."}
                      </p>
                    )}
                  </div>
                  <div className="panel">
                    <h2>Acertos registrados</h2>
                    <Statement
                      d={d}
                      paymentsOnly
                      money={money}
                      key={scope + selected + String(mine)}
                      person={iPerson}
                      onlyMine={mine}
                      editable={edit && !busy}
                      selection={selection}
                      onRemove={removeRecord}
                      onEdit={(i) => open("Lançamento", i)}
                    />
                  </div>
                </>
              )}
              {tab === 7 && (
                <CategoryReport
                  key={scope}
                  d={d}
                  rows={rows}
                  totals={totals}
                  total={total}
                  go={setTab}
                />
              )}
              {tab === 4 && (
                <div className="panel">
                  <div className="row">
                    <h2>Categorias</h2>
                    {edit && (
                      <Button onClick={() => open("Categoria")}>
                        ＋ Categoria
                      </Button>
                    )}
                  </div>

                  {edit && d.categories.length > 0 && (
                    <p className="categoryNote">
                      Marque as categorias usadas neste evento. Desmarcar
                      preserva os gastos anteriores.
                    </p>
                  )}
                  {edit && categoryError && <p role="alert">{categoryError}</p>}
                  {d.categories.map((c, i) =>
                    c.disabled && !edit ? null : (
                      <div
                        key={c.id}
                        className={
                          "categoryLine" + (c.disabled ? " inactive" : "")
                        }
                      >
                        <label>
                          {edit && (
                            <input
                              type="checkbox"
                              aria-label={c.name}
                              checked={
                                toggling === c.id ? !!c.disabled : !c.disabled
                              }
                              disabled={busy || toggling !== null}
                              onChange={() => toggleCategory(c.id)}
                            />
                          )}
                          <span>
                            {c.icon} {c.name}
                            <small>
                              {toggling === c.id
                                ? "Salvando…"
                                : c.disabled
                                  ? totals[i].value
                                    ? "Inativa · histórico preservado"
                                    : "Inativa"
                                  : totals[i].count +
                                    " cotas · " +
                                    money(
                                      totals[i].count
                                        ? totals[i].value / totals[i].count
                                        : 0,
                                    ) +
                                    " por cota"}
                            </small>
                          </span>
                        </label>
                        <span>
                          {(!c.disabled || !!totals[i].value) &&
                            money(totals[i].value)}
                          {edit && !c.disabled && (
                            <button
                              disabled={toggling !== null}
                              onClick={() => open("Categoria", i)}
                            >
                              Editar
                            </button>
                          )}
                        </span>
                      </div>
                    ),
                  )}
                </div>
              )}
              {tab === 5 && owner && (
                <div className="panel">
                  <div className="row">
                    <h2>Permissões</h2>
                    <Button onClick={() => open("Permissões")}>
                      Gerenciar
                    </Button>
                  </div>
                  <p>{user?.email} · Proprietário</p>
                  {view.roles?.map((m) => (
                    <p key={m.uid}>
                      {m.email} · {m.role === "editor" ? "Editor" : "Leitor"}
                    </p>
                  ))}
                </div>
              )}
              {tab === 6 && owner && (
                <Sharing
                  key={id}
                  view={view}
                  money={money(total)}
                  balances={rows.map((r) => result(r.balance))}
                  generate={() => open("Compartilhar")}
                  revoke={() => run(() => change({ op: "revoke" }))}
                  busy={busy}
                />
              )}
            </>
          )}
        </main>
      </div>
      {modal && !stale && (
        <dialog
          ref={(el) => {
            if (el && !el.open) el.showModal();
          }}
          onCancel={() => setModal(undefined)}
        >
          <form
            className={modal === "Evento" ? "categoryForm" : undefined}
            onSubmit={submit}
          >
            <h2>{modal}</h2>
            {modal === "Status do evento" && (
              <>
                <label>
                  Status
                  <select name="phase" defaultValue={phase}>
                    {Object.entries(phases).map(([key, name]) => (
                      <option key={key} value={key}>
                        {name}
                      </option>
                    ))}
                  </select>
                </label>
                <p>
                  <b>Em andamento</b> permite lançar e corrigir despesas,
                  participantes e cotas. Os saldos podem mudar.
                </p>
                <p>
                  <b>Em acerto</b> permite apenas registrar pagamentos em
                  Acertos.
                </p>
                <p>
                  <b>Finalizado</b> deixa as contas disponíveis para consulta. É
                  preciso quitar os saldos antes de finalizar.
                </p>
                <small>
                  Para corrigir valores, volte a Em andamento. A mudança vale
                  também para os links compartilhados.
                </small>
              </>
            )}
            {modal === "Permissões" && (
              <label>
                E-mail cadastrado
                <Input name="email" type="email" required />
              </label>
            )}
            {modal === "Evento" && (
              <label>
                Nome do evento
                <Input
                  name="name"
                  placeholder="Ex.: Férias em família"
                  required
                />
              </label>
            )}
            {modal === "Evento" && <CategoryPicker categories={defaults} />}
            {(modal === "Participante" || modal === "Categoria") && (
              <QuotaFields d={d} index={index} modal={modal} remove={remove} />
            )}
            {modal === "Lançamento" && (
              <EntryFields
                d={d}
                index={index}
                transfer={transfer}
                cat={cat}
                setCat={setCat}
                remove={remove}
              />
            )}
            {modal === "Compartilhar" && (
              <>
                <label>
                  Validade
                  <select name="days">
                    <option value="7">7 dias</option>
                    <option value="30">30 dias</option>
                  </select>
                </label>
                {view.key && (
                  <p>Todos os links anteriores serão invalidados.</p>
                )}
              </>
            )}
            {modal === "Permissões" && (
              <label>
                Permissão
                <select name="role">
                  <option value="viewer">Leitor</option>
                  <option value="editor">Editor</option>
                  <option value="remove">Remover acesso</option>
                </select>
              </label>
            )}
            <p role="alert">{notice}</p>
            <footer>
              <Button
                type="button"
                onClick={() => {
                  setModal(undefined);
                  note("");
                }}
              >
                Cancelar
              </Button>
              <Button className="primary" disabled={busy}>
                {busy ? "Aguarde…" : "Salvar"}{" "}
              </Button>
            </footer>
          </form>
        </dialog>
      )}
    </>
  );
}
