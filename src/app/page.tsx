"use client";
import { useState, useEffect, useRef, type FormEvent } from "react";
import {
  onAuthStateChanged,
  signInWithPopup,
  GoogleAuthProvider,
  signOut,
  sendPasswordResetEmail,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendEmailVerification,
  type User,
} from "firebase/auth";
import { client, local } from "../lib/firebase";
import {
  calculate,
  defaults,
  demo,
  icons,
  removeCategory,
  settlement,
  type View,
} from "../lib/calc";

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
const blank: View = { data: demo, rev: 0 };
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
      )[code] ?? "Falha no login: " + code
    );
  return e instanceof Error ? e.message : "Não foi possível concluir.";
};
async function api<T = unknown>(op: string, args: object = {}): Promise<T> {
  const token =
    op === "public" ? null : await client().currentUser?.getIdToken();
  const res = await fetch("/api", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token && { Authorization: "Bearer " + token }),
    },
    body: JSON.stringify({ op, ...args }),
  });
  const body = await res.json();
  if (!res.ok) throw Error(body.error);
  return body;
}
export default function Page() {
  const [user, setUser] = useState<User | null>(null),
    [ready, setReady] = useState(false);
  const [events, setEvents] = useState<{ id: string; name: string }[]>([]),
    [id, setId] = useState("");
  const [view, setView] = useState(blank),
    [guest, setGuest] = useState(false);
  const [tab, setTab] = useState(0),
    [notice, note] = useState(""),
    [busy, setBusy] = useState(false);
  const [modal, setModal] = useState<Menu>(),
    [index, setIndex] = useState(-1),
    [clone, setClone] = useState(false);
  const [cat, setCat] = useState(0),
    [pay, setPay] = useState(-1);
  const generation = useRef(0);
  const d = view.data,
    { rows, transfers, totals, total } = calculate(d);
  const owner = view.access === "owner",
    edit = owner || view.access === "editor";
  const category = d.categories[index],
    group = d.groups[index],
    entry = d.entries[index],
    transfer = transfers[pay];
  const verified = user?.emailVerified;
  async function refresh(selected = "") {
    const epoch = ++generation.current;
    const list = await api<typeof events>("list");
    const current = list.find((e) => e.id === selected) ?? list[0];
    const v = current ? await api<View>("read", { id: current.id }) : blank;
    if (epoch !== generation.current) return;
    setEvents(list);
    setId(current?.id ?? "");
    setView(v);
  }
  useEffect(() => {
    const key = location.hash.slice(1);
    if (key) {
      setGuest(true);
      api<View>("public", { key })
        .then(setView)
        .catch((e) => note(fail(e)))
        .finally(() => setReady(true));
      return;
    }
    return onAuthStateChanged(client(), async (u) => {
      generation.current++;
      setUser(u);
      setView(blank);
      setId("");
      setEvents([]);
      setTab(0);
      try {
        if (u?.emailVerified) await refresh();
      } catch (e) {
        note(fail(e));
      } finally {
        setReady(true);
      }
    });
  }, []);
  useEffect(() => {
    if (!view.expiresAt || (!guest && !view.key)) return;
    let timer: ReturnType<typeof setTimeout>;
    function tick() {
      const left = view.expiresAt! - Date.now();
      if (left > 0) timer = setTimeout(tick, Math.min(left, 3600000));
      else if (guest) {
        setView(blank);
        note("Link expirado. Solicite outro ao proprietário.");
      } else setView({ ...view, key: undefined });
    }
    tick();
    return () => clearTimeout(timer);
  }, [view, guest]);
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
  async function change(op: string, args: object = {}) {
    await api(op, { id, rev: view.rev, ...args });
    await refresh(id);
  }
  function submit(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const f = new FormData(ev.currentTarget);
    const val = (k: string) => String(f.get(k) ?? "").trim();
    const email = val("email"),
      password = String(f.get("password")),
      name = val("name");
    run(async () => {
      const auth = client();
      if (modal === "Entrar")
        return signInWithEmailAndPassword(auth, email, password);
      if (modal === "Criar conta") {
        const account = await createUserWithEmailAndPassword(
          auth,
          email,
          password,
        );
        return sendEmailVerification(account.user);
      }
      if (modal === "Recuperar senha") {
        await sendPasswordResetEmail(auth, email);
        note("Confira seu e-mail para redefinir a senha.");
        return;
      }
      if (modal === "Evento") {
        const created = await api<{ id: string }>("create", {
          data: clone
            ? { ...demo, name }
            : { name, categories: defaults, groups: [], entries: [] },
        });
        await refresh(created.id);
        setTab(clone ? 0 : 2);
        return;
      }
      if (modal === "Compartilhar")
        return change("share", { days: Number(val("days")) });
      if (modal === "Permissões")
        return change("grant", { email, role: val("role") });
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
          throw Error("O valor precisa ser maior que zero. Se houver desconto, informe o valor líquido.");
        data.entries[entry ? index : d.entries.length] = {
          name,
          date: val("date"),
          cat,
          value: Math.round(Number(val("value").replace(",", ".")) * 100),
          from: +val("from"),
          ...(cat === settlement && { to: +val("to") }),
        };
      }
      await change("save", { data });
    });
  }
  function remove() {
    if (!confirm("Confirmar exclusão?")) return;
    run(async () => {
      const data = structuredClone(d);
      if (modal === "Categoria") removeCategory(data, index);
      else data.entries.splice(index, 1);
      await change("save", { data });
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
      <input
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
    <button
      type="button"
      disabled={busy}
      onClick={() =>
        run(() => signInWithPopup(client(), new GoogleAuthProvider()))
      }
    >
      Entrar com Google
    </button>
  );
  if (!ready) return <main>Carregando Viaja Junto…</main>;
  if (guest && !view.rev) return <main>{notice}</main>;
  return (
    <>
      <header>
        <div>
          <img
            src="/viaja-junto.svg"
            width="218"
            height="40"
            alt="Viaja Junto"
          />
          <section>
            {local && <small>Ambiente de teste</small>}
            {guest ? (
              <small>Somente leitura</small>
            ) : user ? (
              <>
                <small>{user.email}</small>
                <button onClick={() => run(() => signOut(client()))}>
                  Sair
                </button>
              </>
            ) : (
              <>
                {google}
                <button onClick={() => open("Entrar")}>Entrar</button>
                <button className="primary" onClick={() => open("Criar conta")}>
                  Criar conta
                </button>
              </>
            )}
          </section>
        </div>
      </header>
      <main>
        {!modal && notice && <p role="alert">{notice}</p>}
        {user && !verified && (
          <div className="panel">
            <h2>Confirme seu e-mail</h2>
            <p>Abra o link recebido e volte para acessar seus eventos.</p>
            <section>
              <button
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
              </button>
              <button
                onClick={() =>
                  run(async () => {
                    await sendEmailVerification(user);
                    note("Verificação reenviada.");
                  })
                }
              >
                Reenviar e-mail
              </button>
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
              <button onClick={() => open("Evento")}>＋ Novo evento</button>
              {!id && (
                <button onClick={() => open("Evento", -1, -1, true)}>
                  Copiar exemplo
                </button>
              )}
            </section>
          )}
        </div>
        <div className="row">
          <h1>{d.name}</h1>
          <section>
            {owner && <button onClick={() => setTab(5)}>Compartilhar</button>}
            {edit && (
              <button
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
              </button>
            )}
          </section>
        </div>
        <div className="cards">
          {[
            [
              "Total de despesas",
              money(total),
              d.entries.filter((e) => e.cat !== settlement).length +
                " lançamentos",
            ],
            ["Participantes", rows.length, "Pessoas ou grupos"],
            [
              "A acertar",
              money(transfers.reduce((s, t) => s + t.value, 0)),
              transfers.length + " transferências sugeridas",
            ],
          ].map(([title, value, detail]) => (
            <div key={title}>
              <small>{title}</small>
              <b>{value}</b>
              <small>{detail}</small>
            </div>
          ))}
        </div>
        <nav>
          {labels.slice(0, owner ? 6 : 5).map((l, i) => (
            <button
              key={l}
              className={tab === i ? "active" : ""}
              onClick={() => setTab(i)}
            >
              {l}
            </button>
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
              <button onClick={() => open("Participante")}>
                ＋ Participante
              </button>
            )}
            {edit && tab === 4 && (
              <button onClick={() => open("Categoria")}>＋ Categoria</button>
            )}
            {owner && tab === 5 && (
              <button onClick={() => open("Permissões")}>Gerenciar</button>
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
                              <button onClick={() => open("Lançamento", i)}>
                                Editar
                              </button>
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
                          <button onClick={() => open("Participante", i)}>
                            Editar
                          </button>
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
                          <button onClick={() => open("Lançamento", -1, i)}>
                            Registrar
                          </button>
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
                          <button onClick={() => open("Categoria", i)}>
                            Editar
                          </button>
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
                <input readOnly value={location.origin + "/#" + view.key} />
                <section className="my-3">
                  <button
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
                  </button>
                  <button onClick={() => run(() => change("revoke"))}>
                    Revogar
                  </button>
                </section>
              </>
            ) : view.expiresAt ? (
              <p>Link expirado</p>
            ) : null}
            <button onClick={() => open("Compartilhar")}>Gerar link</button>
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
                E-mail cadastrado
                <input name="email" type="email" required />
              </label>
            )}
            {authForm && modal !== "Recuperar senha" && (
              <label>
                Senha
                <input name="password" type="password" minLength={6} required />
              </label>
            )}
            {modal === "Entrar" && (
              <button type="button" onClick={() => open("Recuperar senha")}>
                Esqueci minha senha
              </button>
            )}
            {modal === "Evento" && (
              <label>
                Nome do evento
                <input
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
                  <input name="name" required defaultValue={group?.name} />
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
                  <input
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
                    <input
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
                    <button type="button" onClick={remove}>
                      Excluir categoria
                    </button>
                  ))}
              </>
            )}
            {modal === "Lançamento" && (
              <>
                <label>
                  Descrição
                  <input
                    name="name"
                    required
                    defaultValue={entry?.name ?? (transfer ? "Acerto" : "")}
                  />
                </label>
                <label>
                  Valor em reais
                  <input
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
                  <input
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
                  <button type="button" onClick={remove}>
                    Excluir lançamento
                  </button>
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
              <button
                type="button"
                onClick={() => {
                  setModal(undefined);
                  note("");
                }}
              >
                Cancelar
              </button>
              <button className="primary" disabled={busy}>
                {busy
                  ? "Aguarde…"
                  : authForm
                    ? modal === "Recuperar senha"
                      ? "Enviar link"
                      : modal
                    : "Salvar"}
              </button>
            </footer>
          </form>
        </dialog>
      )}
    </>
  );
}
