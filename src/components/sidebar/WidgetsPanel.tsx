import { useMemo, useState } from "react";
import { ElementType, PageElement } from "../../types";
import { useComponentsStore } from "../../store/componentsStore";
import { useGlobalsStore } from "../../store/globalsStore";
import { ComponentRegistry } from "../../core/registry/ComponentRegistry";
import { isWidgetVisibleForPalette, useWidgetVisibilityStore } from "../../store/widgetVisibilityStore";
import { ChevronDown, ChevronRight, Clock, Layers, LayoutTemplate, Pencil, Plus, Search, X } from "lucide-react";
import { IconMap } from "./shared";
import { canUseCodeWidgets } from "../../utils/capabilities";
import { __ } from "../../i18n";

export function WidgetsPanel({
  onAddElement,
  selectedElement,
  onOpenInspector,
  showTemplates,
  setShowTemplates,
  onImportTemplate,
  onInsertComponent,
  onInsertGlobal,
  onOpenElementManager,
}: {
  onAddElement: (type: ElementType | string) => void;
  selectedElement?: PageElement | null;
  onOpenInspector?: () => void;
  showTemplates: boolean;
  setShowTemplates: (v: boolean) => void;
  onImportTemplate: (name: string) => void;
  onInsertComponent?: (componentId: string) => void;
  onInsertGlobal?: (globalId: string) => void;
  onOpenElementManager?: () => void;
}) {
  const components = useComponentsStore((state) => state.components);
  const globals = useGlobalsStore((state) => state.globals);
  const disabledWidgets = useWidgetVisibilityStore((state) => state.disabled);
  const hiddenRoles = useWidgetVisibilityStore((state) => state.hiddenRoles);
  const currentRoles = useWidgetVisibilityStore((state) => state.currentRoles);
  const [query, setQuery] = useState("");
  const [recentTypes, setRecentTypes] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const parsed = JSON.parse(window.localStorage.getItem("velocita-recent-widgets") || "[]");
      return Array.isArray(parsed) ? parsed.filter((item) => typeof item === "string").slice(0, 8) : [];
    } catch {
      return [];
    }
  });

  // Use ComponentRegistry to build widget groups dynamically
  const widgetGroupsMap = ComponentRegistry.getWidgetsByGroup();
  const widgetGroups = Array.from(widgetGroupsMap.entries()).map(([title, items]) => ({
    title,
    items
  }));
  
  // Custom sorting to maintain a familiar order
  const order = ["Estructura", "Texto", "Medios", "Tema", "Dinamicos", "Formularios", "Navegacion", "Utilidades", "WooCommerce", "Popups"];
  widgetGroups.sort((a, b) => {
    let indexA = order.indexOf(a.title);
    let indexB = order.indexOf(b.title);
    if (indexA === -1) indexA = 999;
    if (indexB === -1) indexB = 999;
    return indexA - indexB;
  });

  const isVisible = (type: string | ElementType) =>
    isWidgetVisibleForPalette(String(type), disabledWidgets, hiddenRoles, currentRoles);
  const canInsert = (widget: { requires?: "code" | "woocommerce" }) =>
    widget.requires !== "code" || canUseCodeWidgets();
  const visibleGroups = widgetGroups
    .map((group) => ({ ...group, items: group.items.filter((widget) => isVisible(widget.type) && canInsert(widget)) }))
    .filter((group) => group.items.length > 0);
  const allWidgets = visibleGroups.flatMap((group) => group.items);
  const search = query.trim().toLowerCase();
  const searchResults = useMemo(() => {
    if (!search) return [];
    return allWidgets.filter((widget) =>
      [widget.label, widget.name, widget.desc, widget.group, String(widget.type)]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(search),
    );
  }, [search, allWidgets]);
  const recentWidgets = recentTypes
    .map((type) => allWidgets.find((widget) => String(widget.type) === type))
    .filter(Boolean) as typeof allWidgets;

  const insertWidget = (type: string) => {
    setRecentTypes((previous) => {
      const next = [type, ...previous.filter((item) => item !== type)].slice(0, 8);
      try {
        window.localStorage.setItem("velocita-recent-widgets", JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
    onAddElement(type);
  };

  const renderWidgetGroup = (title: string, items: typeof allWidgets, recent = false) => {
    if (items.length === 0) return null;
    return (
      <div key={title} className="mb-4">
        <h3 className="vbe-section-title vbe-group-head">
          {recent && <Clock aria-hidden="true" className="h-3 w-3" />}
          {title}
        </h3>
        <div className="grid grid-cols-2 gap-1.5">
          {items.map((w) => {
            const IconComp = typeof w.icon === "string" ? IconMap[w.icon] || Layers : (w.icon as any) || Layers;
            return (
              <button
                key={w.type}
                draggable
                title={w.desc || w.label}
                onDragStart={(e) => {
                  e.dataTransfer.setData("text/plain", w.type);
                  e.dataTransfer.effectAllowed = "all";
                  const d = document.createElement("div");
                  d.textContent = w.label;
                  d.style.cssText = "padding:4px 12px;background:#1e293b;color:#fff;font-size:11px;border-radius:4px;font-family:sans-serif;position:fixed;top:-100px";
                  document.body.appendChild(d);
                  e.dataTransfer.setDragImage(d, 24, 10);
                  setTimeout(() => d.remove(), 0);
                }}
                onClick={() => insertWidget(String(w.type))}
                className="vbe-tile"
              >
                <IconComp aria-hidden="true" className="w-5 h-5" />
                <span>{w.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const templates = [
    { id: "saas", label: "SaaS Landing", icon: "🚀" },
    { id: "agency", label: "Agencia Creativa", icon: "🎨" },
    { id: "minimalist", label: "Minimalista", icon: "✨" },
  ];

  return (
    <div className="vbe-sidebar-scroll">
      <div className="vbe-sidebar-search space-y-2">
        <div className="relative">
          <Search aria-hidden="true" className="pointer-events-none absolute start-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[color:var(--vbe-muted)]" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") setQuery("");
            }}
            placeholder={__("Buscar bloque o widget...")}
            aria-label={__("Buscar bloque o widget")}
            className="vbe-field vbe-field-search"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="vbe-iconbtn absolute end-1 top-1/2 h-6 w-6 -translate-y-1/2"
              aria-label={__("Limpiar búsqueda")}
              title={__("Limpiar búsqueda")}
            >
              <X aria-hidden="true" className="h-3 w-3" />
            </button>
          )}
        </div>

        {selectedElement && (
          <div className="vbe-selected-banner">
            <span className="vbe-selected-label">
              <Pencil aria-hidden="true" className="h-3 w-3 shrink-0" />
              <span className="truncate">Seleccionado: {selectedElement.type}</span>
            </span>
            <button
              type="button"
              onClick={onOpenInspector}
              className="vbe-btn vbe-btn-xs vbe-btn-primary shrink-0"
            >
              {__("Editar")}
            </button>
          </div>
        )}
      </div>

      {!search && (components.length > 0 || globals.length > 0) && (
        <div className="border-b border-slate-100 p-3">
          {components.length > 0 && (
            <div className="mb-3">
              <h3 className="vbe-section-title vbe-group-head">
                {__("Componentes")}
              </h3>
              <div className="space-y-1">
                {components.map((component) => (
                  <button
                    key={component.id}
                    type="button"
                    onClick={() => onInsertComponent?.(component.id)}
                    className="vbe-row-item"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-[11px] font-semibold text-slate-700">
                        {component.title}
                      </span>
                      <span className="block text-[9.5px] text-slate-500">
                        {component.elements.length} bloque(s)
                      </span>
                    </span>
                    <Plus aria-hidden="true" className="h-3 w-3 shrink-0 text-indigo-500" />
                  </button>
                ))}
              </div>
            </div>
          )}
          {globals.length > 0 && (
            <div>
              <h3 className="vbe-section-title vbe-group-head">
                {__("Widgets globales")}
              </h3>
              <div className="space-y-1">
                {globals.map((global) => (
                  <button
                    key={global.globalId}
                    type="button"
                    onClick={() => onInsertGlobal?.(global.globalId)}
                    className="vbe-row-item"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-[11px] font-semibold text-slate-700">
                        {global.title}
                      </span>
                      <span className="vbe-badge vbe-badge-success mt-1">
                        sincronizado
                      </span>
                    </span>
                    <Layers aria-hidden="true" className="h-3 w-3 shrink-0 text-emerald-500" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="p-3">
        {search ? (
          searchResults.length > 0 ? (
            renderWidgetGroup(`Resultados (${searchResults.length})`, searchResults)
          ) : (
            <div className="vbe-empty">
              <Search aria-hidden="true" className="vbe-empty-icon h-5 w-5" />
              <p className="vbe-empty-title">{__("Sin resultados")}</p>
              <p className="vbe-empty-text">{__("Prueba con otro nombre o limpia la búsqueda.")}</p>
              <button
                type="button"
                onClick={() => setQuery("")}
                className="vbe-link mt-1 text-[10px]"
              >
                {__("Limpiar búsqueda")}
              </button>
            </div>
          )
        ) : (
          <>
            {renderWidgetGroup("Recientes", recentWidgets, true)}
            {visibleGroups.map((group) => renderWidgetGroup(group.title, group.items))}
            {visibleGroups.length === 0 && (
              <div className="vbe-empty">
                <Layers aria-hidden="true" className="vbe-empty-icon h-5 w-5" />
                <p className="vbe-empty-title">{__("No hay widgets disponibles")}</p>
                <p className="vbe-empty-text">{__("Este catálogo está oculto para tu rol o desactivado en el sitio.")}</p>
                {onOpenElementManager && (
                  <button
                    type="button"
                    onClick={onOpenElementManager}
                    className="vbe-link mt-1 text-[10px]"
                  >
                    {__("Abrir Gestor de elementos")}
                  </button>
                )}
              </div>
            )}
          </>
        )}

        <div className="border-t border-slate-100 pt-3 mt-3">
          <button
            type="button"
            onClick={() => setShowTemplates(!showTemplates)}
            aria-expanded={showTemplates}
            aria-controls={showTemplates ? "velocita-widget-templates" : undefined}
            className="vbe-disclosure"
          >
            <span className="flex items-center gap-2">
              <LayoutTemplate aria-hidden="true" className="w-4 h-4 text-indigo-500" />
              <span>{__("Plantillas")}</span>
            </span>
            {showTemplates ? (
              <ChevronDown aria-hidden="true" className="w-3.5 h-3.5" />
            ) : (
              <ChevronRight aria-hidden="true" className="w-3.5 h-3.5" />
            )}
          </button>
          {showTemplates && (
            <div id="velocita-widget-templates" className="mt-2 space-y-1.5">
              {templates.map((t) => (
                <button
                  key={t.id}
                  onClick={() => onImportTemplate(t.id)}
                  className="vbe-row-item"
                >
                  <span className="flex items-center gap-2">
                    <span aria-hidden="true" className="text-sm">{t.icon}</span>
                    <span className="text-[11px] font-medium text-slate-700">
                      {t.label}
                    </span>
                  </span>
                  <Plus aria-hidden="true" className="h-3 w-3 shrink-0 text-indigo-500" />
                </button>
              ))}
            </div>
          )}
        </div>
        <p className="vbe-mobile-hint vbe-help">
          {__("En móvil el lienzo y la barra lateral se desplazan por separado. Los atajos (Alt+↑/↓, Alt+Mayús+←/→) requieren teclado físico.")}
        </p>
      </div>
    </div>
  );
}
