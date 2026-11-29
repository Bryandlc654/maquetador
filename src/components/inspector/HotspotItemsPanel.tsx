import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { WidgetListItem } from "../../types";
import { __ } from "../../i18n";

const EXAMPLE_ITEMS: WidgetListItem[] = [
  { x: 25, y: 30, label: "Wi-Fi", text: "Red de alta velocidad incluida." },
  { x: 60, y: 45, label: "Cafeteria", text: "Bebidas y snacks durante todo el dia." },
  { x: 75, y: 70, label: "Terraza", text: "Zona exterior para reuniones informales." },
];

function clampPercent(value: unknown, fallback = 50): number {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(100, Math.max(0, Math.round(number * 10) / 10));
}

/** P1-19 cierre: editor de los puntos del Hotspot. */
export function HotspotItemsPanel({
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
      { x: 50, y: 50, label: "Nuevo punto", text: "" },
    ]);

  return (
    <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
          {__("Puntos interactivos")}
        </span>
        {usingExamples && (
          <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[9px] font-semibold text-indigo-700">
            {__("Ejemplos")}
          </span>
        )}
      </div>

      {usingExamples && (
        <p className="text-[10px] text-slate-600">
          {__("Se muestran 3 puntos por defecto. Edita cualquier campo para personalizarlos.")}
        </p>
      )}

      {displayItems.map((item, index) => (
        <div key={item.id || index} className="space-y-1.5 rounded-lg border border-slate-200 bg-white p-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
              {__("Punto")} {index + 1}
            </span>
            <div className="flex items-center gap-0.5">
              <button type="button" onClick={() => move(index, -1)} disabled={index === 0} title={__("Subir")} aria-label={__("Subir punto")} className="rounded p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30">
                <ArrowUp className="h-3 w-3" />
              </button>
              <button type="button" onClick={() => move(index, 1)} disabled={index === displayItems.length - 1} title={__("Bajar")} aria-label={__("Bajar punto")} className="rounded p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30">
                <ArrowDown className="h-3 w-3" />
              </button>
              <button type="button" onClick={() => remove(index)} title={__("Quitar")} aria-label={__("Quitar punto")} className="rounded p-1 text-red-400 hover:bg-red-50">
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          </div>

          <input
            value={item.label || ""}
            onChange={(event) => update(index, { label: event.target.value })}
            aria-label={__("Etiqueta del punto")}
            placeholder={__("Etiqueta")}
            className="w-full rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />

          <textarea
            value={item.text || ""}
            onChange={(event) => update(index, { text: event.target.value })}
            aria-label={__("Texto del punto")}
            placeholder={__("Texto que se muestra al abrir el punto")}
            rows={2}
            className="w-full resize-none rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] text-slate-600 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />

          <div className="grid grid-cols-2 gap-1.5">
            <label className="flex items-center gap-1 text-[9px] font-semibold uppercase tracking-wider text-slate-500">
              X
              <input
                type="number"
                min={0}
                max={100}
                step={0.1}
                value={item.x ?? 50}
                onChange={(event) => update(index, { x: clampPercent(event.target.value) })}
                aria-label={__("Posicion X (0-100)")}
                className="min-w-0 flex-1 rounded border border-slate-200 bg-slate-50 px-1 py-0.5 text-[10px] text-slate-700"
              />
            </label>
            <label className="flex items-center gap-1 text-[9px] font-semibold uppercase tracking-wider text-slate-500">
              Y
              <input
                type="number"
                min={0}
                max={100}
                step={0.1}
                value={item.y ?? 50}
                onChange={(event) => update(index, { y: clampPercent(event.target.value) })}
                aria-label={__("Posicion Y (0-100)")}
                className="min-w-0 flex-1 rounded border border-slate-200 bg-slate-50 px-1 py-0.5 text-[10px] text-slate-700"
              />
            </label>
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
        {__("Añadir punto")}
      </button>
    </div>
  );
}
