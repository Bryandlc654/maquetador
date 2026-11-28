import React, { useMemo, useState } from "react";
import { PageElement } from "../../types";
import { Database, Layers, LayoutGrid, Repeat, Filter, Inbox, ExternalLink, Save } from "lucide-react";
import { useLoopItemsStore } from "../../store/loopItemsStore";

interface QueryBuilderPanelProps {
  element: PageElement;
  updateContent: (partial: Partial<PageElement["content"]>) => void;
  updateStyle?: (partial: Partial<PageElement["style"]>) => void;
}

const inputClass =
  "w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500";
const labelClass = "text-[10px] text-slate-500 font-bold uppercase tracking-wider block";

function wpConfig(): any {
  return typeof window !== "undefined" ? (window as any).velocita_wp_config : undefined;
}

function configList(value: unknown): Array<{ slug: string; name: string }> {
  if (!Array.isArray(value)) return [];
  return value
    .map((entry: any) => ({ slug: String(entry?.name ?? entry?.slug ?? ""), name: String(entry?.label ?? entry?.name ?? "") }))
    .filter((entry) => entry.slug);
}

function adminEditorUrl(postId: string): string {
  const config = wpConfig();
  const base = config?.admin_url || "/wp-admin/";
  return `${base.replace(/\/$/, "")}/admin.php?page=velocita-builder&velocita_post_id=${encodeURIComponent(postId)}&velocita_fullscreen=1`;
}

export const QueryBuilderPanel: React.FC<QueryBuilderPanelProps> = ({ element, updateContent }) => {
  const c = element.content;
  const config = wpConfig();
  const loopItems = useLoopItemsStore((state) => state.items);
  const saveLoopItem = useLoopItemsStore((state) => state.saveLoopItem);
  const [savingItem, setSavingItem] = useState(false);
  const [itemMessage, setItemMessage] = useState("");

  const postTypes = useMemo(() => {
    const list = configList(config?.theme_archives?.post_types);
    return list.length
      ? list
      : [
          { slug: "post", name: "Entradas (Posts)" },
          { slug: "page", name: "Páginas (Pages)" },
          { slug: "product", name: "Productos (WooCommerce)" },
        ];
  }, [config]);

  const taxonomies = useMemo(() => {
    const list = configList(config?.theme_archives?.taxonomies);
    return list.length
      ? list
      : [
          { slug: "category", name: "Categoría (category)" },
          { slug: "post_tag", name: "Etiqueta (post_tag)" },
          { slug: "product_cat", name: "Cat. Producto (product_cat)" },
        ];
  }, [config]);

  const selectedFilterTaxonomies = (c.filtersTaxonomies || "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);

  const toggleFilterTaxonomy = (slug: string) => {
    const next = selectedFilterTaxonomies.includes(slug)
      ? selectedFilterTaxonomies.filter((entry) => entry !== slug)
      : [...selectedFilterTaxonomies, slug];
    updateContent({ filtersTaxonomies: next.join(",") });
  };

  const children = element.children || [];

  const handleSaveLoopItem = async (mode: "new" | "update") => {
    if (!children.length) {
      setItemMessage("Añade widgets dentro del Loop Grid antes de guardarlo como Loop Item.");
      return;
    }
    const currentId = mode === "update" ? c.loopTemplateId : "";
    const suggested = mode === "update"
      ? loopItems.find((item) => item.id === currentId)?.name || "Loop Item"
      : `Loop Item ${new Date().toLocaleDateString("es-ES")}`;
    if (mode === "new" && typeof window !== "undefined") {
      const answer = window.prompt("Nombre del Loop Item", suggested);
      if (answer === null) return;
      setSavingItem(true);
      setItemMessage("");
      const saved = await saveLoopItem({ name: answer || suggested, elements: children });
      setSavingItem(false);
      if (saved) {
        updateContent({ loopTemplateId: saved.id });
        setItemMessage(`Loop Item "${saved.name}" creado y asignado.`);
      } else {
        setItemMessage("No se pudo guardar el Loop Item. Revisa permisos o la conexión.");
      }
      return;
    }
    if (mode === "update" && typeof window !== "undefined") {
      const confirmed = window.confirm(`¿Reemplazar el Loop Item "${suggested}" con el diseño interno actual?`);
      if (!confirmed) return;
    }
    setSavingItem(true);
    setItemMessage("");
    const saved = await saveLoopItem({ id: currentId, name: suggested, elements: children });
    setSavingItem(false);
    setItemMessage(saved ? "Loop Item actualizado con el diseño actual." : "No se pudo actualizar el Loop Item.");
  };

  const isLoopGrid = element.type === "loop_grid";

  return (
    <div className="space-y-4">
      {/* P1-02: fuente de la consulta */}
      <div className="space-y-3 bg-slate-50 border border-slate-200 rounded-xl p-3">
        <div className="flex items-center space-x-2 text-indigo-600 pb-1 border-b border-slate-200">
          <Database className="w-3.5 h-3.5" />
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
            WP_Query Builder
          </span>
        </div>

        <div className="space-y-1">
          <label className={labelClass}>Fuente de la consulta</label>
          <select
            value={c.queryContext || "custom"}
            onChange={(e) => updateContent({ queryContext: e.target.value as "custom" | "current" })}
            className={inputClass}
          >
            <option value="custom">Consulta personalizada</option>
            <option value="current">Archivo / búsqueda actual</option>
          </select>
          <p className="text-[9px] text-slate-400">
            «Archivo / búsqueda actual» reutiliza la categoría, etiqueta, autor o término de búsqueda de la página.
          </p>
        </div>

        <div className="space-y-1">
          <label className={labelClass}>Tipo de Contenido (Post Type)</label>
          <select
            value={c.queryPostType || "post"}
            onChange={(e) => updateContent({ queryPostType: e.target.value })}
            className={inputClass}
          >
            {postTypes.map((pt) => (
              <option key={pt.slug} value={pt.slug}>
                {pt.name}
              </option>
            ))}
            <option value="any">Cualquier tipo (Any)</option>
          </select>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <label className={labelClass}>Taxonomía base</label>
            <select
              value={c.queryTaxonomy || ""}
              onChange={(e) => updateContent({ queryTaxonomy: e.target.value })}
              className={inputClass}
            >
              <option value="">Ninguna</option>
              {taxonomies.map((tx) => (
                <option key={tx.slug} value={tx.slug}>
                  {tx.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className={labelClass}>Término / Slug</label>
            <input
              type="text"
              value={c.queryTerm || c.queryCategory || ""}
              onChange={(e) => updateContent({ queryTerm: e.target.value, queryCategory: e.target.value })}
              placeholder="ej: noticias"
              className={inputClass}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <label className={labelClass}>Items por página</label>
            <input
              type="number"
              min={1}
              max={50}
              value={c.queryLimit || 3}
              onChange={(e) => updateContent({ queryLimit: parseInt(e.target.value) || 3 })}
              className={inputClass}
            />
          </div>
          <div className="space-y-1">
            <label className={labelClass}>Offset</label>
            <input
              type="number"
              min={0}
              max={100}
              value={c.queryOffset || 0}
              onChange={(e) => updateContent({ queryOffset: parseInt(e.target.value) || 0 })}
              className={inputClass}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <label className={labelClass}>Ordenar por</label>
            <select
              value={c.queryOrderBy || "date"}
              onChange={(e) => updateContent({ queryOrderBy: e.target.value as any })}
              className={inputClass}
            >
              <option value="date">Fecha</option>
              <option value="title">Título</option>
              <option value="modified">Modificado</option>
              <option value="rand">Aleatorio</option>
              <option value="menu_order">Orden de Menú</option>
              <option value="comment_count">Comentarios</option>
              <option value="meta_value">Campo personalizado (texto)</option>
              <option value="meta_value_num">Campo personalizado (número)</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className={labelClass}>Dirección</label>
            <select
              value={c.queryOrder || "DESC"}
              onChange={(e) => updateContent({ queryOrder: e.target.value as any })}
              className={inputClass}
            >
              <option value="DESC">Descendente</option>
              <option value="ASC">Ascendente</option>
            </select>
          </div>
        </div>
      </div>

      {/* P1-02: ACF / campos personalizados */}
      <div className="space-y-3 bg-slate-50 border border-slate-200 rounded-xl p-3">
        <div className="flex items-center space-x-2 text-sky-600 pb-1 border-b border-slate-200">
          <Filter className="w-3.5 h-3.5" />
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
            ACF / Campo personalizado
          </span>
        </div>
        <div className="space-y-1">
          <label className={labelClass}>Meta key / Campo ACF</label>
          <input
            type="text"
            value={c.queryMetaKey || c.queryAcfField || ""}
            onChange={(e) => updateContent({ queryMetaKey: e.target.value, queryAcfField: e.target.value })}
            placeholder="ej: destacado o precio"
            className={`${inputClass} font-mono`}
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <label className={labelClass}>Comparación</label>
            <select
              value={c.queryMetaCompare || "="}
              onChange={(e) => updateContent({ queryMetaCompare: e.target.value as any })}
              className={inputClass}
            >
              <option value="=">Igual a</option>
              <option value="!=">Distinto de</option>
              <option value=">">Mayor que</option>
              <option value=">=">Mayor o igual</option>
              <option value="<">Menor que</option>
              <option value="<=">Menor o igual</option>
              <option value="LIKE">Contiene (LIKE)</option>
              <option value="NOT LIKE">No contiene</option>
              <option value="IN">En lista (coma)</option>
              <option value="NOT IN">No en lista</option>
              <option value="EXISTS">Existe</option>
              <option value="NOT EXISTS">No existe</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className={labelClass}>Tipo de valor</label>
            <select
              value={c.queryMetaType || "CHAR"}
              onChange={(e) => updateContent({ queryMetaType: e.target.value as any })}
              className={inputClass}
            >
              <option value="CHAR">Texto</option>
              <option value="NUMERIC">Número</option>
              <option value="DATE">Fecha</option>
              <option value="DATETIME">Fecha y hora</option>
              <option value="TIME">Hora</option>
              <option value="BINARY">Binario</option>
            </select>
          </div>
        </div>
        <div className="space-y-1">
          <label className={labelClass}>Valor</label>
          <input
            type="text"
            value={c.queryMetaValue || ""}
            onChange={(e) => updateContent({ queryMetaValue: e.target.value })}
            placeholder="ej: 1"
            className={`${inputClass} font-mono`}
          />
        </div>
        <p className="text-[9px] text-slate-400">
          Usa la meta key real del campo (ACF guarda los valores con el nombre del campo). Para ACF de relación usa el ID.
        </p>
      </div>

      {isLoopGrid && (
        <>
          {/* P1-02: Loop Item templates */}
          <div className="space-y-3 bg-slate-50 border border-slate-200 rounded-xl p-3">
            <div className="flex items-center space-x-2 text-violet-600 pb-1 border-b border-slate-200">
              <Repeat className="w-3.5 h-3.5" />
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
                Loop Item (plantilla)
              </span>
            </div>
            <div className="space-y-1">
              <label className={labelClass}>Plantilla base</label>
              <select
                value={c.loopTemplateId || ""}
                onChange={(e) => updateContent({ loopTemplateId: e.target.value })}
                className={inputClass}
              >
                <option value="">Diseño interno del Loop Grid</option>
                {loopItems.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} (#{item.id})
                  </option>
                ))}
              </select>
            </div>

            {c.loopTemplateId && (
              <div className="flex flex-wrap gap-2">
                <a
                  href={adminEditorUrl(c.loopTemplateId)}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1 rounded-md bg-violet-600 px-2 py-1 text-[10px] font-semibold text-white hover:bg-violet-700"
                >
                  <ExternalLink className="w-3 h-3" /> Abrir Loop Item
                </a>
                <button
                  type="button"
                  onClick={() => handleSaveLoopItem("update")}
                  disabled={savingItem || !children.length}
                  className="flex items-center gap-1 rounded-md border border-violet-200 bg-white px-2 py-1 text-[10px] font-semibold text-violet-700 disabled:opacity-50"
                >
                  <Save className="w-3 h-3" /> Reemplazar con diseño interno
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => handleSaveLoopItem("new")}
              disabled={savingItem || !children.length}
              className="w-full rounded-md bg-slate-900 px-2 py-1.5 text-[10px] font-semibold text-white disabled:opacity-50"
            >
              {savingItem ? "Guardando…" : "Guardar diseño actual como Loop Item"}
            </button>
            {itemMessage && <p className="text-[9px] text-slate-500">{itemMessage}</p>}

            <div className="space-y-1">
              <label className={labelClass}>Plantilla alternativa</label>
              <select
                value={c.loopTemplateAltId || ""}
                onChange={(e) => updateContent({ loopTemplateAltId: e.target.value })}
                className={inputClass}
              >
                <option value="">Sin alternativa</option>
                {loopItems
                  .filter((item) => item.id !== c.loopTemplateId)
                  .map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name} (#{item.id})
                    </option>
                  ))}
              </select>
            </div>

            {c.loopTemplateAltId && (
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className={labelClass}>Cada N items</label>
                  <input
                    type="number"
                    min={0}
                    max={24}
                    value={c.loopAltEvery || 0}
                    onChange={(e) => updateContent({ loopAltEvery: parseInt(e.target.value) || 0 })}
                    className={inputClass}
                  />
                </div>
                <div className="space-y-1">
                  <label className={labelClass}>Posiciones</label>
                  <input
                    type="text"
                    value={c.loopAltPositions || ""}
                    onChange={(e) => updateContent({ loopAltPositions: e.target.value })}
                    placeholder="1,5,9"
                    className={`${inputClass} font-mono`}
                  />
                </div>
              </div>
            )}
            {c.loopTemplateAltId && (
              <p className="text-[9px] text-slate-400">
                La alternativa se aplica en las posiciones indicadas (1-based) o cada N items. Continúa en Load More.
              </p>
            )}
          </div>

          {/* P1-02: frontend filters */}
          <div className="space-y-3 bg-slate-50 border border-slate-200 rounded-xl p-3">
            <div className="flex items-center space-x-2 text-emerald-600 pb-1 border-b border-slate-200">
              <Filter className="w-3.5 h-3.5" />
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
                Filtros en frontend
              </span>
            </div>
            <label className="flex items-center gap-2 text-[11px] text-slate-600">
              <input
                type="checkbox"
                checked={!!c.filtersEnabled}
                onChange={(e) =>
                  updateContent({
                    filtersEnabled: e.target.checked,
                    ...(e.target.checked && !c.filtersTaxonomies
                      ? { filtersTaxonomies: c.queryTaxonomy || "category" }
                      : {}),
                  })
                }
              />
              Mostrar filtros de taxonomía
            </label>
            {c.filtersEnabled && (
              <>
                <div className="max-h-28 overflow-y-auto rounded-lg border border-slate-200 bg-white p-2 space-y-1">
                  {taxonomies.map((tx) => (
                    <label key={tx.slug} className="flex items-center gap-2 text-[11px] text-slate-600">
                      <input
                        type="checkbox"
                        checked={selectedFilterTaxonomies.includes(tx.slug)}
                        onChange={() => toggleFilterTaxonomy(tx.slug)}
                      />
                      {tx.name}
                    </label>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className={labelClass}>Etiqueta</label>
                    <input
                      type="text"
                      value={c.filtersLabel || ""}
                      onChange={(e) => updateContent({ filtersLabel: e.target.value })}
                      placeholder="Filtrar por"
                      className={inputClass}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className={labelClass}>Opción «todas»</label>
                    <input
                      type="text"
                      value={c.filtersAllLabel || ""}
                      onChange={(e) => updateContent({ filtersAllLabel: e.target.value })}
                      placeholder="Todas"
                      className={inputClass}
                    />
                  </div>
                </div>
              </>
            )}
          </div>

          {/* P1-02: layout */}
          <div className="space-y-3 bg-slate-50 border border-slate-200 rounded-xl p-3">
            <div className="flex items-center space-x-2 text-emerald-600 pb-1 border-b border-slate-200">
              <LayoutGrid className="w-3.5 h-3.5" />
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
                Diseño del Loop
              </span>
            </div>
            <div className="space-y-1">
              <label className={labelClass}>Modo</label>
              <select
                value={c.loopLayout || "grid"}
                onChange={(e) => updateContent({ loopLayout: e.target.value as any })}
                className={inputClass}
              >
                <option value="grid">Rejilla (Grid)</option>
                <option value="carousel">Carrusel (Loop Carousel)</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className={labelClass}>Columnas visibles</label>
                <select
                  value={c.loopColumns || "3"}
                  onChange={(e) => updateContent({ loopColumns: e.target.value as any })}
                  className={inputClass}
                >
                  <option value="1">1 Columna</option>
                  <option value="2">2 Columnas</option>
                  <option value="3">3 Columnas</option>
                  <option value="4">4 Columnas</option>
                  <option value="6">6 Columnas</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className={labelClass}>Separación (Gap)</label>
                <input
                  type="text"
                  value={c.loopGap || "20px"}
                  onChange={(e) => updateContent({ loopGap: e.target.value })}
                  placeholder="20px"
                  className={`${inputClass} font-mono`}
                />
              </div>
            </div>
          </div>

          {/* P1-02: empty state */}
          <div className="space-y-3 bg-slate-50 border border-slate-200 rounded-xl p-3">
            <div className="flex items-center space-x-2 text-amber-600 pb-1 border-b border-slate-200">
              <Inbox className="w-3.5 h-3.5" />
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
                Empty State
              </span>
            </div>
            <label className="flex items-center gap-2 text-[11px] text-slate-600">
              <input
                type="checkbox"
                checked={c.emptyStateShow !== false}
                onChange={(e) => updateContent({ emptyStateShow: e.target.checked })}
              />
              Mostrar estado vacío
            </label>
            {c.emptyStateShow !== false && (
              <>
                <div className="space-y-1">
                  <label className={labelClass}>Texto</label>
                  <textarea
                    rows={2}
                    value={c.emptyStateText || ""}
                    onChange={(e) => updateContent({ emptyStateText: e.target.value })}
                    placeholder="No se encontraron publicaciones."
                    className={`${inputClass} resize-none`}
                  />
                </div>
                <div className="space-y-1">
                  <label className={labelClass}>Plantilla del estado vacío</label>
                  <select
                    value={c.emptyStateTemplateId || ""}
                    onChange={(e) => updateContent({ emptyStateTemplateId: e.target.value })}
                    className={inputClass}
                  >
                    <option value="">Solo texto</option>
                    {loopItems.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name} (#{item.id})
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}
          </div>
        </>
      )}

      {/* Paginación */}
      <div className="space-y-3 bg-slate-50 border border-slate-200 rounded-xl p-3">
        <div className="flex items-center space-x-2 text-amber-600 pb-1 border-b border-slate-200">
          <Layers className="w-3.5 h-3.5" />
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
            Paginación
          </span>
        </div>

        <div className="space-y-1">
          <label className={labelClass}>Tipo de Paginación</label>
          <select
            value={c.paginationType || "none"}
            onChange={(e) => updateContent({ paginationType: e.target.value as any })}
            className={inputClass}
          >
            <option value="none">Sin Paginación</option>
            <option value="numeric">Numérica (SSR)</option>
            <option value="load_more">Botón Cargar Más (AJAX)</option>
          </select>
        </div>

        {c.paginationType === "load_more" && (
          <div className="space-y-1">
            <label className={labelClass}>Texto del botón</label>
            <input
              type="text"
              value={c.loadMoreText || ""}
              onChange={(e) => updateContent({ loadMoreText: e.target.value })}
              placeholder="Cargar más entradas"
              className={inputClass}
            />
          </div>
        )}
      </div>
    </div>
  );
};
