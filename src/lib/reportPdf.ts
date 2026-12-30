import {
  PDFDocument,
  StandardFonts,
  rgb,
  PageSizes,
  type PDFPage,
} from "pdf-lib";
import { calculate, breakdown, phases, settlement, type Trip } from "./calc";
export type ReportOptions = {
  quotas: boolean;
  expenses: boolean;
  history: boolean;
};
const navy = rgb(0.03, 0.106, 0.21),
  blue = rgb(0.14, 0.28, 0.43),
  orange = rgb(1, 0.6, 0.26),
  white = rgb(1, 1, 1),
  pale = rgb(0.935, 0.959, 0.986),
  red = rgb(0.7, 0.12, 0.17),
  green = rgb(0.02, 0.42, 0.28);
const cash = (n: number) =>
  (n / 100)
    .toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
    .replace(/\s/g, " ");
type Line = {
  cells: string[];
  total?: boolean;
  colors?: Record<number, ReturnType<typeof rgb>>;
};
export async function makeReport(d: Trip, options: ReportOptions) {
  const pdf = await PDFDocument.create();
  pdf.setTitle("Relatório geral — " + d.name);
  pdf.setAuthor("Viaja Junto");
  const regular = await pdf.embedFont(StandardFonts.Helvetica),
    bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const logo = await pdf.embedPng(
    await (await fetch("/viaja-junto.png?v=horizonte1")).arrayBuffer(),
  );
  const [H, W] = PageSizes.A4,
    pad = 30,
    span = W - 2 * pad;
  const { rows, totals, total } = calculate(d);
  const when = new Date().toLocaleString("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  });
  const status = phases[d.phase ?? "open"];
  const valid = new Set(regular.getCharacterSet());
  const clean = (s: string) =>
    Array.from(s.normalize().replace(/\s+/g, " "))
      .map((ch) => (valid.has(ch.codePointAt(0)!) ? ch : "?"))
      .join("");
  const width = (s: string, size: number) => bold.widthOfTextAtSize(s, size);
  function lines(v: string, max: number, size: number) {
    const out: string[] = [];
    let cur = "";
    for (const word of clean(v).split(" ")) {
      if (cur && width(cur + " " + word, size) > max) {
        out.push(cur);
        cur = "";
      }
      if (cur) cur += " ";
      for (const ch of word) {
        if (width(cur + ch, size) > max) {
          out.push(cur);
          cur = "";
        }
        cur += ch;
      }
    }
    return [...out, cur];
  }
  let page: PDFPage,
    y = 0;
  function text(
    s: string,
    x: number,
    top: number,
    size = 11,
    heavy = false,
    color = navy,
    right = false,
  ) {
    const font = heavy ? bold : regular,
      t = clean(s);
    page.drawText(t, {
      x: right ? x - font.widthOfTextAtSize(t, size) : x,
      y: H - top - size,
      size,
      font,
      color,
    });
  }
  function band(
    top: number,
    h: number,
    color: ReturnType<typeof rgb>,
    x = pad,
    w = span,
  ) {
    page.drawRectangle({ x, y: H - top - h, width: w, height: h, color });
  }
  function table(
    title: string,
    subtitle: string,
    headers: string[],
    weights: number[],
    numeric: number,
    entries: Line[],
  ) {
    const widths = weights.map(
      (w) => (span * w) / weights.reduce((a, b) => a + b, 0),
    );
    function measure(line: Line, head = false) {
      const size = head ? 10 : 11;
      const parts = line.cells.map((v, i) =>
        v.split("\n").flatMap((s) => lines(s, widths[i] - 15, size)),
      );
      const h = Math.max(...parts.map((p) => p.length)) * 14 + 13;
      return { h, parts, size };
    }
    function draw(line: Line, head = false, reserve = 0) {
      const { h, parts, size } = measure(line, head);
      if (!head && y + h + reserve > H - 43) start();
      if (head || line.total) band(y, h, head ? navy : pale);
      let x = pad;
      parts.forEach((list, i) => {
        const end = i >= numeric;
        list.forEach((t, k) =>
          text(
            t,
            end ? x + widths[i] - 7 : x + 7,
            y + 6 + k * 14,
            size,
            head || !!line.total || i === 0 || i === headers.length - 1,
            head ? white : (line.colors?.[i] ?? navy),
            end,
          ),
        );
        x += widths[i];
      });
      y += h;
      band(y, 0.65, rgb(0.8, 0.85, 0.91));
    }
    function start(continued = false) {
      if (!continued) {
        page = pdf.addPage([W, H]);
        band(0, 52, navy, 0, W);
        band(52, 3, orange, 0, W);
        page.drawImage(logo, { x: pad, y: H - 40, width: 144, height: 26 });
        text(
          "RELATÓRIO GERAL    /    " + status.toUpperCase(),
          W - pad,
          19,
          10,
          true,
          white,
          true,
        );
        y = 69;
        for (const l of lines(d.name, span, 17)) {
          text(l, pad, y, 17, true);
          y += 21;
        }
      } else y += 17;
      text(title, pad, y + 4, 14, true, blue);
      if (!continued)
        text(
          "Despesas    " + cash(total),
          W - pad,
          y + 4,
          13,
          true,
          blue,
          true,
        );
      y += 26;
      for (const l of lines(subtitle, span, 10)) {
        text(l, pad, y, 10, false, blue);
        y += 13;
      }
      y += 9;
      draw({ cells: headers }, true);
    }
    const room =
      52 +
      lines(subtitle, span, 10).length * 13 +
      measure({ cells: headers }, true).h +
      entries.slice(0, 12).reduce((n, r) => n + measure(r).h, 0);
    start(y > 0 && entries.length <= 12 && y + room <= H - 43);
    entries.forEach((line, i) =>
      draw(line, false, entries[i + 1]?.total ? measure(entries[i + 1]).h : 0),
    );
  }
  const sorted = [...d.entries].sort((a, b) => a.date.localeCompare(b.date));
  const sent = rows.map(() => 0),
    received = rows.map(() => 0);
  for (const e of sorted)
    if (e.cat === settlement) {
      sent[e.from] += e.value;
      received[e.to!] += e.value;
    }
  const sum = (xs: number[]) => xs.reduce((s, v) => s + v, 0);
  const label = (n: number) =>
    n === 0 ? "Em dia" : n < 0 ? "A pagar" : "A receber";
  table(
    "Saldo por grupo",
    "Pago direto e acertos enviados contam a favor do grupo. Desconte os acertos recebidos e a parte nas despesas. O saldo pode mudar enquanto o evento estiver aberto.",
    [
      "Grupo",
      "Parte nas despesas",
      "Pago direto",
      "Acertos enviados",
      "Acertos recebidos",
      "Saldo",
    ],
    [162, 119, 110, 110, 110, 155],
    1,
    [
      ...rows.map((r, i) => ({
        cells: [
          r.name,
          cash(r.due),
          cash(r.paid),
          cash(sent[i]),
          cash(received[i]),
          label(r.balance) + (r.balance ? " " + cash(Math.abs(r.balance)) : ""),
        ],
        colors: { 5: r.balance < 0 ? red : r.balance > 0 ? green : blue },
      })),
      {
        total: true,
        cells: [
          "Total",
          cash(total),
          cash(sum(rows.map((r) => r.paid))),
          cash(sum(sent)),
          cash(sum(received)),
          "A acertar " + cash(sum(rows.map((r) => Math.max(0, r.balance)))),
        ],
      },
    ],
  );
  const cats = d.categories
    .map((c, j) => ({ ...c, ...totals[j], j }))
    .filter((c) => c.value);
  const shares = rows.map((r) => breakdown(r.weights, totals, r.due));
  for (let n = 0; n < cats.length; n += 5) {
    const block = cats.slice(n, n + 5);
    table(
      "Divisão por categoria" +
        (cats.length > 5
          ? "   ·   " +
            (n + 1) +
            " a " +
            (n + block.length) +
            " de " +
            cats.length
          : ""),
      "Cada coluna mostra a parte do grupo na despesa. O traço indica que o grupo não participa." +
        (options.quotas ? " As cotas aparecem abaixo dos valores." : "") +
        " Os valores por grupo podem incluir ajustes de centavos.",
      [
        "Grupo",
        ...block.map((c) => c.name),
        cats.length > 5 ? "Subtotal" : "Total",
      ],
      [178, ...block.map(() => 100), 106],
      1,
      [
        ...rows.map((r, i) => ({
          cells: [
            r.name,
            ...block.map((c) =>
              r.weights[c.j]
                ? cash(shares[i][c.j]) +
                  (options.quotas
                    ? "\n" +
                      r.weights[c.j] +
                      (r.weights[c.j] === 1 ? " cota" : " cotas")
                    : "")
                : "—",
            ),
            cash(sum(block.map((c) => shares[i][c.j]))),
          ],
        })),
        {
          total: true,
          cells: [
            "Total",
            ...block.map(
              (c) =>
                cash(c.value) +
                (options.quotas
                  ? "\n" + c.count + (c.count === 1 ? " cota" : " cotas")
                  : ""),
            ),
            cash(sum(block.map((c) => c.value))),
          ],
        },
      ],
    );
  }
  const date = (s: string) => s.split("-").reverse().join("/");
  const expenses = sorted.filter((e) => e.cat !== settlement),
    payments = sorted.filter((e) => e.cat === settlement);
  if (options.expenses && expenses.length)
    table(
      "Despesas detalhadas",
      "Pagamentos diretos em ordem de data. As transferências entre grupos ficam fora deste total.",
      ["Data", "Descrição", "Categoria", "Quem pagou", "Valor"],
      [89, 213, 159, 190, 119],
      4,
      [
        ...expenses.map((e) => ({
          cells: [
            date(e.date),
            e.name,
            d.categories.find((c) => c.id === e.cat)!.name,
            rows[e.from].name,
            cash(e.value),
          ],
          colors: { 4: red },
        })),
        { total: true, cells: ["Total", "", "", "", cash(total)] },
      ],
    );
  if (options.history && payments.length)
    table(
      "Histórico de acertos",
      "Somente transferências registradas. Os acertos não aumentam o total de despesas.",
      ["Data", "Descrição", "Enviou", "Recebeu", "Valor"],
      [89, 195, 184, 184, 118],
      4,
      [
        ...payments.map((e) => ({
          cells: [
            date(e.date),
            e.name,
            rows[e.from].name,
            rows[e.to!].name,
            cash(e.value),
          ],
          colors: { 4: green },
        })),
        { total: true, cells: ["Total", "", "", "", cash(sum(sent))] },
      ],
    );
  pdf.getPages().forEach((p, i) => {
    page = p;
    band(H - 34, 1, pale);
    text("Viaja Junto   /   Emitido em " + when, pad, H - 25, 9, false, blue);
    text(
      "Página " + (i + 1) + " de " + pdf.getPageCount(),
      W - pad,
      H - 25,
      9,
      true,
      blue,
      true,
    );
  });
  const bytes = await pdf.save();
  return new File(
    [new Uint8Array(bytes)],
    "Viaja Junto - " + d.name.replace(/[^\p{L}\p{N} ._-]/gu, "_") + ".pdf",
    { type: "application/pdf" },
  );
}
