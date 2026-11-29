import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { WidgetListItem } from "../../types";
import { ICON_LIST_CHOICES, DEFAULT_ICON_LIST_ICON } from "../../utils/iconList";
import { __ } from "../../i18n";

interface ListItemsPanelProps {
  title?: string;
  items: WidgetListItem[];
  onChange: (items: WidgetListItem[]) => void;
  defaultItem: WidgetListItem;
  showIcon?: boolean;
  showLevel?: boolean;
  maxItems?: number;
  addLabel?: string;
}

/**
 * Etapa 2D: editor ligero de arrays (Icon List / Table of Contents).
 * Añadir, editar, reordenar y quitar sin salir del inspector.
 */
export function ListItemsPanel({
  title,
  items,
  onChange,
  defaultItem,
  showIcon = false,
  showLevel = false,
  maxItems = 20,
  addLabel,
}: ListItemsPanelProps) {
  const safeItems = Array.isArray(items) ? items : [];

  const update = (index: number, patch: Partial<WidgetListItem>) => {
    onChange(safeItems.map((item, current) => (current === index ? { ...item, ...patch } : item)));
  };

  const move = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= safeItems.length) return;
    const next = [...safeItems];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };

  const remove = (index: number) => {
    onChange(safeItems.filter((_, current) => current !== index));
  };

  return (
    <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
      <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
        {title || __("Items")}
      </span>

      {safeItems.length === 0 && (
        <p className="text-[10px] text-slate-600">{__("Sin items. Añade el primero.")}</p>
      )}

      {safeItems.map((item, index) => (
        <div key={item.id || index} className="space-y-1.5 rounded-lg border border-slate-200 bg-white p-2">
          <div className="flex items-center gap-1">
            {showIcon && (
              <select
                aria-label={__("Icono")}
                value={item.icon || DEFAULT_ICON_LIST_ICON}
                onChange={(event) => update(index, { icon: event.target.value })}
                className="w-24 shrink-0 rounded border border-slate-200 bg-slate-50 px-1.5 py-1 text-[10px] text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              >
                {ICON_LIST_CHOICES.map((choice) => (
                  <option key={choice.value} value={choice.value}>{choice.label}</option>
                ))}
              </select>
            )}
            <input
              value={item.text || ""}
              onChange={(event) => update(index, { text: event.target.value })}
              aria-label={__("Texto del item")}
              placeholder={showIcon ? __("Texto del item") : __("Etiqueta del ancla")}
              className="min-w-0 flex-1 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
            <button type="button" onClick={() => move(index, -1)} disabled={index === 0} title={__("Subir")} className="rounded p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30">
              <ArrowUp className="h-3 w-3" />
            </button>
            <button type="button" onClick={() => move(index, 1)} disabled={index === safeItems.length - 1} title={__("Bajar")} className="rounded p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30">
              <ArrowDown className="h-3 w-3" />
            </button>
            <button type="button" onClick={() => remove(index)} title={__("Quitar")} className="rounded p-1 text-red-400 hover:bg-red-50">
              <Trash2 className="h-3 w-3" />
            </button>
          </div>

          {showLevel && (
            <div className="flex items-center gap-2">
              <label className="text-[9px] font-bold uppercase tracking-wider text-slate-600">{__("Nivel")}</label>
              <select
                value={String(item.level || 1)}
                onChange={(event) => update(index, { level: event.target.value === "2" ? 2 : 1 })}
                aria-label={__("Nivel")}
                className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] text-slate-700"
              >
                <option value="1">{__("Principal")}</option>
                <option value="2">{__("Subnivel")}</option>
              </select>
            </div>
          )}

          {!showIcon && (
            <input
              value={item.linkUrl || ""}
              onChange={(event) => update(index, { linkUrl: event.target.value })}
              aria-label={__("Ancla o URL")}
              placeholder="#seccion"
              className="w-full rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] font-mono text-slate-600 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          )}
        </div>
      ))}

      <button
        type="button"
        onClick={() => onChange([...safeItems, { ...defaultItem }])}
        disabled={safeItems.length >= maxItems}
        className="flex w-full items-center justify-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 py-1.5 text-[10px] font-semibold text-indigo-700 hover:bg-indigo-100 disabled:cursor-not-allowed disabled:opacity-40"
      >
        <Plus className="h-3 w-3" />
        {addLabel || __("Añadir item")}
      </button>
    </div>
  );
}
