"use client";
import { useState, useEffect, type FormEvent } from "react";
import { useApp } from "@/contexts/AppContext";
import { useEvents } from "@/hooks/useEvents";
import { createEvent } from "@/firebase/events";
import { local } from "@/firebase";
import { parseBR } from "@/lib/date";
import { AppHeader } from "./AppHeader";
import { InstallApp } from "./InstallApp";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SummaryCards } from "@/components/SummaryCards";
import {
  calculate,
  defaults,
  icons,
  removeCategory,
  settlement,
} from "@/lib/calc";

const money = (n: number) =>
  (n / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const types = ["Individual", "Casal", "Família"];
const labels = [
  "Resumo",
  "Lançamentos",
  "Cotas",
  "Acertos",
  "Categorias",
  "Acessos",
];

type Menu =
  | "Entrar"
  | "Criar conta"
  | "Recuperar senha"
  | "Evento"
  | "Participante"
  | "Categoria"
  | "Lançamento"
  | "Compartilhar"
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
  const { user, guest, login, loginWithGoogle, signup, reset, resend } =
    useApp();
  const { loadFailed, events, id, view, notice, note, refresh, change, ready } =
    useEvents();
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
    edit = owner || view.access === "editor";
  const category = d.categories[index],
    group = d.groups[index],
    entry = d.entries[index],
    transfer = transfers[pay];
  const verified = user?.emailVerified;
  function open(m: Menu, i = -1, p = -1) {
    note("");
    setIndex(i);
    setPay(p);

    setCat(
      p >= 0
        ? settlement
        : (d.entries[i]?.cat ?? d.categories[0]?.id ?? settlement),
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
          categories: defaults,
          groups: [],
          entries: [],
        });
        await refresh(created.id);
        setTab(2);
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
      const data = structuredClone(d);
      if (modal === "Participante") {
        data.groups[group ? index : d.groups.length] = {
          name,
          type: val("type"),
          weights: d.categories.map((_, i) => +val("w" + i)),
        };
      }
      if (modal === "Categoria") {
        const pos = category ? index : d.categories.length;
        data.categories[pos] = {
          name,
          id:
            category?.id ??
            Math.max(settlement, ...d.categories.map((c) => c.id)) + 1,
          color: val("color"),
          icon: val("icon"),
        };
        data.groups.forEach((g, i) => (g.weights[pos] = +val("w" + i)));
      }
      if (modal === "Lançamento") {
        if (!/^\d+([,.]\d{1,2})?$/.test(val("value")))
          throw Error("Informe o valor como 125,50.");
        if (Number(val("value").replace(",", ".")) <= 0)
          throw Error(
            "O valor precisa ser maior que zero. Se houver desconto, informe o valor líquido.",
          );
        data.entries[entry ? index : d.entries.length] = {
          name,
          date: parseBR(val("date")),
          cat,
          value: Math.round(Number(val("value").replace(",", ".")) * 100),
          from: +val("from"),
          ...(cat === settlement && { to: +val("to") }),
        };
      }
      await change({ op: "save", data });
    });
  }
  function remove() {
    if (!confirm("Confirmar exclusão?")) return;
    run(async () => {
      const data = structuredClone(d);
      if (modal === "Categoria") removeCategory(data, index);
      else data.entries.splice(index, 1);
      await change({ op: "save", data });
    });
  }
  const people = d.groups.map((g, i) => (
    <option key={i} value={i}>
      {g.name}
    </option>
  ));
  const authForm =
    modal === "Entrar" ||
    modal === "Criar conta" ||
    modal === "Recuperar senha";
  const weight = (label: string, i: number, n: number) => (
    <div className="quota" key={i}>
      <label htmlFor={"weight" + i}>{label}</label>
      <div>
        <button
          type="button"
          aria-label={"Diminuir cotas de " + label}
          onClick={(e) =>
            (e.currentTarget.nextElementSibling as HTMLInputElement).stepDown()
          }
        >
          −
        </button>
        <Input
          id={"weight" + i}
          type="number"
          min="0"
          max="100"
          inputMode="numeric"
          required
          name={"w" + i}
          defaultValue={n}
        />
        <button
          type="button"
          aria-label={"Aumentar cotas de " + label}
          onClick={(e) =>
            (
              e.currentTarget.previousElementSibling as HTMLInputElement
            ).stepUp()
          }
        >
          +
        </button>
      </div>
    </div>
  );
  const guide = (
    <p className="guide">
      Use 0 para excluir, 1 para uma parte e 2 para duas. Para dividir por dias,
      informe quantos dias cada grupo ficou. A mudança vale para todas as
      despesas da categoria.
    </p>
  );
  const google =
    typeof window !== "undefined" &&
    location.hostname === "www.viajajunto.devb.com.br" ? (
      <>
        <p>Para entrar com Google, abra o Viaja Junto sem www.</p>
        <Button asChild>
          <a href="https://viajajunto.devb.com.br/">
            Abrir viajajunto.devb.com.br
          </a>
        </Button>
      </>
    ) : (
      <Button
        type="button"
        disabled={busy}
        onClick={() => run(loginWithGoogle)}
      >
        Entrar com Google
      </Button>
    );
  if (!ready) return <main>Carregando Viaja Junto…</main>;
  if (guest && !view.rev) return <main>{notice}</main>;
  if (!guest && !user) {
    const mode = authForm ? modal : "Entrar",
      signupMode = mode === "Criar conta",
      recover = mode === "Recuperar senha";
    return (
      <main className="login">
        <div>
          <img src="/viaja-junto.svg" width="252" alt="Viaja Junto" />
          {local && <small>Ambiente de teste</small>}
          <div className="panel">
            {!recover && (
              <>
                {google}
                <p className="divider">ou use seu e-mail</p>
                <div className="modes">
                  {(["Entrar", "Criar conta"] as const).map((m) => (
                    <Button
                      key={m}
                      disabled={busy}
                      aria-pressed={mode === m}
                      onClick={() => open(m)}
                    >
                      {m}
                    </Button>
                  ))}
                </div>
              </>
            )}
            <form key={mode} onSubmit={submit}>
              <h1>
                {recover
                  ? "Recuperar senha"
                  : signupMode
                    ? "Crie sua conta"
                    : "Acesse sua conta"}
              </h1>
              <label>
                E-mail
                <Input
                  autoComplete="email"
                  type="email"
                  name="email"
                  placeholder="seu@email.com"
                  required
                />
              </label>
              {!recover && (
                <label>
                  Senha
                  <Input
                    name="password"
                    type="password"
                    autoComplete={
                      signupMode ? "new-password" : "current-password"
                    }
                    minLength={6}
                    placeholder={
                      signupMode ? "Pelo menos 6 caracteres" : "Sua senha"
                    }
                    required
                  />
                </label>
              )}
              {notice && <p role="alert">{notice}</p>}
              <Button className="primary" disabled={busy} type="submit">
                {busy ? "Aguarde…" : recover ? "Enviar link" : mode}
              </Button>
              {!signupMode && (
                <Button
                  type="button"
                  disabled={busy}
                  variant="ghost"
                  onClick={() => open(recover ? "Entrar" : "Recuperar senha")}
                >
                  {recover ? "Voltar para entrar" : "Esqueci minha senha"}
                </Button>
              )}
            </form>
          </div>
          <InstallApp />
        </div>
      </main>
    );
  }

  return (
    <>
      <AppHeader run={run} />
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
            <div className="row">
              <em>
                {guest
                  ? "Evento compartilhado"
                  : owner
                    ? "Proprietário"
                    : edit
                      ? "Editor"
                      : "Leitor"}
              </em>
              {verified && (
                <section>
                  {events.length > 0 && (
                    <select
                      aria-label="Meus eventos"
                      value={id}
                      onChange={(e) => {
                        const next = e.target.value;
                        setTab(0);
                        run(() => refresh(next));
                      }}
                    >
                      {events.map((e) => (
                        <option key={e.id} value={e.id}>
                          {e.name}
                        </option>
                      ))}
                    </select>
                  )}
                  <Button onClick={() => open("Evento")}>＋ Novo evento</Button>
                </section>
              )}
            </div>
            <div className="row">
              <h1>{d.name}</h1>
              <section>
                {owner && (
                  <Button onClick={() => setTab(5)}>Compartilhar</Button>
                )}
                {edit && (
                  <Button
                    className="primary"
                    onClick={() =>
                      open(
                        !rows.length
                          ? "Participante"
                          : !d.categories.length
                            ? "Categoria"
                            : "Lançamento",
                      )
                    }
                  >
                    ＋ Lançamento
                  </Button>
                )}
              </section>
            </div>
            <SummaryCards
              total={total}
              rows={rows}
              transfers={transfers}
              d={d}
              money={money}
            />
            <nav>
              {labels.slice(0, owner ? 6 : 5).map((l, i) => (
                <Button
                  key={l}
                  className={tab === i ? "active" : ""}
                  onClick={() => setTab(i)}
                >
                  {l}
                </Button>
              ))}
            </nav>
            <div className="panel">
              <div className="row">
                <h2>
                  {
                    [
                      "Saldo por participante",
                      "Lançamentos",
                      "Cotas por participante",
                      "Quem paga a quem",
                      "Categorias",
                      "Acesso ao evento",
                    ][tab]
                  }
                </h2>
                {edit && (tab === 0 || tab === 2) && (
                  <Button onClick={() => open("Participante")}>
                    ＋ Participante
                  </Button>
                )}
                {edit && tab === 4 && (
                  <Button onClick={() => open("Categoria")}>
                    ＋ Categoria
                  </Button>
                )}
                {owner && tab === 5 && (
                  <Button onClick={() => open("Permissões")}>Gerenciar</Button>
                )}
              </div>
              {tab === 2 && (
                <p>
                  Zero exclui o participante da categoria. Alterar cotas
                  recalcula o evento inteiro.
                </p>
              )}
              <div className="scroll">
                <table>
                  <thead>
                    <tr>
                      {[
                        [
                          "Participante",
                          "Pagou",
                          "Sua parte",
                          "Acertos líquidos",
                          "Saldo",
                        ],
                        ["Descrição", "Data", "Quem pagou", "Valor", ""],
                        [
                          "Nome",
                          ...d.categories.map((c) => c.icon + " " + c.name),
                          "",
                        ],
                        ["De", "Para", "Valor", ""],
                        ["Categoria", "Cotas", "Total", ""],
                        ["E-mail", "Permissão"],
                      ][tab].map((h, i) => (
                        <th key={i}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {tab === 0 &&
                      rows.map((g, i) => (
                        <tr key={i}>
                          <td>
                            {g.name}
                            <small>{g.type}</small>
                          </td>
                          <td>{money(g.paid)}</td>
                          <td>{money(g.due)}</td>
                          <td>{money(g.settled)}</td>
                          <td>
                            <b className={g.balance < 0 ? "orange" : "green"}>
                              {money(Math.abs(g.balance))}
                            </b>
                            <small>
                              {g.balance < 0
                                ? "A pagar"
                                : g.balance
                                  ? "A receber"
                                  : "Quitado"}
                            </small>
                          </td>
                        </tr>
                      ))}
                    {tab === 1 &&
                      d.entries
                        .map((e, i) => {
                          const c = d.categories.find((c) => c.id === e.cat);
                          return (
                            <tr key={i}>
                              <td>
                                {e.name}
                                <small>
                                  {c
                                    ? c.icon + " " + c.name
                                    : "Acerto → " + rows[e.to!].name}
                                </small>
                              </td>
                              <td>{e.date.split("-").reverse().join("/")}</td>
                              <td>{rows[e.from].name}</td>
                              <td>{money(e.value)}</td>
                              <td>
                                {edit && (
                                  <Button onClick={() => open("Lançamento", i)}>
                                    Editar
                                  </Button>
                                )}
                              </td>
                            </tr>
                          );
                        })
                        .reverse()}
                    {tab === 2 &&
                      rows.map((g, i) => (
                        <tr key={i}>
                          <td>
                            {g.name}
                            <small>{g.type}</small>
                          </td>
                          {g.weights.map((w, j) => (
                            <td key={j}>{w}</td>
                          ))}
                          <td>
                            {edit && (
                              <Button onClick={() => open("Participante", i)}>
                                Editar
                              </Button>
                            )}
                          </td>
                        </tr>
                      ))}
                    {tab === 3 &&
                      transfers.map((t, i) => (
                        <tr key={i}>
                          <td>{rows[t.from].name}</td>
                          <td>{rows[t.to].name}</td>
                          <td>{money(t.value)}</td>
                          <td>
                            {edit && (
                              <Button onClick={() => open("Lançamento", -1, i)}>
                                Registrar
                              </Button>
                            )}
                          </td>
                        </tr>
                      ))}
                    {tab === 4 &&
                      d.categories.map((c, i) => (
                        <tr key={i}>
                          <td>
                            <span
                              className="dot"
                              style={{ background: c.color }}
                            />
                            {c.icon} {c.name}
                          </td>
                          <td>{totals[i].count}</td>
                          <td>{money(totals[i].value)}</td>
                          <td>
                            {edit && (
                              <Button onClick={() => open("Categoria", i)}>
                                Editar
                              </Button>
                            )}
                          </td>
                        </tr>
                      ))}
                    {owner && tab === 5 && (
                      <>
                        <tr>
                          <td>{user?.email}</td>
                          <td>Proprietário</td>
                        </tr>
                        {view.roles?.map((m) => (
                          <tr key={m.uid}>
                            <td>{m.email}</td>
                            <td>{m.role === "editor" ? "Editor" : "Leitor"}</td>
                          </tr>
                        ))}
                      </>
                    )}
                  </tbody>
                </table>
              </div>
              {tab === 3 && !transfers.length && (
                <p>Todos os saldos estão zerados.</p>
              )}
            </div>
            {tab === 0 && (
              <div className="panel">
                <h2>Divisão por categoria</h2>
                {totals.map((t, i) => {
                  const c = d.categories[i];
                  return (
                    <div key={i}>
                      <div className="row">
                        <b>
                          {c.icon} {c.name}
                        </b>
                        {money(t.value)}
                      </div>
                      <small>
                        {t.count} {t.count === 1 ? "cota" : "cotas"} ·{" "}
                        {money(t.count ? t.value / t.count : 0)} por cota
                      </small>
                      <div className="bar">
                        <div
                          style={{
                            background: c.color,
                            width: (total ? (100 * t.value) / total : 0) + "%",
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            {tab === 3 && (
              <div className="panel">
                <h2>Acertos registrados</h2>
                {d.entries
                  .filter((e) => e.cat === settlement)
                  .map((e, i) => (
                    <p key={i}>
                      {rows[e.from].name} → {rows[e.to!].name} ·{" "}
                      {money(e.value)}
                    </p>
                  ))}
              </div>
            )}
            {owner && tab === 5 && (
              <div className="panel">
                <h2>Link de leitura</h2>
                <p>
                  Qualquer pessoa com o link poderá visualizar os lançamentos
                  sem login.
                </p>
                {view.key ? (
                  <>
                    <p className="green">
                      Válido até{" "}
                      {new Date(view.expiresAt!).toLocaleString("pt-BR")}
                    </p>
                    <Input readOnly value={location.origin + "/#" + view.key} />
                    <section className="my-3">
                      <Button
                        onClick={() =>
                          run(async () => {
                            await navigator.clipboard.writeText(
                              location.origin + "/#" + view.key,
                            );
                            note("Link copiado.");
                          })
                        }
                      >
                        Copiar link
                      </Button>
                      <Button
                        onClick={() => run(() => change({ op: "revoke" }))}
                      >
                        Revogar
                      </Button>
                    </section>
                  </>
                ) : view.expiresAt ? (
                  <p>Link expirado</p>
                ) : null}
                <Button onClick={() => open("Compartilhar")}>Gerar link</Button>
              </div>
            )}
          </>
        )}{" "}
      </main>
      {modal && (
        <dialog
          ref={(el) => {
            if (el && !el.open) el.showModal();
          }}
          onCancel={() => setModal(undefined)}
        >
          <form onSubmit={submit}>
            <h2>{modal}</h2>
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
            {modal === "Participante" && (
              <>
                <label>
                  Nome da pessoa ou grupo
                  <Input name="name" required defaultValue={group?.name} />
                </label>
                <label>
                  Controle
                  <select
                    name="type"
                    defaultValue={group?.type}
                    onChange={(e) => {
                      if (!group) {
                        const form = e.target.form!;
                        d.categories.forEach((_, i) => {
                          (
                            form.elements.namedItem("w" + i) as HTMLInputElement
                          ).value = String(e.target.selectedIndex + 1);
                        });
                      }
                    }}
                  >
                    {types.map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </label>
                <h3>Cotas por categoria</h3>
                {guide}
                <div className="quotaList">
                  {d.categories.map((c, i) =>
                    weight(c.icon + " " + c.name, i, group?.weights[i] ?? 1),
                  )}
                </div>
              </>
            )}
            {modal === "Categoria" && (
              <>
                <label>
                  Nome
                  <Input
                    name="name"
                    maxLength={40}
                    required
                    defaultValue={category?.name}
                  />
                </label>
                <div className="grid">
                  <label>
                    Ícone
                    <select name="icon" defaultValue={category?.icon ?? "📦"}>
                      {icons.map((i) => (
                        <option key={i}>{i}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Cor
                    <Input
                      type="color"
                      name="color"
                      defaultValue={category?.color ?? "#42e5b4"}
                    />
                  </label>
                </div>
                <h3>Cotas por participante</h3>
                {guide}
                <div className="grid">
                  {rows.map((g, i) =>
                    weight(
                      g.name,
                      i,
                      g.weights[index] ?? types.indexOf(g.type) + 1,
                    ),
                  )}
                </div>
                {category &&
                  (d.entries.some((e) => e.cat === category.id) ? (
                    <small>
                      Reclassifique os lançamentos para excluir esta categoria.
                    </small>
                  ) : (
                    <Button type="button" onClick={remove}>
                      Excluir categoria
                    </Button>
                  ))}
              </>
            )}
            {modal === "Lançamento" && (
              <>
                <label>
                  Descrição
                  <Input
                    name="name"
                    required
                    defaultValue={entry?.name ?? (transfer ? "Acerto" : "")}
                  />
                </label>
                <label>
                  Valor em reais
                  <Input
                    name="value"
                    inputMode="decimal"
                    required
                    defaultValue={
                      entry || transfer
                        ? ((entry ?? transfer).value / 100)
                            .toFixed(2)
                            .replace(".", ",")
                        : ""
                    }
                  />
                </label>
                <label>
                  Data (dia/mês/ano)
                  <Input
                    type="text"
                    name="date"
                    placeholder="DD/MM/AAAA"
                    inputMode="numeric"
                    maxLength={10}
                    required
                    onChange={(e) => {
                      const v = e.target.value;
                      if (
                        (e.nativeEvent as InputEvent).inputType?.startsWith(
                          "delete",
                        )
                      )
                        return;
                      const digits = v.replace(/\D/g, "").slice(0, 8);

                      e.target.value = digits
                        .replace(/^(\d{2})(\d)/, "$1/$2")
                        .replace(/^(\d{2}\/\d{2})(\d)/, "$1/$2");
                    }}
                    defaultValue={
                      entry
                        ? entry.date.split("-").reverse().join("/")
                        : new Date().toLocaleDateString("pt-BR")
                    }
                  />
                </label>
                <label>
                  Categoria
                  <select value={cat} onChange={(e) => setCat(+e.target.value)}>
                    {d.categories.map((c) => (
                      <option value={c.id} key={c.id}>
                        {c.icon} {c.name}
                      </option>
                    ))}
                    <option value={settlement}>Acerto</option>
                  </select>
                </label>
                <label>
                  Quem pagou
                  <select
                    name="from"
                    defaultValue={entry?.from ?? transfer?.from}
                  >
                    {people}
                  </select>
                </label>
                {cat === settlement && (
                  <label>
                    Quem recebeu
                    <select
                      name="to"
                      defaultValue={entry?.to ?? transfer?.to ?? 1}
                    >
                      {people}
                    </select>
                  </label>
                )}
                {entry && (
                  <Button type="button" onClick={remove}>
                    Excluir lançamento
                  </Button>
                )}
              </>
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
                {view.key && <p>O link atual será invalidado.</p>}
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
                {busy
                  ? "Aguarde…"
                  : authForm
                    ? modal === "Recuperar senha"
                      ? "Enviar link"
                      : modal
                    : "Salvar"}
              </Button>
            </footer>
          </form>
        </dialog>
      )}
    </>
  );
}
