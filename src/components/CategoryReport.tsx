import { useState, useEffect } from "react";
import type { Trip } from "@/lib/calc";
import type { ReportOptions } from "@/lib/reportPdf";
import { FileText, Download, Share2 } from "lucide-react";
export function CategoryReport({
  d,
  go,
}: {
  d: Trip;
  go: (n: number) => void;
}) {
  const [options, set] = useState<ReportOptions>({
    quotas: true,
    expenses: true,
    history: true,
  });
  const [output, ready] = useState<{
    file: File;
    url: string;
    d: Trip;
    options: ReportOptions;
  }>();
  const [error, fail] = useState("");
  const [attempt, retry] = useState(0);
  const [notice, note] = useState("");
  const current =
    output?.d === d && output.options === options ? output : undefined;
  useEffect(() => {
    let active = true,
      url = "";
    ready(undefined);
    fail("");
    note("");
    if (!d.entries.length) return;
    const timer = setTimeout(async () => {
      try {
        const { makeReport } = await import("@/lib/reportPdf");
        if (!active) return;
        const file = await makeReport(d, options);
        if (!active) return;
        url = URL.createObjectURL(file);
        ready({ file, url, d, options });
      } catch {
        if (active)
          fail(
            "Não foi possível gerar o PDF. Confira sua conexão e tente novamente.",
          );
      }
    }, 180);
    return () => {
      active = false;
      clearTimeout(timer);
      if (url) URL.revokeObjectURL(url);
    };
  }, [d, options, attempt]);
  async function share(file: File) {
    note("");
    try {
      if (!navigator.canShare?.({ files: [file] })) {
        note(
          "Neste navegador, baixe o PDF e envie o arquivo pelo aplicativo de sua escolha.",
        );
        return;
      }
      await navigator.share({
        files: [file],
        title: "Relatório geral – " + d.name,
      });
    } catch (e) {
      if ((e as Error).name !== "AbortError")
        note(
          "Não foi possível compartilhar. Baixe o PDF para enviá-lo como anexo.",
        );
    }
  }
  return (
    <div className="panel pdfReport">
      <div className="row">
        <h2>Relatório geral</h2>
        <button onClick={() => go(0)}>Resumo ›</button>
      </div>
      <h3>{d.name}</h3>
      {!d.entries.length ? (
        <p>O relatório estará disponível após o primeiro lançamento.</p>
      ) : (
        <>
          <p>
            O PDF inclui os saldos de todos os grupos e a divisão por categoria.
          </p>
          <fieldset>
            <legend>Incluir no PDF</legend>
            {(["quotas", "expenses", "history"] as const).map((k) => (
              <label key={k}>
                <input
                  type="checkbox"
                  checked={options[k]}
                  onChange={() => set((prev) => ({ ...prev, [k]: !prev[k] }))}
                />
                {
                  {
                    quotas: "Cotas por grupo",
                    expenses: "Detalhamento das despesas",
                    history: "Histórico de acertos",
                  }[k]
                }
              </label>
            ))}
          </fieldset>
          {error ? (
            <>
              <p role="alert">{error}</p>
              <button onClick={() => retry(attempt + 1)}>
                Tentar novamente
              </button>
            </>
          ) : current ? (
            <div className="pdfActions">
              <a href={current.url} target="_blank" rel="noopener noreferrer">
                <FileText size={18} />
                Visualizar PDF
              </a>
              <a href={current.url} download={current.file.name}>
                <Download size={18} />
                Baixar PDF
              </a>
              <button onClick={() => share(current.file)}>
                <Share2 size={18} />
                Compartilhar PDF
              </button>
            </div>
          ) : (
            <p role="status">Preparando PDF…</p>
          )}
          {notice && <p role="status">{notice}</p>}
          <small>
            O arquivo mostra os dados no momento da emissão. Quem receber uma
            cópia poderá consultá-la mesmo após o vencimento do link.
          </small>
        </>
      )}
    </div>
  );
}
