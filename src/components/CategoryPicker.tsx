import { useState } from "react";
import type { Category } from "@/lib/calc";
export function CategoryPicker({
  categories,
  used = [],
}: {
  categories: Category[];
  used?: number[];
}) {
  const [ids, set] = useState(() =>
    categories.filter((c) => !c.disabled).map((c) => c.id),
  );
  return (
    <div
      role="group"
      aria-label="Categorias desta viagem"
      className="categoryPicker"
    >
      <b>Categorias desta viagem</b>
      <p>
        Marque as opções que vão aparecer nos lançamentos e nas cotas. Você pode
        mudar depois.
      </p>
      <div className="row">
        <small>
          {ids.length} de {categories.length} selecionadas
        </small>
        <button
          type="button"
          onClick={() =>
            set(
              ids.length === categories.length
                ? []
                : categories.map((c) => c.id),
            )
          }
        >
          {ids.length === categories.length
            ? "Desmarcar todas"
            : "Marcar todas"}
        </button>
      </div>
      {categories.map((c) => (
        <label key={c.id}>
          <span>
            {c.icon} {c.name}
            {used.includes(c.id) && <small>Tem lançamentos</small>}
          </span>
          <input
            type="checkbox"
            name="activeCategory"
            value={c.id}
            checked={ids.includes(c.id)}
            onChange={(e) =>
              set(
                e.target.checked
                  ? [...ids, c.id]
                  : ids.filter((id) => id !== c.id),
              )
            }
          />
        </label>
      ))}
      {!ids.length && <p role="alert">Escolha pelo menos uma categoria.</p>}
      {used.length > 0 && (
        <small>
          Desativar preserva despesas, saldos e cotas anteriores. Reative para
          ajustar as cotas.
        </small>
      )}
    </div>
  );
}
