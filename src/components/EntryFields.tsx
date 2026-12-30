import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { entryCategories, settlement, type Trip } from "@/lib/calc";
export function EntryFields({
  d,
  index,
  transfer,
  cat,
  setCat,
  remove,
}: {
  d: Trip;
  index: number;
  transfer?: { from: number; to: number; value: number };
  cat: number;
  setCat: (cat: number) => void;
  remove: () => void;
}) {
  const entry = d.entries[index];
  const people = d.groups.map((g, i) => (
    <option key={i} value={i}>
      {g.name}
    </option>
  ));
  return (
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
              ? ((entry ?? transfer).value / 100).toFixed(2).replace(".", ",")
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
            if ((e.nativeEvent as InputEvent).inputType?.startsWith("delete"))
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
        <select
          disabled={d.phase === "settling"}
          value={cat}
          onChange={(e) => setCat(+e.target.value)}
        >
          {entryCategories(d, index).map((c) => (
            <option value={c.id} key={c.id}>
              {c.icon} {c.name}
              {c.disabled ? " (inativa)" : ""}
            </option>
          ))}
          <option value={settlement}>Acerto</option>
        </select>
      </label>
      <label>
        Quem pagou
        <select name="from" defaultValue={entry?.from ?? transfer?.from}>
          {people}
        </select>
      </label>
      {cat === settlement && (
        <label>
          Quem recebeu
          <select name="to" defaultValue={entry?.to ?? transfer?.to ?? 1}>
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
  );
}
