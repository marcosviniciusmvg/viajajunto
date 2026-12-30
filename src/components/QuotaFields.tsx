import { criteria } from "./../lib/calc";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { icons, type Trip } from "@/lib/calc";
export const types = ["Individual", "Casal", "Família"];
export function QuotaFields({
  d,
  index,
  modal,
  remove,
}: {
  d: Trip;
  index: number;
  modal: "Participante" | "Categoria";
  remove: () => void;
}) {
  const group = d.groups[index],
    category = d.categories[index],
    rows = d.groups;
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
  return (
    <>
      {" "}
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
                  d.categories.forEach((c, i) => {
                    if (c.disabled) return;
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
              c.disabled
                ? null
                : weight(c.icon + " " + c.name, i, group?.weights[i] ?? 1),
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
          <label>
            Critério da divisão (opcional)
            <select name="criterion" defaultValue={category?.criterion ?? ""}>
              <option value="">Sem descrição</option>
              {criteria.map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
            <small>
              O critério só explica a divisão. Ajuste as cotas abaixo para
              definir os valores.
            </small>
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
                defaultValue={category?.color ?? "#ff9a44"}
              />
            </label>
          </div>
          <h3>Cotas por participante</h3>
          {guide}
          <div className="quotaList">
            {rows.map((g, i) =>
              weight(g.name, i, g.weights[index] ?? types.indexOf(g.type) + 1),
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
    </>
  );
}
