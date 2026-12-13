/**
 * Utilidades y resto — render de widgets en el canvas del editor.
 *
 * Modulo extraido de renderWidgetContent.tsx sin cambios de comportamiento:
 * el cuerpo de cada case se conserva tal cual y solo se agrupa por dominio.
 */
import React from "react";
import { ElementType } from "../../../types";
import { WidgetRenderContext } from "./shared";
import { sanitizeHTML } from "../../../utils/sanitize";
import { canUseCodeWidgets } from "../../../utils/capabilities";
import { ComponentRegistry } from "../../../core/registry/ComponentRegistry";
import { __ } from "../../../i18n";

/** Tipos de widget que resuelve este modulo. */
export const miscTypes: readonly ElementType[] = [
  ElementType.HTML_BLOCK,
  ElementType.SHORTCODE,
  ElementType.SOCIAL_ICONS,
  ElementType.SHARING_BUTTONS,
  ElementType.SCROLL_TOP,
  ElementType.WHATSAPP,
  ElementType.POPUP,
];

export function renderMiscWidget(ctx: WidgetRenderContext): React.ReactNode {
  const { RenderElement, activeElement, calcInsertIndex, depth, device, dragOverId, editingId, element, hasCopiedStyle, inlineStyle, onAddElement, onContextMenu, onCopyStyle, onDeleteElement, onDrop, onDuplicateElement, onMoveElement, onMoveElementTo, onPasteStyle, onSelectElement, onUpdateElement, readOnly, selectedIds, setDragOverId, setEditingId, wpMetaSimulation } = ctx;

  switch (element.type) {
    case ElementType.HTML_BLOCK:
      return <div style={inlineStyle as React.CSSProperties}><div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "4px 8px", backgroundColor: "rgba(0,0,0,0.3)", borderRadius: "6px 6px 0 0", fontSize: "10px", color: "#34d399", fontFamily: "monospace" }}><span>{__("HTML")}</span></div><div dangerouslySetInnerHTML={{ __html: sanitizeHTML(element.content.html || "<div class='p-4 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-lg'>Estilo ultra rapido</div>") }} /></div>;
    case ElementType.SHARING_BUTTONS:
      return <div style={{ ...inlineStyle, display: "flex", justifyContent: "center", gap: "8px", flexWrap: "wrap" } as React.CSSProperties}>{[{ l: "FB", c: "#1877f2" }, { l: "TW", c: "#1da1f2" }, { l: "IN", c: "#0a66c2" }, { l: "WA", c: "#25d366" }].map((b) => <span key={b.l} style={{ width: "36px", height: "36px", borderRadius: "50%", backgroundColor: b.c, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "11px", fontWeight: "700", cursor: "pointer" }}>{b.l}</span>)}</div>;
    case ElementType.SOCIAL_ICONS:
      return <div style={{ ...inlineStyle, display: "flex", justifyContent: "center", gap: "12px", flexWrap: "wrap" } as React.CSSProperties}>{[{ l: "FB", c: "#1877f2" }, { l: "IG", c: "#e4405f" }, { l: "TW", c: "#1da1f2" }, { l: "YT", c: "#ff0000" }, { l: "LI", c: "#0a66c2" }, { l: "GH", c: "#333333" }].map((b) => <a key={b.l} href="#" style={{ width: "40px", height: "40px", borderRadius: "50%", backgroundColor: b.c, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "12px", fontWeight: "700", textDecoration: "none", cursor: "pointer" }} onClick={(e) => e.preventDefault()}>{b.l}</a>)}</div>;
    case ElementType.SCROLL_TOP:
      return <div style={inlineStyle as React.CSSProperties}><button style={{ width: "44px", height: "44px", borderRadius: "50%", backgroundColor: "#6366f1", color: "#fff", border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "20px", boxShadow: "0 4px 12px rgba(99,102,241,0.3)" }} onClick={(e) => e.preventDefault()}>↑</button></div>;
    case ElementType.WHATSAPP:
      return <div style={inlineStyle as React.CSSProperties}><a href={element.content.linkUrl || "#"} style={{ width: "56px", height: "56px", borderRadius: "50%", backgroundColor: "#25d366", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "28px", textDecoration: "none", boxShadow: "0 4px 12px rgba(37,211,102,0.3)", cursor: "pointer" }} onClick={(e) => e.preventDefault()}><span dangerouslySetInnerHTML={{ __html: "💬" }} /></a></div>;
    case ElementType.SHORTCODE: {
      const code = (element.content.shortcode || "").trim();
      const allowed = canUseCodeWidgets();
      return (
        <div style={{ ...inlineStyle, padding: "12px 14px", border: "1px dashed #cbd5e1", borderRadius: "8px", backgroundColor: "#f8fafc" } as React.CSSProperties}>
          <span style={{ display: "block", fontSize: "9px", fontWeight: "700", textTransform: "uppercase", letterSpacing: "0.08em", color: "#64748b", marginBottom: "6px" }}>
            {__("Shortcode (no se ejecuta en el editor)")}
          </span>
          {!allowed ? (
            <span style={{ fontSize: "11px", color: "#b45309" }}>{__("Necesitas el permiso code para usar este widget.")}</span>
          ) : code ? (
            <code style={{ display: "block", fontSize: "12px", color: "#334155", wordBreak: "break-all" }}>{code}</code>
          ) : (
            <span style={{ fontSize: "11px", color: "#94a3b8" }}>{__("Añade un shortcode en el panel Contenido.")}</span>
          )}
        </div>
      );
    }
    case ElementType.POPUP:
      return <div style={{ ...inlineStyle, position: "relative", border: "2px dashed #818cf8", minHeight: "150px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" } as React.CSSProperties}>
        <span style={{ fontSize: "10px", color: "#818cf8", fontWeight: "600", textTransform: "uppercase", marginBottom: "4px" }}>{__("Popup — Vista previa")}</span>
        <span style={{ fontSize: "11px", color: "#64748b" }}>{element.content.text || "Contenido del popup"}</span>
        {element.children && element.children.length > 0 && <div style={{ marginTop: "8px", width: "100%" }}>{element.children.map((child) => <RenderElement key={child.id} element={child} depth={depth + 1} activeElement={activeElement} selectedIds={selectedIds} onSelectElement={onSelectElement} onUpdateElement={onUpdateElement} onDeleteElement={onDeleteElement} onDuplicateElement={onDuplicateElement} onMoveElement={onMoveElement} onMoveElementTo={onMoveElementTo} onContextMenu={onContextMenu} editingId={editingId} setEditingId={setEditingId} wpMetaSimulation={wpMetaSimulation} dragOverId={dragOverId} setDragOverId={setDragOverId} onDrop={onDrop} onAddElement={onAddElement} calcInsertIndex={calcInsertIndex} onCopyStyle={onCopyStyle} onPasteStyle={onPasteStyle} hasCopiedStyle={hasCopiedStyle} device={device} readOnly={readOnly && !element.content.componentSlot} />)}</div>}
        <div style={{ position: "absolute", top: "8px", right: "12px", fontSize: "18px", color: "#94a3b8", cursor: "pointer" }}>&times;</div>
      </div>;
  }

  return undefined;
}

/**
 * Fallback: widgets de terceros registrados en runtime (antes el `default`).
 */
export function renderUnknownWidget(ctx: WidgetRenderContext): React.ReactNode {
  const { device, element, handleBlur, isActive, isEditing, isHovered, resolveText } = ctx;

    // Third-party/plugin widgets registered at runtime render themselves.
    const custom = ComponentRegistry.get(element.type);
    if (custom?.render) {
      const CustomRender = custom.render;
      return (
        <CustomRender
          element={element}
          isEditing={isEditing}
          isActive={isActive}
          isHovered={isHovered}
          device={device}
          onBlur={handleBlur}
          resolveText={resolveText}
        />
      );
    }
    return <div>{__("Tipo desconocido")}</div>;
}
