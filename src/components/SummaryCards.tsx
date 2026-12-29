import { Card } from "./ui/card";
import { settlement, type Trip, type calculate } from "@/lib/calc";
type Props = Pick<
  ReturnType<typeof calculate>,
  "total" | "rows" | "transfers"
> & { d: Trip; money: (n: number) => string };
export function SummaryCards({ total, rows, transfers, d, money }: Props) {
  const count = d.entries.filter((e) => e.cat !== settlement).length;
  return (
    <div className="cards">
      {[
        [
          "Total de despesas",
          money(total),
          count === 1 ? "1 lançamento" : count + " lançamentos",
        ],
        ["Participantes", rows.length, "Pessoas ou grupos"],
        [
          "A acertar",
          money(transfers.reduce((s, t) => s + t.value, 0)),
          transfers.length === 1
            ? "1 transferência sugerida"
            : transfers.length + " transferências sugeridas",
        ],
      ].map(([title, value, detail]) => (
        <Card key={title}>
          <small>{title}</small>
          <b>{value}</b>
          <small>{detail}</small>
        </Card>
      ))}
    </div>
  );
}
