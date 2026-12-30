import { useState } from "react";
import { groupUrl, message } from "@/lib/sharing";
import type { View } from "@/lib/calc";
import { Button } from "./ui/button";
import { Copy, MessageCircle } from "lucide-react";
export function Sharing({
  view,
  money,
  balances,
  generate,
  revoke,
  busy,
}: {
  view: View;
  money: string;
  balances: string[];
  generate: () => void;
  revoke: () => void;
  busy: boolean;
}) {
  const groups = view.data.groups;
  const [mode, modeSet] = useState(groups.length ? 2 : 0),
    [person, set] = useState(0),
    [general, include] = useState(true),
    [total, show] = useState(false),
    [balance, detail] = useState(false),
    [feedback, say] = useState("");
  const date = view.expiresAt
    ? new Date(view.expiresAt).toLocaleString("pt-BR")
    : "";
  const url = location.origin + "/#" + (view.key || "");
  const text =
    mode === 2
      ? message(
          view.data.name,
          groups,
          url,
          date,
          total ? money : "",
          balance ? balances : [],
          general,
        )
      : mode === 1 && groups[person]
        ? groupUrl(url, groups[person], person)
        : url;
  const wa = "https://wa.me/?text=" + encodeURIComponent(text);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      say("Copiado.");
    } catch {
      say("Selecione o texto da prévia e copie manualmente.");
    }
  }
  return (
    <div className="panel share" onChange={() => say("")}>
      <h2>Compartilhar evento</h2>
      <div className="modes">
        {["Geral", "Individual", "Lista de links"].map((s, i) => (
          <button
            key={i}
            disabled={!!i && !groups.length}
            aria-pressed={mode === i}
            onClick={() => {
              modeSet(i);
              say("");
            }}
          >
            {s}
          </button>
        ))}
      </div>
      <p>
        {
          [
            "O convidado escolhe uma pessoa, casal ou família.",
            "Abre no saldo escolhido.",
            "Uma mensagem com um link por pessoa, casal ou família.",
          ][mode]
        }{" "}
        Todos podem consultar o evento inteiro sem login. Ninguém pode editar
        pelo link.
      </p>
      {mode === 1 && (
        <label>
          Participante
          <select value={person} onChange={(e) => set(+e.target.value)}>
            {groups.map((g, i) => (
              <option key={i} value={i}>
                {g.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {mode === 2 && (
        <>
          {[
            "Incluir resumo geral",
            "Incluir total do evento",
            "Incluir saldos individuais",
          ].map((s, i) => (
            <label key={s} className="option">
              <input
                type="checkbox"
                checked={[general, total, balance][i]}
                onChange={(e) => [include, show, detail][i](e.target.checked)}
              />
              {s}
            </label>
          ))}
          {(balance || total) && (
            <small>Os valores na mensagem não se atualizam após o envio.</small>
          )}
        </>
      )}
      {view.key ? (
        <>
          <p>Válido até {date}</p>
          <label>
            {mode === 2 ? "Prévia da mensagem" : "Link de leitura"}
            <textarea
              readOnly
              rows={mode === 2 ? 9 : 3}
              onFocus={(e) => e.target.select()}
              value={text}
            />
          </label>
          <section>
            <Button onClick={copy}>
              <Copy />
              Copiar {mode === 2 ? "mensagem" : "link"}
            </Button>
            {wa.length <= 8000 && (
              <a className="wa" href={wa} target="_blank" rel="noreferrer">
                <MessageCircle size={17} />
                WhatsApp
              </a>
            )}
          </section>
          {wa.length > 8000 && (
            <p>Lista extensa. Copie e cole a mensagem no WhatsApp em partes.</p>
          )}
          <p role="status">{feedback}</p>
          <section>
            <Button disabled={busy} onClick={generate}>
              Renovar links
            </Button>
            <Button
              disabled={busy}
              onClick={() => {
                if (confirm("Revogar todos os links deste evento?")) revoke();
              }}
            >
              Revogar todos
            </Button>
          </section>
        </>
      ) : (
        <>
          {date && <p>Link expirado</p>}
          <Button className="primary" onClick={generate}>
            Gerar {mode === 2 ? "lista de links" : "link"}
          </Button>
        </>
      )}
    </div>
  );
}
