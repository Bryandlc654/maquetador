import React, { useMemo, useState } from "react";
import { PageElement } from "../../types";
import { Database, Layers, LayoutGrid, Repeat, Filter, Inbox, ExternalLink, Save } from "lucide-react";
import { useLoopItemsStore } from "../../store/loopItemsStore";
import { __ } from "../../i18n";
import { confirmDialog, promptDialog } from "../../utils/dialogs";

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
  return `${base.replace(/\/$/, "")}/admin.php?page=velocity-builder&velocita_post_id=${encodeURIComponent(postId)}&velocita_fullscreen=1`;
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
      const answer = await promptDialog({
        title: __("Nombre del Loop Item"),
        label: __("Nombre"),
        defaultValue: suggested,
        required: true,
        confirmLabel: __("Guardar"),
      });
      if (answer === null) return;
      setSavingItem(true);
      setItemMessage("");
      const saved = await saveLoopItem({ name: answer.trim() || suggested, elements: children });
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
      const confirmed = await confirmDialog({
        title: __("Reemplazar Loop Item"),
        message: `${__("¿Reemplazar el Loop Item")} "${suggested}" ${__("con el diseño interno actual?")}`,
        confirmLabel: __("Reemplazar"),
        danger: true,
      });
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
            {__("WP_Query Builder")}
          </span>
        </div>

        <div className="space-y-1">
          <label className={labelClass}>{__("Fuente de la consulta")}</label>
          <select aria-label={__("Fuente de la consulta")}
            value={c.queryContext || "custom"}
            onChange={(e) => updateContent({ queryContext: e.target.value as "custom" | "current" })}
            className={inputClass}
          >
            <option value="custom">{__("Consulta personalizada")}</option>
            <option value="current">{__("Archivo / búsqueda actual")}</option>
          </select>
          <p className="text-[9px] text-slate-600">
            {__("«Archivo / búsqueda actual» reutiliza la categoría, etiqueta, autor o término de búsqueda de la página.")}
          </p>
        </div>

        <div className="space-y-1">
          <label className={labelClass}>{__("Tipo de Contenido (Post Type)")}</label>
          <select aria-label={__("Tipo de Contenido (Post Type)")}
            value={c.queryPostType || "post"}
            onChange={(e) => updateContent({ queryPostType: e.target.value })}
            className={inputClass}
          >
            {postTypes.map((pt) => (
              <option key={pt.slug} value={pt.slug}>
                {pt.name}
              </option>
            ))}
            <option value="any">{__("Cualquier tipo (Any)")}</option>
          </select>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <label className={labelClass}>{__("Taxonomía base")}</label>
            <select aria-label={__("Taxonomía base")}
              value={c.queryTaxonomy || ""}
              onChange={(e) => updateContent({ queryTaxonomy: e.target.value })}
              className={inputClass}
            >
              <option value="">{__("Ninguna")}</option>
              {taxonomies.map((tx) => (
                <option key={tx.slug} value={tx.slug}>
                  {tx.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className={labelClass}>{__("Término / Slug")}</label>
            <input aria-label={__("Término / Slug")}
              type="text"
              value={c.queryTerm || c.queryCategory || ""}
              onChange={(e) => updateContent({ queryTerm: e.target.value, queryCategory: e.target.value })}
              placeholder={__("ej: noticias")}
              className={inputClass}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <label className={labelClass}>{__("Items por página")}</label>
            <input aria-label={__("Items por página")}
              type="number"
              min={1}
              max={50}
              value={c.queryLimit || 3}
              onChange={(e) => updateContent({ queryLimit: parseInt(e.target.value) || 3 })}
              className={inputClass}
            />
          </div>
          <div className="space-y-1">
            <label className={labelClass}>{__("Offset")}</label>
            <input aria-label={__("Offset")}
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
            <label className={labelClass}>{__("Ordenar por")}</label>
            <select aria-label={__("Ordenar por")}
              value={c.queryOrderBy || "date"}
              onChange={(e) => updateContent({ queryOrderBy: e.target.value as any })}
              className={inputClass}
            >
              <option value="date">{__("Fecha")}</option>
              <option value="title">{__("Título")}</option>
              <option value="modified">{__("Modificado")}</option>
              <option value="rand">{__("Aleatorio")}</option>
              <option value="menu_order">{__("Orden de Menú")}</option>
              <option value="comment_count">{__("Comentarios")}</option>
              <option value="meta_value">{__("Campo personalizado (texto)")}</option>
              <option value="meta_value_num">{__("Campo personalizado (número)")}</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className={labelClass}>{__("Dirección")}</label>
            <select aria-label={__("Dirección")}
              value={c.queryOrder || "DESC"}
              onChange={(e) => updateContent({ queryOrder: e.target.value as any })}
              className={inputClass}
            >
              <option value="DESC">{__("Descendente")}</option>
              <option value="ASC">{__("Ascendente")}</option>
            </select>
          </div>
        </div>
      </div>

      {/* P1-02: ACF / campos personalizados */}
      <div className="space-y-3 bg-slate-50 border border-slate-200 rounded-xl p-3">
        <div className="flex items-center space-x-2 text-sky-600 pb-1 border-b border-slate-200">
          <Filter className="w-3.5 h-3.5" />
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
            {__("ACF / Campo personalizado")}
          </span>
        </div>
        <div className="space-y-1">
          <label className={labelClass}>{__("Meta key / Campo ACF")}</label>
          <input aria-label={__("Meta key / Campo ACF")}
            type="text"
            value={c.queryMetaKey || c.queryAcfField || ""}
            onChange={(e) => updateContent({ queryMetaKey: e.target.value, queryAcfField: e.target.value })}
            placeholder={__("ej: destacado o precio")}
            className={`${inputClass} font-mono`}
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <label className={labelClass}>{__("Comparación")}</label>
            <select aria-label={__("Comparación")}
              value={c.queryMetaCompare || "="}
              onChange={(e) => updateContent({ queryMetaCompare: e.target.value as any })}
              className={inputClass}
            >
              <option value="=">{__("Igual a")}</option>
              <option value="!=">{__("Distinto de")}</option>
              <option value=">">{__("Mayor que")}</option>
              <option value=">=">{__("Mayor o igual")}</option>
              <option value="<">{__("Menor que")}</option>
              <option value="<=">{__("Menor o igual")}</option>
              <option value="LIKE">{__("Contiene (LIKE)")}</option>
              <option value="NOT LIKE">{__("No contiene")}</option>
              <option value="IN">{__("En lista (coma)")}</option>
              <option value="NOT IN">{__("No en lista")}</option>
              <option value="EXISTS">{__("Existe")}</option>
              <option value="NOT EXISTS">{__("No existe")}</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className={labelClass}>{__("Tipo de valor")}</label>
            <select aria-label={__("Tipo de valor")}
              value={c.queryMetaType || "CHAR"}
              onChange={(e) => updateContent({ queryMetaType: e.target.value as any })}
              className={inputClass}
            >
              <option value="CHAR">{__("Texto")}</option>
              <option value="NUMERIC">{__("Número")}</option>
              <option value="DATE">{__("Fecha")}</option>
              <option value="DATETIME">{__("Fecha y hora")}</option>
              <option value="TIME">{__("Hora")}</option>
              <option value="BINARY">{__("Binario")}</option>
            </select>
          </div>
        </div>
        <div className="space-y-1">
          <label className={labelClass}>{__("Valor")}</label>
          <input aria-label={__("Valor")}
            type="text"
            value={c.queryMetaValue || ""}
            onChange={(e) => updateContent({ queryMetaValue: e.target.value })}
            placeholder={__("ej: 1")}
            className={`${inputClass} font-mono`}
          />
        </div>
        <p className="text-[9px] text-slate-600">
          {__("Usa la meta key real del campo (ACF guarda los valores con el nombre del campo). Para ACF de relación usa el ID.")}
        </p>
      </div>

      {isLoopGrid && (
        <>
          {/* P1-02: Loop Item templates */}
          <div className="space-y-3 bg-slate-50 border border-slate-200 rounded-xl p-3">
            <div className="flex items-center space-x-2 text-violet-600 pb-1 border-b border-slate-200">
              <Repeat className="w-3.5 h-3.5" />
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
                {__("Loop Item (plantilla)")}
              </span>
            </div>
            <div className="space-y-1">
              <label className={labelClass}>{__("Plantilla base")}</label>
              <select aria-label={__("Plantilla base")}
                value={c.loopTemplateId || ""}
                onChange={(e) => updateContent({ loopTemplateId: e.target.value })}
                className={inputClass}
              >
                <option value="">{__("Diseño interno del Loop Grid")}</option>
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
              <label className={labelClass}>{__("Plantilla alternativa")}</label>
              <select aria-label={__("Plantilla alternativa")}
                value={c.loopTemplateAltId || ""}
                onChange={(e) => updateContent({ loopTemplateAltId: e.target.value })}
                className={inputClass}
              >
                <option value="">{__("Sin alternativa")}</option>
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
                  <label className={labelClass}>{__("Cada N items")}</label>
                  <input aria-label={__("Cada N items")}
                    type="number"
                    min={0}
                    max={24}
                    value={c.loopAltEvery || 0}
                    onChange={(e) => updateContent({ loopAltEvery: parseInt(e.target.value) || 0 })}
                    className={inputClass}
                  />
                </div>
                <div className="space-y-1">
                  <label className={labelClass}>{__("Posiciones")}</label>
                  <input aria-label={__("Posiciones")}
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
              <p className="text-[9px] text-slate-600">
                {__("La alternativa se aplica en las posiciones indicadas (1-based) o cada N items. Continúa en Load More.")}
              </p>
            )}
          </div>

          {/* P1-02: frontend filters */}
          <div className="space-y-3 bg-slate-50 border border-slate-200 rounded-xl p-3">
            <div className="flex items-center space-x-2 text-emerald-600 pb-1 border-b border-slate-200">
              <Filter className="w-3.5 h-3.5" />
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
                {__("Filtros en frontend")}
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
              {__("Mostrar filtros de taxonomía")}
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
                    <label className={labelClass}>{__("Etiqueta")}</label>
                    <input aria-label={__("Etiqueta")}
                      type="text"
                      value={c.filtersLabel || ""}
                      onChange={(e) => updateContent({ filtersLabel: e.target.value })}
                      placeholder={__("Filtrar por")}
                      className={inputClass}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className={labelClass}>{__("Opción «todas»")}</label>
                    <input aria-label={__("Opción «todas»")}
                      type="text"
                      value={c.filtersAllLabel || ""}
                      onChange={(e) => updateContent({ filtersAllLabel: e.target.value })}
                      placeholder={__("Todas")}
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
                {__("Diseño del Loop")}
              </span>
            </div>
            <div className="space-y-1">
              <label className={labelClass}>{__("Modo")}</label>
              <select aria-label={__("Modo")}
                value={c.loopLayout || "grid"}
                onChange={(e) => updateContent({ loopLayout: e.target.value as any })}
                className={inputClass}
              >
                <option value="grid">{__("Rejilla (Grid)")}</option>
                <option value="carousel">{__("Carrusel (Loop Carousel)")}</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className={labelClass}>{__("Columnas visibles")}</label>
                <select aria-label={__("Columnas visibles")}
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
                <label className={labelClass}>{__("Separación (Gap)")}</label>
                <input aria-label={__("Separación (Gap)")}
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
                {__("Empty State")}
              </span>
            </div>
            <label className="flex items-center gap-2 text-[11px] text-slate-600">
              <input
                type="checkbox"
                checked={c.emptyStateShow !== false}
                onChange={(e) => updateContent({ emptyStateShow: e.target.checked })}
              />
              {__("Mostrar estado vacío")}
            </label>
            {c.emptyStateShow !== false && (
              <>
                <div className="space-y-1">
                  <label className={labelClass}>{__("Texto")}</label>
                  <textarea aria-label={__("Texto")}
                    rows={2}
                    value={c.emptyStateText || ""}
                    onChange={(e) => updateContent({ emptyStateText: e.target.value })}
                    placeholder={__("No se encontraron publicaciones.")}
                    className={`${inputClass} resize-none`}
                  />
                </div>
                <div className="space-y-1">
                  <label className={labelClass}>{__("Plantilla del estado vacío")}</label>
                  <select aria-label={__("Plantilla del estado vacío")}
                    value={c.emptyStateTemplateId || ""}
                    onChange={(e) => updateContent({ emptyStateTemplateId: e.target.value })}
                    className={inputClass}
                  >
                    <option value="">{__("Solo texto")}</option>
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
            {__("Paginación")}
          </span>
        </div>

        <div className="space-y-1">
          <label className={labelClass}>{__("Tipo de Paginación")}</label>
          <select aria-label={__("Tipo de Paginación")}
            value={c.paginationType || "none"}
            onChange={(e) => updateContent({ paginationType: e.target.value as any })}
            className={inputClass}
          >
            <option value="none">{__("Sin Paginación")}</option>
            <option value="numeric">{__("Numérica (SSR)")}</option>
            <option value="load_more">{__("Botón Cargar Más (AJAX)")}</option>
          </select>
        </div>

        {c.paginationType === "load_more" && (
          <div className="space-y-1">
            <label className={labelClass}>{__("Texto del botón")}</label>
            <input aria-label={__("Texto del botón")}
              type="text"
              value={c.loadMoreText || ""}
              onChange={(e) => updateContent({ loadMoreText: e.target.value })}
              placeholder={__("Cargar más entradas")}
              className={inputClass}
            />
          </div>
        )}
      </div>
    </div>
  );
};
