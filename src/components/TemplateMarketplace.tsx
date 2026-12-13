import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useModalA11y } from "./ui/useModalA11y";
import { Check, Eye, LayoutTemplate, Layers, Plus, Search, X } from "lucide-react";
import {
  MARKETPLACE_CATEGORIES,
  MARKETPLACE_TEMPLATES,
  marketplaceNodeCount,
  type MarketplaceCategory,
  type MarketplaceTemplate,
} from "../templates/marketplace";
import type { PageElement } from "../types";
import { __ } from "../i18n";

/**
 * Biblioteca de secciones (marketplace local).
 *
 * Solo presentacion y filtrado: App decide donde insertar, aplica historial,
 * dirty y toast. La vista previa es un wireframe, no renderiza HTML del
 * elemento ni carga recursos externos.
 */

const CATEGORY_TONE: Record<MarketplaceCategory, string> = {
  hero: "#6366f1",
  features: "#0ea5e9",
  pricing: "#14b8a6",
  testimonials: "#f59e0b",
  cta: "#ec4899",
  contact: "#8b5cf6",
  content: "#10b981",
  footer: "#64748b",
};

function categoryLabel(category: MarketplaceCategory): string {
  return MARKETPLACE_CATEGORIES.find((item) => item.id === category)?.label || category;
}

function gridColumns(layout: string | undefined): string {
  switch (layout) {
    case "2-col":
    case "sidebar-left":
    case "sidebar-right":
      return "1fr 1fr";
    case "3-col":
      return "1fr 1fr 1fr";
    case "4-col":
      return "repeat(4, 1fr)";
    default:
      return "1fr";
  }
}

function line(width: string, height = 5, color = "#cbd5e1", radius = 3) {
  return (
    <span
      style={{
        display: "block",
        width,
        height,
        background: color,
        borderRadius: radius,
      }}
    />
  );
}

/** Wireframe compacto de un arbol de elementos. */
function PreviewNode({ element, depth = 0 }: { element: PageElement; depth?: number }) {
  if (!element || depth > 4) return null;
  const children = element.children?.map((child) => (
    <React.Fragment key={child.id}>
      <PreviewNode element={child} depth={depth + 1} />
    </React.Fragment>
  ));

  switch (element.type) {
    case "section":
    case "container": {
      const layout = element.style?.columnsLayout;
      const isGrid = layout && layout !== "1-col";
      return (
        <div
          style={{
            display: isGrid ? "grid" : "flex",
            gridTemplateColumns: isGrid ? gridColumns(layout) : undefined,
            flexDirection: isGrid ? undefined : "column",
            gap: depth === 0 ? 8 : 5,
            alignItems: "stretch",
            minWidth: 0,
          }}
        >
          {children}
        </div>
      );
    }
    case "heading":
      return (
        <div style={{ display: "flex", flexDirection: "column", gap: 4, width: "100%" }}>
          {line(depth === 0 ? "72%" : "82%", depth === 0 ? 9 : 7, "#334155", 4)}
          {depth === 0 ? line("46%", 5, "#94a3b8", 3) : null}
        </div>
      );
    case "paragraph":
      return (
        <div style={{ display: "flex", flexDirection: "column", gap: 3, width: "100%" }}>
          {line("100%", 4, "#cbd5e1")}
          {line("92%", 4, "#cbd5e1")}
          {line("64%", 4, "#e2e8f0")}
        </div>
      );
    case "button":
      return (
        <span
          style={{
            display: "block",
            width: 62,
            height: 18,
            borderRadius: 5,
            background: "#6366f1",
          }}
        />
      );
    case "image":
    case "video":
    case "gallery":
    case "carousel":
    case "image_slider":
      return (
        <div
          style={{
            width: "100%",
            height: depth === 0 ? 110 : 64,
            borderRadius: 8,
            background: "linear-gradient(135deg, #e0e7ff, #c7d2fe)",
            border: "1px solid #c7d2fe",
          }}
        />
      );
    case "icon_box":
    case "image_box":
    case "flip_box":
      return (
        <div
          style={{
            border: "1px solid #e2e8f0",
            borderRadius: 8,
            padding: 8,
            display: "flex",
            flexDirection: "column",
            gap: 5,
            background: "#fff",
            minHeight: 54,
          }}
        >
          <span style={{ width: 16, height: 16, borderRadius: 4, background: "#c7d2fe" }} />
          {line("70%", 5, "#475569", 3)}
          {line("100%", 3, "#e2e8f0")}
          {line("80%", 3, "#e2e8f0")}
        </div>
      );
    case "price_table":
      return (
        <div
          style={{
            border: "1px solid #e2e8f0",
            borderRadius: 8,
            padding: 8,
            display: "flex",
            flexDirection: "column",
            gap: 5,
            background: "#fff",
          }}
        >
          {line("42%", 4, "#94a3b8")}
          {line("58%", 12, "#0f172a", 4)}
          {line("100%", 3, "#e2e8f0")}
          {line("84%", 3, "#e2e8f0")}
          <span style={{ height: 14, borderRadius: 4, background: "#6366f1", marginTop: 3 }} />
        </div>
      );
    case "testimonial":
    case "blockquote":
      return (
        <div
          style={{
            border: "1px solid #e2e8f0",
            borderRadius: 8,
            padding: 8,
            display: "flex",
            flexDirection: "column",
            gap: 5,
            background: "#fff",
          }}
        >
          {line("100%", 4, "#cbd5e1")}
          {line("88%", 4, "#cbd5e1")}
          <div style={{ display: "flex", alignItems: "center", gap: 4, marginTop: 3 }}>
            <span style={{ width: 12, height: 12, borderRadius: 999, background: "#e2e8f0" }} />
            {line("38%", 3, "#94a3b8")}
          </div>
        </div>
      );
    case "stat_card":
      return (
        <div
          style={{
            border: "1px solid #e2e8f0",
            borderRadius: 8,
            padding: 8,
            display: "flex",
            flexDirection: "column",
            gap: 4,
            background: "#fff",
          }}
        >
          {line("54%", 10, "#6366f1", 4)}
          {line("70%", 3, "#94a3b8")}
        </div>
      );
    case "accordion":
      return (
        <div
          style={{
            border: "1px solid #e2e8f0",
            borderRadius: 6,
            padding: "6px 8px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 6,
            background: "#fff",
          }}
        >
          {line("62%", 4, "#475569")}
          {line("12%", 4, "#cbd5e1")}
        </div>
      );
    case "form":
    case "newsletter":
      return (
        <div
          style={{
            border: "1px solid #e2e8f0",
            borderRadius: 8,
            padding: 8,
            display: "flex",
            flexDirection: "column",
            gap: 5,
            background: "#fff",
          }}
        >
          {line("50%", 5, "#334155")}
          <span
            style={{
              height: 14,
              borderRadius: 4,
              background: "#f1f5f9",
              border: "1px solid #e2e8f0",
            }}
          />
          <span
            style={{
              height: 14,
              borderRadius: 4,
              background: "#f1f5f9",
              border: "1px solid #e2e8f0",
            }}
          />
          <span style={{ height: 14, width: "46%", borderRadius: 4, background: "#6366f1" }} />
        </div>
      );
    case "icon_list":
      return (
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          {[0, 1, 2].map((index) => (
            <div key={index} style={{ display: "flex", alignItems: "center", gap: 4 }}>
              <span style={{ width: 6, height: 6, borderRadius: 999, background: "#a5b4fc" }} />
              {line(index === 2 ? "48%" : "72%", 3, "#cbd5e1")}
            </div>
          ))}
        </div>
      );
    case "star_rating":
      return (
        <div style={{ display: "flex", gap: 2 }}>
          {[0, 1, 2, 3, 4].map((index) => (
            <span
              key={index}
              style={{ width: 7, height: 7, background: "#fbbf24", borderRadius: 1 }}
            />
          ))}
        </div>
      );
    case "alert":
      return (
        <span
          style={{
            display: "block",
            width: "60%",
            height: 14,
            borderRadius: 999,
            background: "#eef2ff",
            border: "1px solid #c7d2fe",
          }}
        />
      );
    case "cta":
      return (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 5,
            alignItems: "center",
            width: "100%",
          }}
        >
          {line("64%", 8, "#ffffff", 4)}
          {line("44%", 4, "rgba(255,255,255,.7)")}
          <span style={{ width: 58, height: 16, borderRadius: 5, background: "#ffffff" }} />
        </div>
      );
    case "social_icons":
      return (
        <div style={{ display: "flex", gap: 4 }}>
          {[0, 1, 2].map((index) => (
            <span
              key={index}
              style={{ width: 12, height: 12, borderRadius: 999, background: "#e2e8f0" }}
            />
          ))}
        </div>
      );
    default:
      return (
        <span
          style={{
            display: "block",
            width: "100%",
            height: 12,
            background: "#f1f5f9",
            borderRadius: 4,
          }}
        />
      );
  }
}

function TemplateThumb({
  template,
  large = false,
}: {
  template: MarketplaceTemplate;
  large?: boolean;
}) {
  return (
    <div
      aria-hidden="true"
      style={{
        background: "linear-gradient(160deg, #f8fafc, #eef2ff)",
        borderRadius: large ? 12 : 10,
        border: "1px solid #e2e8f0",
        padding: large ? 16 : 10,
        height: large ? "46vh" : 118,
        overflow: "hidden",
        position: "relative",
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: large ? 14 : 8 }}>
        {template.elements.map((element) => (
          <React.Fragment key={element.id}>
            <PreviewNode element={element} />
          </React.Fragment>
        ))}
      </div>
      {!large && (
        <span
          style={{
            position: "absolute",
            inset: "auto 0 0 0",
            height: 34,
            background: "linear-gradient(180deg, rgba(248,250,252,0), #f8fafc)",
          }}
        />
      )}
    </div>
  );
}

export function TemplateMarketplace({
  open,
  onClose,
  onInsert,
}: {
  open: boolean;
  onClose: () => void;
  onInsert: (template: MarketplaceTemplate) => void;
}) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<"all" | MarketplaceCategory>("all");
  const [preview, setPreview] = useState<MarketplaceTemplate | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const previewTitleId = useId();

  const { dialogRef } = useModalA11y({ open, onClose, initialFocusRef: searchRef });
  const { dialogRef: previewRef } = useModalA11y({
    open: open && !!preview,
    onClose: () => setPreview(null),
  });

  useEffect(() => {
    if (!open) {
      setSearch("");
      setCategory("all");
      setPreview(null);
    }
  }, [open]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return MARKETPLACE_TEMPLATES.filter((template) => {
      if (category !== "all" && template.category !== category) return false;
      if (!term) return true;
      const haystack = [template.name, template.description, ...template.tags]
        .join(" ")
        .toLowerCase();
      return haystack.includes(term);
    });
  }, [search, category]);

  if (!open) return null;

  const insert = (template: MarketplaceTemplate) => {
    onInsert(template);
    setPreview(null);
    onClose();
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[100000] flex items-start justify-center overflow-y-auto bg-slate-900/50 p-3 pt-8 sm:p-4 sm:pt-12"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      data-vb-marketplace=""
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="flex max-h-[88vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl outline-none"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50 px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-100 text-indigo-600">
              <LayoutTemplate aria-hidden="true" className="h-4 w-4" />
            </div>
            <div>
              <h2 id={titleId} className="text-sm font-bold text-slate-800">
                {__("Biblioteca de secciones")}
              </h2>
              <p className="text-[10px] vbe-text-muted">
                {__(
                  "Secciones listas para insertar. Se copian en tu pagina y puedes deshacer con Ctrl+Z.",
                )}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-white px-2 py-1 text-[10px] font-semibold text-slate-500 ring-1 ring-slate-200">
              {filtered.length} {__("de")} {MARKETPLACE_TEMPLATES.length}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="vbe-iconbtn"
              aria-label={__("Cerrar")}
              title={__("Cerrar")}
            >
              <X aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="space-y-3 border-b border-slate-100 p-3 sm:p-4">
          <div className="relative">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
            />
            <input
              ref={searchRef}
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={__("Buscar por nombre, categoria o etiqueta...")}
              aria-label={__("Buscar secciones")}
              className="vbe-field w-full pl-8"
            />
          </div>
          <div
            className="flex flex-wrap gap-1.5"
            role="group"
            aria-label={__("Filtrar por categoria")}
          >
            <button
              type="button"
              onClick={() => setCategory("all")}
              aria-pressed={category === "all"}
              className={`rounded-full px-2.5 py-1 text-[10px] font-semibold transition-colors ${
                category === "all"
                  ? "bg-indigo-600 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {__("Todas")}
            </button>
            {MARKETPLACE_CATEGORIES.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setCategory(item.id)}
                aria-pressed={category === item.id}
                className={`rounded-full px-2.5 py-1 text-[10px] font-semibold transition-colors ${
                  category === item.id
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {__(item.label)}
              </button>
            ))}
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">
          {filtered.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-16 text-center text-[11px] vbe-text-muted">
              <Layers aria-hidden="true" className="mb-2 h-8 w-8 text-slate-300" />
              {__("No hay secciones con estos filtros.")}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {filtered.map((template) => {
                const count = marketplaceNodeCount(template.elements);
                return (
                  <article
                    key={template.id}
                    data-vb-marketplace-template={template.id}
                    data-vb-marketplace-category={template.category}
                    className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition-shadow hover:shadow-md"
                  >
                    <button
                      type="button"
                      onClick={() => setPreview(template)}
                      className="block w-full text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500"
                      aria-label={`${__("Vista previa")}: ${template.name}`}
                    >
                      <TemplateThumb template={template} />
                    </button>
                    <div className="flex flex-1 flex-col gap-1.5 p-3">
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className="rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-white"
                          style={{ background: CATEGORY_TONE[template.category] }}
                        >
                          {__(categoryLabel(template.category))}
                        </span>
                        {template.badge ? (
                          <span className="rounded-full bg-indigo-50 px-1.5 py-0.5 text-[9px] font-bold text-indigo-600">
                            {__(template.badge)}
                          </span>
                        ) : null}
                      </div>
                      <h3 className="text-[13px] font-semibold text-slate-800">{template.name}</h3>
                      <p className="line-clamp-2 text-[11px] leading-relaxed text-slate-500">
                        {template.description}
                      </p>
                      <div className="flex flex-wrap gap-1">
                        {template.tags.slice(0, 3).map((tag) => (
                          <span
                            key={tag}
                            className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[8px] text-slate-500"
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>
                      <div className="mt-auto flex items-center justify-between gap-1 pt-1.5">
                        <span className="text-[9px] text-slate-400">
                          {count} {__("bloques")}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setPreview(template)}
                            className="vbe-btn vbe-btn-xs"
                            title={__("Vista previa")}
                            aria-label={`${__("Vista previa")}: ${template.name}`}
                          >
                            <Eye aria-hidden="true" className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => insert(template)}
                            className="vbe-btn vbe-btn-xs vbe-btn-primary"
                            aria-label={`${__("Insertar seccion")}: ${template.name}`}
                          >
                            <Plus aria-hidden="true" className="h-3 w-3" />
                            {__("Insertar")}
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        <div className="border-t border-slate-100 bg-slate-50 px-4 py-2">
          <p className="flex items-center gap-1.5 text-[10px] text-slate-500">
            <Check aria-hidden="true" className="h-3 w-3 text-emerald-500" />
            {__(
              "Las secciones usan los tokens de tu tema: respetan modo claro/oscuro, RTL y movil.",
            )}
          </p>
        </div>
      </div>

      {preview ? (
        <div
          className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-slate-900/60 p-3 pt-8"
          onClick={(event) => {
            if (event.target === event.currentTarget) setPreview(null);
          }}
        >
          <div
            ref={previewRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={previewTitleId}
            tabIndex={-1}
            className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl outline-none"
          >
            <div className="flex items-start justify-between gap-2 border-b border-slate-100 px-4 py-3">
              <div>
                <h3 id={previewTitleId} className="text-sm font-bold text-slate-800">
                  {preview.name}
                </h3>
                <p className="text-[11px] text-slate-500">{preview.description}</p>
              </div>
              <button
                type="button"
                onClick={() => setPreview(null)}
                className="vbe-iconbtn"
                aria-label={__("Cerrar vista previa")}
                title={__("Cerrar vista previa")}
              >
                <X aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-4">
              <TemplateThumb template={preview} large />
            </div>
            <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-slate-50 px-4 py-2.5">
              <span className="text-[10px] text-slate-500">
                {marketplaceNodeCount(preview.elements)} {__("bloques")}
                {preview.tags.length ? ` · ${preview.tags.map((tag) => `#${tag}`).join(" ")}` : ""}
              </span>
              <button
                type="button"
                onClick={() => insert(preview)}
                className="vbe-btn vbe-btn-sm vbe-btn-primary"
              >
                <Plus aria-hidden="true" className="h-3.5 w-3.5" />
                {__("Insertar seccion")}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>,
    document.body,
  );
}

export default TemplateMarketplace;
