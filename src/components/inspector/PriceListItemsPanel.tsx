import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { WidgetListItem } from "../../types";
import { __ } from "../../i18n";

const EXAMPLE_ITEMS: WidgetListItem[] = [
  { name: "Cafe de especialidad", description: "Grano de origen, tueste medio", price: "$4.50", badge: "Popular" },
  { name: "Prensa francesa", description: "Para dos personas", price: "$6.00", badge: "" },
  { name: "Postre del dia", description: "Consulta disponibilidad", price: "$5.50", badge: "" },
];

/** P1-19 cierre: editor de la lista de precios. */
export function PriceListItemsPanel({
  items,
  onChange,
}: {
  items: WidgetListItem[];
  onChange: (items: WidgetListItem[]) => void;
}) {
  const safeItems = Array.isArray(items) ? items : [];
  const usingExamples = safeItems.length === 0;
  const displayItems = usingExamples ? EXAMPLE_ITEMS : safeItems;

  const update = (index: number, patch: Partial<WidgetListItem>) => {
    onChange(displayItems.map((item, current) => (current === index ? { ...item, ...patch } : item)));
  };

  const move = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= displayItems.length) return;
    const next = [...displayItems];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };

  const remove = (index: number) => onChange(displayItems.filter((_, current) => current !== index));

  const add = () =>
    onChange([
      ...displayItems,
      { name: "Nuevo elemento", description: "", price: "$0.00", badge: "" },
    ]);

  return (
    <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
          {__("Elementos de la lista")}
        </span>
        {usingExamples && (
          <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[9px] font-semibold text-indigo-700">
            {__("Ejemplos")}
          </span>
        )}
      </div>

      {usingExamples && (
        <p className="text-[10px] text-slate-600">
          {__("Se muestran 3 ejemplos por defecto. Edita cualquier campo para personalizarlos.")}
        </p>
      )}

      {displayItems.map((item, index) => (
        <div key={item.id || index} className="space-y-1.5 rounded-lg border border-slate-200 bg-white p-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
              {__("Elemento")} {index + 1}
            </span>
            <div className="flex items-center gap-0.5">
              <button type="button" onClick={() => move(index, -1)} disabled={index === 0} title={__("Subir")} aria-label={__("Subir elemento")} className="rounded p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30">
                <ArrowUp className="h-3 w-3" />
              </button>
              <button type="button" onClick={() => move(index, 1)} disabled={index === displayItems.length - 1} title={__("Bajar")} aria-label={__("Bajar elemento")} className="rounded p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30">
                <ArrowDown className="h-3 w-3" />
              </button>
              <button type="button" onClick={() => remove(index)} title={__("Quitar")} aria-label={__("Quitar elemento")} className="rounded p-1 text-red-400 hover:bg-red-50">
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          </div>

          <input
            value={item.name || ""}
            onChange={(event) => update(index, { name: event.target.value })}
            aria-label={__("Nombre del elemento")}
            placeholder={__("Nombre")}
            className="w-full rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />

          <textarea
            value={item.description || ""}
            onChange={(event) => update(index, { description: event.target.value })}
            aria-label={__("Descripcion del elemento")}
            placeholder={__("Descripcion breve")}
            rows={2}
            className="w-full resize-none rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] text-slate-600 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />

          <div className="grid grid-cols-2 gap-1.5">
            <input
              value={item.price || ""}
              onChange={(event) => update(index, { price: event.target.value })}
              aria-label={__("Precio")}
              placeholder={__("Precio")}
              className="min-w-0 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
            <input
              value={item.badge || ""}
              onChange={(event) => update(index, { badge: event.target.value })}
              aria-label={__("Etiqueta opcional")}
              placeholder={__("Etiqueta (opcional)")}
              className="min-w-0 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>
        </div>
      ))}

      <button
        type="button"
        onClick={add}
        disabled={displayItems.length >= 20}
        className="flex w-full items-center justify-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 py-1.5 text-[10px] font-semibold text-indigo-700 hover:bg-indigo-100 disabled:cursor-not-allowed disabled:opacity-40"
      >
        <Plus className="h-3 w-3" />
        {__("Añadir elemento")}
      </button>
    </div>
  );
}
