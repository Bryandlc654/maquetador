/**
 * Contenido dinamico y bucles — render de widgets en el canvas del editor.
 *
 * Modulo extraido de renderWidgetContent.tsx sin cambios de comportamiento:
 * el cuerpo de cada case se conserva tal cual y solo se agrupa por dominio.
 */
import React from "react";
import { ElementType } from "../../../types";
import { WidgetRenderContext, safeWidgetUrl } from "./shared";
import { __ } from "../../../i18n";

/** Tipos de widget que resuelve este modulo. */
export const dynamicTypes: readonly ElementType[] = [
  ElementType.POST_LIST,
  ElementType.PRODUCT_GRID,
  ElementType.TABLE_WIDGET,
  ElementType.SITEMAP,
  ElementType.COUNTDOWN,
  ElementType.COUNTER,
  ElementType.PROGRESS_TRACKER,
  ElementType.LOOP_GRID,
];

export function renderDynamicWidget(ctx: WidgetRenderContext): React.ReactNode {
  const { RenderElement, activeElement, calcInsertIndex, countdownTarget, counterValue, depth, device, dragOverId, editingId, element, handleDragLeaveLocal, handleDragOverLocal, handleDropLocal, hasCopiedStyle, inlineStyle, loopItems, onAddElement, onContextMenu, onCopyStyle, onDeleteElement, onDrop, onDuplicateElement, onMoveElement, onMoveElementTo, onPasteStyle, onSelectElement, onUpdateElement, remaining, s, selectedIds, setDragOverId, setEditingId, wpMetaSimulation } = ctx;

  switch (element.type) {
    case ElementType.POST_LIST:
      return <div style={{ ...inlineStyle, maxWidth: s.maxWidth || "900px" } as React.CSSProperties}>{[{ title: "Como optimizar el TTFB en WordPress al 100%", date: "18 de Julio, 2026" }, { title: "La guia definitiva de bloques semanticos nativos", date: "14 de Julio, 2026" }, { title: "Por que deberias desinstalar plugins pesados", date: "08 de Julio, 2026" }].map((post, i) => <div key={i} style={{ borderBottom: "1px solid #e2e8f0", padding: "12px 0" }}><a href="#" style={{ fontWeight: 700, fontSize: "18px", color: s.textColor || "#1e293b", textDecoration: "none", display: "block" }} onClick={(e) => e.preventDefault()}>{post.title}</a><time style={{ fontSize: "12px", color: "#94a3b8", marginTop: "4px", display: "block" }}>{post.date} &bull; por Velocity Core</time></div>)}</div>;
    case ElementType.COUNTER:
      return <div style={{ ...inlineStyle, display: "flex", flexDirection: "column", alignItems: "center" } as React.CSSProperties}><span style={{ fontSize: s.fontSize || "48px", fontWeight: s.fontWeight || "900", color: s.textColor || "#0f172a", lineHeight: "1" }}>{counterValue.toLocaleString()}<span style={{ fontSize: "24px", color: s.textColor ? "inherit" : "#6366f1", marginLeft: "2px" }}>{element.content.statSuffix || ""}</span></span><span style={{ fontSize: "14px", color: s.textColor || "#64748b", opacity: s.textColor ? 0.8 : 1, marginTop: "8px" }}>{element.content.text || "Clientes"}</span></div>;
    case ElementType.COUNTDOWN: {
      const unit = (value: number) => String(value).padStart(2, "0");
      const days = Math.floor(remaining / 86400000);
      const hours = Math.floor((remaining % 86400000) / 3600000);
      const minutes = Math.floor((remaining % 3600000) / 60000);
      const seconds = Math.floor((remaining % 60000) / 1000);
      const values = [unit(days), unit(hours), unit(minutes), unit(seconds)];
      return <div className="vb-countdown" style={inlineStyle as React.CSSProperties} data-target={countdownTarget}><div style={{ display: "flex", justifyContent: "center", gap: "16px" }}>{["Dias", "Horas", "Min", "Seg"].map((label, i) => <div key={i} style={{ textAlign: "center" }}><div style={{ width: "48px", height: "48px", borderRadius: "8px", backgroundColor: "rgba(255,255,255,0.1)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "20px", fontWeight: "900" }}>{values[i]}</div><span style={{ display: "block", marginTop: "4px", fontSize: "10px", opacity: 0.7, textTransform: "uppercase" }}>{label}</span></div>)}</div></div>;
    }
    case ElementType.TABLE_WIDGET:
      const headers = ["Columna 1", "Columna 2", "Columna 3", "Columna 4"];
      const rows = [["Dato 1", "Dato 2", "Dato 3", "Dato 4"], ["Dato 5", "Dato 6", "Dato 7", "Dato 8"]];
      return <div style={{ ...inlineStyle, overflowX: "auto" } as React.CSSProperties}><table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}><thead><tr style={{ backgroundColor: "#f8fafc" }}>{headers.map((h, i) => <th key={i} style={{ padding: "10px 16px", textAlign: "left", fontWeight: "700", color: "#475569", borderBottom: "2px solid #e2e8f0" }}>{h}</th>)}</tr></thead><tbody>{rows.map((row, ri) => <tr key={ri} style={{ borderBottom: "1px solid #f1f5f9" }}>{row.map((cell, ci) => <td key={ci} style={{ padding: "10px 16px", color: "#334155" }}>{cell}</td>)}</tr>)}</tbody></table></div>;
    case ElementType.PRODUCT_GRID:
      return <div style={{ ...inlineStyle, display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: "24px" } as React.CSSProperties}>{[1, 2, 3, 4].map((i) => <div key={i} style={{ background: "#fff", borderRadius: "8px", overflow: "hidden", border: "1px solid #e2e8f0" }}><div style={{ height: "180px", background: "#f1f5f9", display: "flex", alignItems: "center", justifyContent: "center", color: "#94a3b8", fontSize: "12px" }}>Producto {i}</div><div style={{ padding: "16px" }}><h3 style={{ fontSize: "14px", fontWeight: "600", margin: "0 0 8px 0" }}>Producto {i}</h3><span style={{ fontSize: "16px", fontWeight: "700", color: "#6366f1" }}>$29.99</span></div></div>)}</div>;
    case ElementType.PROGRESS_TRACKER: {
      const defaults = [
        { label: "Descubre", description: "Explora el catalogo" },
        { label: "Configura", description: "Elige las opciones" },
        { label: "Publica", description: "Lanza tu sitio" },
      ];
      const steps = Array.isArray(element.content.steps) && element.content.steps.length ? element.content.steps : defaults;
      const active = Math.min(Math.max(1, Number(element.content.activeStep) || 1), steps.length);
      const vertical = element.content.orientation === "vertical" || device === "mobile";
      return (
        <ol
          className={`vb-progress-tracker vb-progress-tracker--${vertical ? "vertical" : "horizontal"}`}
          style={{ ...inlineStyle, display: "grid", gridTemplateColumns: vertical ? "1fr" : `repeat(${Math.max(1, steps.length)}, minmax(0, 1fr))`, gap: "18px", listStyle: "none", margin: 0, padding: 0 } as React.CSSProperties}
        >
          {steps.map((step, index) => {
            const number = index + 1;
            const completed = number < active;
            const current = number === active;
            return (
              <li
                key={step.id || index}
                className={`vb-progress-tracker__step${completed ? " is-completed" : ""}${current ? " is-active" : ""}`}
                aria-current={current ? "step" : undefined}
                style={{ position: "relative", display: "flex", flexDirection: vertical ? "row" : "column", alignItems: vertical ? "flex-start" : "center", textAlign: vertical ? "start" : "center", gap: "8px" } as React.CSSProperties}
              >
                <span
                  className="vb-progress-tracker__circle"
                  aria-hidden="true"
                  style={{ width: "36px", height: "36px", borderRadius: "50%", display: "inline-flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: "13px", flexShrink: 0, background: completed || current ? "#4f46e5" : "#f1f5f9", color: completed || current ? "#fff" : "#64748b", border: completed || current ? "2px solid #4f46e5" : "2px solid #e2e8f0" }}
                >
                  {completed ? "✓" : number}
                </span>
                <span style={{ display: "block", minWidth: 0 }}>
                  <strong style={{ display: "block", fontSize: "13px", color: current ? "#4338ca" : "#1e293b" }}>{step.label || `${__("Paso")} ${number}`}</strong>
                  <span style={{ display: "block", fontSize: "11px", color: "#64748b", lineHeight: 1.5 }}>{step.description || ""}</span>
                </span>
              </li>
            );
          })}
        </ol>
      );
    }
    case ElementType.SITEMAP: {
      const config = typeof window !== "undefined" ? (window as any).velocita_wp_config : undefined;
      const postType = element.content.postType === "post" ? "post" : "page";
      const showPosts = element.content.showPosts === true;
      const orderBy = element.content.orderBy === "menu_order" ? "menu_order" : "title";
      const demoPages = [
        { title: "Inicio", permalink: "#", type: "page", status: "publish" },
        { title: "Sobre nosotros", permalink: "#", type: "page", status: "publish" },
        { title: "Contacto", permalink: "#", type: "page", status: "publish" },
      ];
      const demoPosts = [
        { title: "Primera entrada", permalink: "#", type: "post", status: "publish" },
        { title: "Segunda entrada", permalink: "#", type: "post", status: "publish" },
      ];
      const real = Array.isArray(config?.saved_pages) ? config.saved_pages : [];
      const source = real.length ? real : demoPages.concat(demoPosts);
      const published = source.filter((item: any) => item?.status === "publish");
      const byType = (type: string) => published.filter((item: any) => item?.type === type);
      const sortItems = (items: any[]) => (orderBy === "title" ? [...items].sort((a, b) => String(a.title).localeCompare(String(b.title))) : items);
      const primary = sortItems(byType(postType));
      const secondary = postType === "page" && showPosts ? sortItems(byType("post")) : [];
      const renderList = (items: any[], label: string) => (
        <ul aria-label={label} style={{ listStyle: "none", margin: "0 0 10px", padding: 0, display: "flex", flexDirection: "column", gap: "6px" }}>
          {items.map((item, index) => (
            <li key={`${item.id || item.title}-${index}`}>
              <a href={safeWidgetUrl(item.permalink) || "#"} onClick={(event) => event.preventDefault()} style={{ color: "#4f46e5", textDecoration: "none", fontSize: "13px" }}>
                {item.title || __("Sin titulo")}
              </a>
            </li>
          ))}
        </ul>
      );
      return (
        <nav className="vb-sitemap" aria-label={__("Mapa del sitio")} style={{ ...inlineStyle, padding: "14px", border: "1px solid #e2e8f0", borderRadius: "12px", background: "#fff" } as React.CSSProperties}>
          <span className="vb-sitemap__heading" style={{ display: "block", marginBottom: "8px", fontSize: "10px", fontWeight: 700, letterSpacing: ".06em", textTransform: "uppercase", color: "#64748b" }}>
            {postType === "post" ? __("Entradas") : __("Paginas")}
          </span>
          {primary.length ? renderList(primary, postType === "post" ? __("Entradas") : __("Paginas")) : <p style={{ margin: "0 0 8px", fontSize: "11px", color: "#94a3b8" }}>{__("No hay contenido publicado.")}</p>}
          {secondary.length > 0 && (
            <>
              <span className="vb-sitemap__heading" style={{ display: "block", margin: "10px 0 8px", fontSize: "10px", fontWeight: 700, letterSpacing: ".06em", textTransform: "uppercase", color: "#64748b" }}>{__("Entradas")}</span>
              {renderList(secondary, __("Entradas"))}
            </>
          )}
        </nav>
      );
    }
    case ElementType.LOOP_GRID: {
      const columns = element.content.loopColumns || "3";
      const gap = element.content.loopGap || "20px";
      const limit = Math.min(Math.max(element.content.queryLimit || 3, 1), 6);
      const repeatCount = Math.max(limit, 1);
      const isCarousel = element.content.loopLayout === "carousel";
      const baseTemplate = loopItems.find((item) => item.id === element.content.loopTemplateId);
      const altTemplate = loopItems.find((item) => item.id === element.content.loopTemplateAltId);
      const baseChildren = baseTemplate?.elements?.length ? baseTemplate.elements : element.children || [];
      const altChildren = altTemplate?.elements?.length ? altTemplate.elements : [];
      const usingTemplate = !!baseTemplate?.elements?.length;
      const hasChildren = baseChildren.length > 0;
      const altEvery = Math.max(0, Number(element.content.loopAltEvery) || 0);
      const altPositions = String(element.content.loopAltPositions || "")
        .split(",")
        .map((entry) => parseInt(entry.trim(), 10))
        .filter((entry) => entry > 0);
      const isAltItem = (index: number) =>
        altChildren.length > 0 && ((altEvery > 0 && (index + 1) % altEvery === 0) || altPositions.includes(index + 1));

      const gridStyle: React.CSSProperties = {
        ...inlineStyle,
        display: isCarousel ? "flex" : "grid",
        gridTemplateColumns: isCarousel ? undefined : `repeat(${columns}, minmax(0, 1fr))`,
        overflowX: isCarousel ? "auto" : undefined,
        gap: gap,
        width: "100%",
        position: "relative",
        pointerEvents: "auto",
        paddingBottom: isCarousel ? "8px" : undefined,
      };

      const filterPreview = element.content.filtersEnabled ? (
        <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", marginBottom: "12px" }}>
          {(element.content.filtersTaxonomies || "category")
            .split(",")
            .map((entry) => entry.trim())
            .filter(Boolean)
            .map((taxonomy) => (
              <label key={taxonomy} style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
                <span style={{ fontSize: "9px", fontWeight: 700, textTransform: "uppercase", color: "#64748b" }}>
                  {element.content.filtersLabel || taxonomy}
                </span>
                <select
                  disabled
                  style={{ minWidth: "150px", padding: "6px 8px", border: "1px solid #cbd5e1", borderRadius: "8px", fontSize: "11px", background: "#fff", color: "#475569" }}
                >
                  <option>{element.content.filtersAllLabel || "Todas"}</option>
                </select>
              </label>
            ))}
        </div>
      ) : null;

      return (
        <div style={{ width: "100%" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "8px", padding: "4px 8px", background: "rgba(99, 102, 241, 0.08)", borderRadius: "6px", border: "1px solid rgba(99, 102, 241, 0.2)" }}>
            <span style={{ fontSize: "10px", fontWeight: "700", color: "#4f46e5", textTransform: "uppercase", letterSpacing: "0.05em" }}>
              {isCarousel ? "Loop Carousel" : "Loop Grid"} — {element.content.queryPostType || "post"} ({repeatCount} items)
              {baseTemplate ? ` · ${baseTemplate.name}` : ""}
            </span>
            <span style={{ fontSize: "9px", color: "#64748b" }}>
              Paginación: {element.content.paginationType || "none"}
            </span>
          </div>

          {filterPreview}

          <div
            style={gridStyle}
            onDragOver={usingTemplate ? undefined : handleDragOverLocal}
            onDragLeave={usingTemplate ? undefined : handleDragLeaveLocal}
            onDrop={usingTemplate ? undefined : handleDropLocal}
          >
            {hasChildren ? (
              Array.from({ length: repeatCount }).map((_, itemIndex) => {
                const alt = isAltItem(itemIndex);
                const children = alt ? altChildren : baseChildren;
                return (
                  <div
                    key={`loop-item-${itemIndex}`}
                    style={{
                      position: "relative",
                      opacity: itemIndex === 0 ? 1 : 0.85,
                      border: itemIndex === 0 ? "1px dashed rgba(99, 102, 241, 0.5)" : "1px solid transparent",
                      borderRadius: "12px",
                      padding: "4px",
                      minWidth: 0,
                      flex: isCarousel ? `0 0 calc((100% - (${columns} - 1) * ${gap}) / ${columns})` : undefined,
                    }}
                  >
                    <span
                      style={{
                        position: "absolute",
                        top: "-8px",
                        right: "8px",
                        fontSize: "8px",
                        fontWeight: 800,
                        backgroundColor: alt ? "#7c3aed" : "#4f46e5",
                        color: "#ffffff",
                        padding: "1px 6px",
                        borderRadius: "4px",
                        zIndex: 10,
                        textTransform: "uppercase",
                      }}
                    >
                      Item {itemIndex + 1} {alt ? "(Alternativa)" : usingTemplate ? "(Loop Item)" : "(Plantilla Base)"}
                    </span>

                    {children.map((child) => (
                      <RenderElement
                        key={itemIndex === 0 ? child.id : `${child.id}-replica-${itemIndex}`}
                        element={child}
                        depth={depth + 1}
                        activeElement={activeElement}
                        onSelectElement={onSelectElement}
                        onUpdateElement={onUpdateElement}
                        onDeleteElement={onDeleteElement}
                        onDuplicateElement={onDuplicateElement}
                        onMoveElement={onMoveElement}
                        onMoveElementTo={onMoveElementTo}
                        onContextMenu={onContextMenu}
                        editingId={editingId}
                        setEditingId={setEditingId}
                        wpMetaSimulation={wpMetaSimulation}
                        dragOverId={dragOverId}
                        setDragOverId={setDragOverId}
                        onDrop={onDrop}
                        onAddElement={onAddElement}
                        calcInsertIndex={calcInsertIndex}
                        onCopyStyle={onCopyStyle}
                        onPasteStyle={onPasteStyle}
                        hasCopiedStyle={hasCopiedStyle}
                        device={device}
                        selectedIds={selectedIds}
                        readOnly={usingTemplate}
                      />
                    ))}
                  </div>
                );
              })
            ) : (
              <div style={{ gridColumn: isCarousel ? undefined : "1 / -1", flex: isCarousel ? "0 0 100%" : undefined, padding: "32px", textAlign: "center", border: "2px dashed #cbd5e1", borderRadius: "12px", color: "#94a3b8", fontSize: "12px" }}>
                {__("Arrastra elementos aquí para construir la plantilla (Skin) de cada ítem del Loop.")}
                {element.content.emptyStateShow !== false && (
                  <div style={{ marginTop: "8px", fontSize: "10px", color: "#a16207" }}>
                    Empty state: {element.content.emptyStateText || "No se encontraron publicaciones."}
                  </div>
                )}
              </div>
            )}
          </div>

          {element.content.paginationType === "load_more" && (
            <div style={{ textAlign: "center", marginTop: "16px" }}>
              <button style={{ padding: "8px 20px", background: "#f1f5f9", border: "1px solid #cbd5e1", borderRadius: "8px", fontSize: "12px", fontWeight: "600", color: "#475569", cursor: "pointer" }}>
                {element.content.loadMoreText || "Cargar más entradas"} (AJAX)
              </button>
            </div>
          )}
          {element.content.paginationType === "numeric" && (
            <div style={{ display: "flex", justifyContent: "center", gap: "6px", marginTop: "16px" }}>
              <span style={{ padding: "4px 10px", background: "#4f46e5", color: "#fff", borderRadius: "4px", fontSize: "11px", fontWeight: "700" }}>1</span>
              <span style={{ padding: "4px 10px", background: "#f1f5f9", color: "#475569", borderRadius: "4px", fontSize: "11px" }}>2</span>
              <span style={{ padding: "4px 10px", background: "#f1f5f9", color: "#475569", borderRadius: "4px", fontSize: "11px" }}>3</span>
            </div>
          )}
        </div>
      );
    }
  }

  return undefined;
}
