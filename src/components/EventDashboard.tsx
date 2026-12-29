"use client";
import { useState, useEffect, type FormEvent } from "react";
import { useApp } from "@/contexts/AppContext";
import { useEvents } from "@/hooks/useEvents";
import { createEvent } from "@/firebase/events";
import { AppHeader } from "./AppHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SummaryCards } from "@/components/SummaryCards";
import {
  calculate,
  defaults,
  demo,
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
  const { events, id, view, notice, note, refresh, change, ready } =
    useEvents();
  const [tab, setTab] = useState(0),
    [busy, setBusy] = useState(false);
  const [modal, setModal] = useState<Menu>(),
    [index, setIndex] = useState(-1),
    [clone, setClone] = useState(false);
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
  function open(m: Menu, i = -1, p = -1, copy = false) {
    note("");
    setIndex(i);
    setPay(p);
    setClone(copy);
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
      if (modal === "Entrar") return login(email, password);
      if (modal === "Criar conta") return signup(email, password);
      if (modal === "Recuperar senha") {
        await reset(email);
        note("Confira seu e-mail para redefinir a senha.");
        return;
      }
      if (modal === "Evento") {
        const created = await createEvent(
          clone
            ? { ...demo, name }
            : { name, categories: defaults, groups: [], entries: [] },
        );
        await refresh(created.id);
        setTab(clone ? 0 : 2);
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
          date: val("date"),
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
    <label key={i}>
      {label}
      <Input
        type="number"
        min="0"
        max="100"
        required
        name={"w" + i}
        defaultValue={n}
      />
    </label>
  );
  const google = (
    <Button type="button" disabled={busy} onClick={() => run(loginWithGoogle)}>
      Entrar com Google
    </Button>
  );
  if (!ready) return <main>Carregando Viaja Junto…</main>;
  if (guest && !view.rev) return <main>{notice}</main>;
  return (
    <>
      <AppHeader open={open} run={run} google={google} />
      <main>
        {!modal && notice && <p role="alert">{notice}</p>}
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
        <div className="row">
          <em>
            {guest
              ? "Evento compartilhado"
              : owner
                ? "Proprietário"
                : edit
                  ? "Editor"
                  : id
                    ? "Leitor"
                    : "Demonstração • nomes fictícios"}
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
              {!id && (
                <Button onClick={() => open("Evento", -1, -1, true)}>
                  Copiar exemplo
                </Button>
              )}
            </section>
          )}
        </div>
        <div className="row">
          <h1>{d.name}</h1>
          <section>
            {owner && <Button onClick={() => setTab(5)}>Compartilhar</Button>}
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
              <Button onClick={() => open("Categoria")}>＋ Categoria</Button>
            )}
            {owner && tab === 5 && (
              <Button onClick={() => open("Permissões")}>Gerenciar</Button>
            )}
          </div>
          {tab === 2 && (
            <p>
              Zero exclui o participante da categoria. Alterar cotas recalcula o
              evento inteiro.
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
                        <span className="dot" style={{ background: c.color }} />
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
                    {t.count} cotas · {money(t.count ? t.value / t.count : 0)}{" "}
                    por cota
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
                  {rows[e.from].name} → {rows[e.to!].name} · {money(e.value)}
                </p>
              ))}
          </div>
        )}
        {owner && tab === 5 && (
          <div className="panel">
            <h2>Link de leitura</h2>
            <p>
              Qualquer pessoa com o link poderá visualizar os lançamentos sem
              login.
            </p>
            {view.key ? (
              <>
                <p className="green">
                  Válido até {new Date(view.expiresAt!).toLocaleString("pt-BR")}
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
                  <Button onClick={() => run(() => change({ op: "revoke" }))}>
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
            {authForm && modal !== "Recuperar senha" && google}
            {(authForm || modal === "Permissões") && (
              <label>
                E-mail
                <Input name="email" type="email" required />
              </label>
            )}
            {authForm && modal !== "Recuperar senha" && (
              <label>
                Senha
                <Input name="password" type="password" minLength={6} required />
              </label>
            )}
            {modal === "Entrar" && (
              <Button type="button" onClick={() => open("Recuperar senha")}>
                Esqueci minha senha
              </Button>
            )}
            {modal === "Evento" && (
              <label>
                Nome do evento
                <Input
                  name="name"
                  defaultValue={clone ? demo.name : ""}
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
                <div className="grid">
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
                  Data
                  <Input
                    type="date"
                    name="date"
                    required
                    defaultValue={
                      entry?.date ?? new Date().toLocaleDateString("sv-SE")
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
