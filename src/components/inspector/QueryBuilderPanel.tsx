import React, { useState, useEffect } from "react";
import { PageElement } from "../../types";
import { Database, Layers, LayoutGrid } from "lucide-react";

interface QueryBuilderPanelProps {
  element: PageElement;
  updateContent: (partial: Partial<PageElement["content"]>) => void;
  updateStyle?: (partial: Partial<PageElement["style"]>) => void;
}

export const QueryBuilderPanel: React.FC<QueryBuilderPanelProps> = ({
  element,
  updateContent,
}) => {
  const c = element.content;

  const [postTypes, setPostTypes] = useState<Array<{ slug: string; name: string }>>([
    { slug: "post", name: "Entradas (Posts)" },
    { slug: "page", name: "Páginas (Pages)" },
    { slug: "product", name: "Productos (WooCommerce)" },
    { slug: "any", name: "Cualquier tipo (Any)" },
  ]);

  const [taxonomies] = useState<Array<{ slug: string; name: string }>>([
    { slug: "category", name: "Categoría (category)" },
    { slug: "post_tag", name: "Etiqueta (post_tag)" },
    { slug: "product_cat", name: "Cat. Producto (product_cat)" },
  ]);

  useEffect(() => {
    // Si estamos corriendo dentro de WordPress, intentar cargar tipos y taxonomías reales vía REST
    if (typeof window !== "undefined" && (window as any).wpApiSettings) {
      const wpApiUrl = (window as any).wpApiSettings.root;
      if (wpApiUrl) {
        fetch(`${wpApiUrl}wp/v2/types`)
          .then((res) => res.json())
          .then((data) => {
            if (data && typeof data === "object") {
              const list = Object.keys(data).map((k) => ({
                slug: data[k].slug,
                name: data[k].name,
              }));
              if (list.length > 0) setPostTypes(list);
            }
          })
          .catch(() => {});
      }
    }
  }, []);

  return (
    <div className="space-y-4">
      {/* 1. SECCIÓN QUERY */}
      <div className="space-y-3 bg-slate-50 border border-slate-200 rounded-xl p-3">
        <div className="flex items-center space-x-2 text-indigo-600 pb-1 border-b border-slate-200">
          <Database className="w-3.5 h-3.5" />
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
            WP_Query Builder
          </span>
        </div>

        {/* Post Type */}
        <div className="space-y-1">
          <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
            Tipo de Contenido (Post Type)
          </label>
          <select
            value={c.queryPostType || "post"}
            onChange={(e) => updateContent({ queryPostType: e.target.value })}
            className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          >
            {postTypes.map((pt) => (
              <option key={pt.slug} value={pt.slug}>
                {pt.name}
              </option>
            ))}
          </select>
        </div>

        {/* Taxonomía y Término */}
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
              Taxonomía
            </label>
            <select
              value={c.queryTaxonomy || "category"}
              onChange={(e) => updateContent({ queryTaxonomy: e.target.value })}
              className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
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
            <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
              Término / Slug
            </label>
            <input
              type="text"
              value={c.queryTerm || c.queryCategory || ""}
              onChange={(e) =>
                updateContent({
                  queryTerm: e.target.value,
                  queryCategory: e.target.value,
                })
              }
              placeholder="ej: noticias"
              className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>
        </div>

        {/* Cantidad & Offset */}
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
              Items por página
            </label>
            <input
              type="number"
              min={1}
              max={50}
              value={c.queryLimit || 3}
              onChange={(e) =>
                updateContent({
                  queryLimit: parseInt(e.target.value) || 3,
                })
              }
              className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
              Offset (Desplazamiento)
            </label>
            <input
              type="number"
              min={0}
              max={100}
              value={c.queryOffset || 0}
              onChange={(e) =>
                updateContent({
                  queryOffset: parseInt(e.target.value) || 0,
                })
              }
              className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>
        </div>

        {/* Ordenamiento */}
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
              Ordenar Por
            </label>
            <select
              value={c.queryOrderBy || "date"}
              onChange={(e) =>
                updateContent({
                  queryOrderBy: e.target.value as any,
                })
              }
              className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            >
              <option value="date">Fecha</option>
              <option value="title">Título</option>
              <option value="modified">Modificado</option>
              <option value="rand">Aleatorio</option>
              <option value="menu_order">Orden de Menú</option>
              <option value="comment_count">Comentarios</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
              Dirección
            </label>
            <select
              value={c.queryOrder || "DESC"}
              onChange={(e) =>
                updateContent({
                  queryOrder: e.target.value as any,
                })
              }
              className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            >
              <option value="DESC">Descendente (Z-A / Nuevo)</option>
              <option value="ASC">Ascendente (A-Z / Antiguo)</option>
            </select>
          </div>
        </div>
      </div>

      {/* 2. LAYOUT GRID Y COLUMNAS (Para Loop Grid) */}
      {element.type === "loop_grid" && (
        <div className="space-y-3 bg-slate-50 border border-slate-200 rounded-xl p-3">
          <div className="flex items-center space-x-2 text-emerald-600 pb-1 border-b border-slate-200">
            <LayoutGrid className="w-3.5 h-3.5" />
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
              Diseño de Rejilla (Loop Grid)
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                Columnas
              </label>
              <select
                value={c.loopColumns || "3"}
                onChange={(e) => updateContent({ loopColumns: e.target.value as any })}
                className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              >
                <option value="1">1 Columna</option>
                <option value="2">2 Columnas</option>
                <option value="3">3 Columnas</option>
                <option value="4">4 Columnas</option>
                <option value="6">6 Columnas</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                Separación (Gap)
              </label>
              <input
                type="text"
                value={c.loopGap || "20px"}
                onChange={(e) => updateContent({ loopGap: e.target.value })}
                placeholder="20px"
                className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>
          </div>
        </div>
      )}

      {/* 3. PAGINACIÓN */}
      <div className="space-y-3 bg-slate-50 border border-slate-200 rounded-xl p-3">
        <div className="flex items-center space-x-2 text-amber-600 pb-1 border-b border-slate-200">
          <Layers className="w-3.5 h-3.5" />
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
            Paginación
          </span>
        </div>

        <div className="space-y-1">
          <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
            Tipo de Paginación
          </label>
          <select
            value={c.paginationType || "none"}
            onChange={(e) => updateContent({ paginationType: e.target.value as any })}
            className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          >
            <option value="none">Sin Paginación</option>
            <option value="numeric">Numérica (Server-Side SSR)</option>
            <option value="load_more">Botón Cargar Más (AJAX)</option>
          </select>
        </div>
      </div>
    </div>
  );
};
