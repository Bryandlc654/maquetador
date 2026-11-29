import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { WidgetListItem } from "../../types";
import { __ } from "../../i18n";

const EXAMPLE_ITEMS: WidgetListItem[] = [
  { text: "Excelente servicio, transformo completamente nuestro sitio web.", author: "Maria Garcia", role: "CEO, Estudio Norte", rating: 5, imageUrl: "" },
  { text: "La velocidad de carga mejoro desde el primer dia.", author: "Carlos Ruiz", role: "Fundador, Cafe Central", rating: 5, imageUrl: "" },
  { text: "El editor es claro y el soporte respondio muy rapido.", author: "Ana Torres", role: "Marketing, Tienda Lunar", rating: 4, imageUrl: "" },
];

function clampRating(value: unknown): number {
  const rating = Number(value);
  return Number.isFinite(rating) ? Math.min(5, Math.max(1, Math.round(rating))) : 5;
}

/** P1-19: editor de los items del Testimonial Carousel. */
export function TestimonialItemsPanel({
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

  const add = () => onChange([
    ...displayItems,
    { text: "Nuevo testimonio", author: "Cliente", role: "", rating: 5, imageUrl: "" },
  ]);

  return (
    <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
          {__("Testimonios")}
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
              {__("Testimonio")} {index + 1}
            </span>
            <div className="flex items-center gap-0.5">
              <button type="button" onClick={() => move(index, -1)} disabled={index === 0} title={__("Subir")} aria-label={__("Subir testimonio")} className="rounded p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30">
                <ArrowUp className="h-3 w-3" />
              </button>
              <button type="button" onClick={() => move(index, 1)} disabled={index === displayItems.length - 1} title={__("Bajar")} aria-label={__("Bajar testimonio")} className="rounded p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30">
                <ArrowDown className="h-3 w-3" />
              </button>
              <button type="button" onClick={() => remove(index)} title={__("Quitar")} aria-label={__("Quitar testimonio")} className="rounded p-1 text-red-400 hover:bg-red-50">
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          </div>

          <textarea
            value={item.text || ""}
            onChange={(event) => update(index, { text: event.target.value })}
            aria-label={__("Cita del testimonio")}
            placeholder={__("Escribe la cita")}
            rows={2}
            className="w-full resize-none rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />

          <div className="grid grid-cols-2 gap-1.5">
            <input
              value={item.author || ""}
              onChange={(event) => update(index, { author: event.target.value })}
              aria-label={__("Autor")}
              placeholder={__("Autor")}
              className="min-w-0 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
            <input
              value={item.role || ""}
              onChange={(event) => update(index, { role: event.target.value })}
              aria-label={__("Rol o empresa")}
              placeholder={__("Rol o empresa")}
              className="min-w-0 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>

          <div className="grid grid-cols-[90px_1fr] gap-1.5">
            <label className="flex items-center gap-1 text-[9px] font-semibold uppercase tracking-wider text-slate-500">
              {__("Estrellas")}
              <select
                value={String(clampRating(item.rating))}
                onChange={(event) => update(index, { rating: clampRating(event.target.value) })}
                aria-label={__("Estrellas")}
                className="rounded border border-slate-200 bg-slate-50 px-1 py-0.5 text-[10px] text-slate-700"
              >
                {[5, 4, 3, 2, 1].map((rating) => (
                  <option key={rating} value={rating}>{rating}</option>
                ))}
              </select>
            </label>
            <input
              type="url"
              value={item.imageUrl || ""}
              onChange={(event) => update(index, { imageUrl: event.target.value })}
              aria-label={__("Imagen del testimonio (URL)")}
              placeholder={__("Imagen (URL opcional)")}
              className="min-w-0 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] font-mono text-slate-600 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>
        </div>
      ))}

      <button
        type="button"
        onClick={add}
        disabled={displayItems.length >= 12}
        className="flex w-full items-center justify-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 py-1.5 text-[10px] font-semibold text-indigo-700 hover:bg-indigo-100 disabled:cursor-not-allowed disabled:opacity-40"
      >
        <Plus className="h-3 w-3" />
        {__("Añadir testimonio")}
      </button>
    </div>
  );
}
