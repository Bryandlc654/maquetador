/**
 * Layout y estructura — render de widgets en el canvas del editor.
 *
 * Modulo extraido de renderWidgetContent.tsx sin cambios de comportamiento:
 * el cuerpo de cada case se conserva tal cual y solo se agrupa por dominio.
 */
import React from "react";
import { ElementType, PageElement } from "../../../types";
import { WidgetRenderContext } from "./shared";
import { Plus, GripVertical, XIcon } from "lucide-react";
import { resolveTemplateElements } from "../../../store/templatesStore";
import { fillComponentSlots, resolveComponentElements } from "../../../store/componentsStore";
import { __ } from "../../../i18n";

/** Tipos de widget que resuelve este modulo. */
export const layoutTypes: readonly ElementType[] = [
  ElementType.SECTION,
  ElementType.CONTAINER,
  ElementType.TEMPLATE,
  ElementType.COMPONENT,
  ElementType.DIVIDER,
  ElementType.SPACER,
];

export function renderLayoutWidget(ctx: WidgetRenderContext): React.ReactNode {
  const { RenderElement, activeElement, calcInsertIndex, components, depth, device, dragOverId, editingId, element, handleDragLeaveLocal, handleDragOverLocal, handleDropLocal, hasCopiedStyle, inlineStyle, onAddElement, onContextMenu, onCopyStyle, onDeleteElement, onDrop, onDuplicateElement, onMoveElement, onMoveElementTo, onPasteStyle, onSelectElement, onUpdateElement, readOnly, s, selectedIds, setDragOverId, setEditingId, templates, wpMetaSimulation } = ctx;

  switch (element.type) {
    case ElementType.SECTION: {
      const isGrid = s.columnsLayout && s.columnsLayout !== "1-col";
      const isFullWidth = s.contentWidth === "full_width";
      const wrapWidth = isFullWidth ? "100%" : (s.maxWidth || "1200px");
      const sectionMobile = element.style.responsive?.mobile || {};
      const hasSectionMobileLayout = ["columnsLayout", "flexDirection", "gap", "rowGap", "columnGap", "contentWidth", "maxWidth", "alignItems", "justifyContent", "alignContent", "flexWrap", "justifyItems"]
        .some((key) => (sectionMobile as Record<string, unknown>)[key] !== undefined);
      const isNarrow = device === "mobile" && !hasSectionMobileLayout;
      const gridStyle: React.CSSProperties = isGrid ? {
        display: "grid",
        gridTemplateColumns: isNarrow ? "1fr" : (s.columnsLayout === "2-col" ? "1fr 1fr" : s.columnsLayout === "3-col" ? "1fr 1fr 1fr" : s.columnsLayout === "4-col" ? "repeat(4, 1fr)" : s.columnsLayout === "sidebar-left" ? "1fr 2.5fr" : "2.5fr 1fr"),
        gap: isNarrow ? "16px" : (s.gap || "24px"),
        ...(s.rowGap && !isNarrow ? { rowGap: s.rowGap } : {}),
        ...(s.columnGap && !isNarrow ? { columnGap: s.columnGap } : {}),
        alignItems: s.alignItems || "stretch",
        justifyItems: (s.justifyItems as React.CSSProperties["justifyItems"]) || undefined,
      } : {
        display: "flex",
        flexDirection: (s.flexDirection as React.CSSProperties["flexDirection"]) || "column",
        justifyContent: s.justifyContent as React.CSSProperties["justifyContent"],
        alignItems: s.alignItems as React.CSSProperties["alignItems"],
        flexWrap: s.flexWrap as React.CSSProperties["flexWrap"],
        gap: s.gap || "24px",
        ...(s.rowGap ? { rowGap: s.rowGap } : {}),
        ...(s.columnGap ? { columnGap: s.columnGap } : {}),
      };
      const isRow = !isGrid && ((s.flexDirection || "column") === "row" || (s.flexDirection || "column") === "row-reverse");
      const SectionTag: React.ElementType = s.htmlTag || "section";

      const sectionContent = (
        <div
          className="vb-drop-container"
          style={{
            width: "100%",
            maxWidth: wrapWidth,
            margin: "0 auto",
            ...gridStyle,
            flex: 1,
            minHeight: 0,
            height: s.height || undefined,
            maxHeight: s.maxHeight || undefined,
            overflow: s.overflow !== "visible" ? s.overflow : undefined,
            alignContent: s.alignContent as any,
          }}
          onDragOver={handleDragOverLocal}
          onDragLeave={handleDragLeaveLocal}
          onDrop={handleDropLocal}
        >
          {element.children && element.children.length > 0 ? (
            element.children.map((child) => (
              <div key={child.id} style={isRow ? { flex: s.justifyContent ? "0 1 auto" : "1 1 0%", minWidth: 0, minHeight: 0 } as React.CSSProperties : undefined}>
                <RenderElement element={child} depth={depth + 1} activeElement={activeElement} selectedIds={selectedIds}
                  onSelectElement={onSelectElement} onUpdateElement={onUpdateElement} onDeleteElement={onDeleteElement}
                  onDuplicateElement={onDuplicateElement}
                  onMoveElement={onMoveElement} onMoveElementTo={onMoveElementTo} onContextMenu={onContextMenu} editingId={editingId} setEditingId={setEditingId}
                  wpMetaSimulation={wpMetaSimulation} dragOverId={dragOverId} setDragOverId={setDragOverId}
                  onDrop={onDrop} onAddElement={onAddElement} calcInsertIndex={calcInsertIndex}
                  onCopyStyle={onCopyStyle} onPasteStyle={onPasteStyle} hasCopiedStyle={hasCopiedStyle} device={device} readOnly={readOnly && !element.content.componentSlot} />
              </div>
            ))
          ) : (
            <div style={{ border: "2px dashed #cbd5e1", borderRadius: "12px", padding: "32px", textAlign: "center", color: "#94a3b8", minHeight: "80px", display: "flex", alignItems: "center", justifyContent: "center" }}
              onDragOver={handleDragOverLocal} onDragLeave={handleDragLeaveLocal} onDrop={handleDropLocal}>
              <div><div style={{ fontSize: "11px", fontWeight: 600 }}>{__("Suelta widgets aqui")}</div></div>
            </div>
          )}
        </div>
      );

      const divColor = s.shapeDividerColor || s.backgroundColor || "#ffffff";
      const dividerHeight = s.shapeDividerHeight || "60px";
      const svgWaves: Record<string, string> = {
        wave: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 120" preserveAspectRatio="none" style="display:block;width:100%;height:${dividerHeight}"><path d="M0,60 C200,0 400,120 600,60 C800,0 1000,120 1200,60 L1200,120 L0,120 Z" fill="${divColor}"/></svg>`,
        triangle: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 120" preserveAspectRatio="none" style="display:block;width:100%;height:${dividerHeight}"><polygon points="0,120 600,0 1200,120" fill="${divColor}"/></svg>`,
        curve: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 120" preserveAspectRatio="none" style="display:block;width:100%;height:${dividerHeight}"><path d="M0,120 C300,0 900,0 1200,120" fill="${divColor}"/></svg>`,
        tilt: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 120" preserveAspectRatio="none" style="display:block;width:100%;height:${dividerHeight}"><polygon points="0,0 1200,120 0,120" fill="${divColor}"/></svg>`,
        arrow: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 120" preserveAspectRatio="none" style="display:block;width:100%;height:${dividerHeight}"><polygon points="600,0 1200,120 0,120" fill="${divColor}"/></svg>`,
      };
      const sectionInlineStyle = {
        ...inlineStyle,
        width: "100%",
        maxWidth: "100%",
        pointerEvents: "auto",
        minHeight: s.minHeight || undefined,
        position: "relative",
        display: "flex",
        flexDirection: "column",
        overflow: s.overflow !== "visible" ? s.overflow : (s.shapeDividerTop || s.shapeDividerBottom ? "hidden" : undefined),
      } as React.CSSProperties;
      if (s.backgroundOverlay && s.backgroundOverlay !== "transparent") {
        sectionInlineStyle.boxShadow =
          s.boxShadow && s.boxShadow !== "none" ? s.boxShadow : undefined;
      }

      return (
        <SectionTag
          style={sectionInlineStyle}
          onDragOver={handleDragOverLocal}
          onDragLeave={handleDragLeaveLocal}
          onDrop={handleDropLocal}
        >
          {s.sectionLink ? <a href={s.sectionLink} target={s.sectionLinkTarget || "_self"} rel={s.sectionLinkTarget === "_blank" ? "noopener noreferrer" : undefined} style={{ position: "absolute", inset: 0, zIndex: 1, pointerEvents: "none" }} onClick={(e) => e.preventDefault()} /> : null}
          {s.backgroundVideo && <video src={s.backgroundVideo} poster={s.backgroundVideoFallback || undefined} autoPlay muted loop playsInline style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", zIndex: 0 }} />}
          {s.backgroundOverlay && s.backgroundOverlay !== "transparent" && (
            <div
              className="vb-section-overlay"
              style={{ position: "absolute", inset: 0, backgroundColor: s.backgroundOverlay, zIndex: 0, pointerEvents: "none" }}
            />
          )}
          <div style={{ position: "relative", zIndex: 1, display: "flex", flexDirection: "column", flex: 1, minHeight: 0 }}>
            <div className="vb-node-toolbar opacity-0 group-hover:opacity-100 transition-opacity" style={{ position: "absolute", top: "var(--vb-node-toolbar-top, -14px)", left: "50%", transform: "translateX(-50%)", zIndex: 10, display: "flex", alignItems: "center", gap: "2px", background: "#6366f1", borderRadius: "6px 6px 0 0", padding: "2px 8px" }}>
              <button onClick={(e) => { e.stopPropagation(); onAddElement(ElementType.SECTION, undefined, 0); }} className="text-white hover:text-indigo-200 cursor-pointer p-1.5" aria-label={__("Agregar seccion")}><Plus aria-hidden="true" className="w-3 h-3" /></button>
              <div className="cursor-grab active:cursor-grabbing p-0.5"><GripVertical aria-hidden="true" className="w-3.5 h-3.5 text-white" /></div>
              <button onClick={(e) => { e.stopPropagation(); onDeleteElement(element.id); }} className="text-white hover:text-red-300 cursor-pointer p-1.5" aria-label={__("Eliminar seccion")}><XIcon aria-hidden="true" className="w-3 h-3" /></button>
            </div>
            {s.shapeDividerTop && s.shapeDividerTop !== "none" && (
              <div style={{ marginBottom: "-1px" }} dangerouslySetInnerHTML={{ __html: svgWaves[s.shapeDividerTop] || "" }} />
            )}
            {sectionContent}
            {s.shapeDividerBottom && s.shapeDividerBottom !== "none" && (
              <div style={{ marginTop: "-1px", transform: "rotate(180deg)" }} dangerouslySetInnerHTML={{ __html: svgWaves[s.shapeDividerBottom] || "" }} />
            )}
          </div>
        </SectionTag>
      );
    }
    case ElementType.DIVIDER:
      return <div style={{ ...inlineStyle, borderWidth: undefined, borderStyle: undefined, borderColor: undefined } as React.CSSProperties}><hr style={{ border: "none", borderTop: `${s.borderWidth || "1px"} ${s.borderStyle || "solid"} ${s.borderColor || "#e2e8f0"}`, width: "100%", margin: 0 }} />{element.content.text && <div style={{ display: "flex", alignItems: "center", marginTop: "-10px" }}><span style={{ margin: "0 auto", padding: "0 12px", background: s.backgroundColor || "#fff", fontSize: "11px", color: s.textColor || "#94a3b8" }}>{element.content.text}</span></div>}</div>;
    case ElementType.SPACER:
      return <div style={{ ...inlineStyle, display: "flex", alignItems: "center", justifyContent: "center", border: "1px dashed #e2e8f0", borderRadius: "4px" } as React.CSSProperties}><span style={{ fontSize: "10px", color: "#94a3b8" }}>{s.height || "Auto"}</span></div>;
    case ElementType.CONTAINER: {
      const isGrid = !!s.columnsLayout && s.columnsLayout !== "1-col";
      const direction = s.flexDirection || "column";
      const isRow = !isGrid && (direction === "row" || direction === "row-reverse");
      const containerMobile = element.style.responsive?.mobile || {};
      const hasContainerMobileLayout = ["columnsLayout", "flexDirection", "gap", "rowGap", "columnGap", "contentWidth", "maxWidth", "alignItems", "justifyContent", "alignContent", "flexWrap", "justifyItems"]
        .some((key) => (containerMobile as Record<string, unknown>)[key] !== undefined);
      const isNarrow = device === "mobile" && !hasContainerMobileLayout;
      const isFullWidth = s.contentWidth === "full_width";
      const wrapWidth = isFullWidth ? "100%" : (s.maxWidth || s.width || "1200px");
      const gapStyle: React.CSSProperties = {
        gap: s.gap || (s.rowGap || s.columnGap ? undefined : "24px"),
        ...(s.rowGap ? { rowGap: s.rowGap } : {}),
        ...(s.columnGap ? { columnGap: s.columnGap } : {}),
      };
      const layoutStyle: React.CSSProperties = isGrid ? {
        display: "grid",
        gridTemplateColumns: isNarrow ? "1fr" : (s.columnsLayout === "2-col" ? "1fr 1fr" : s.columnsLayout === "3-col" ? "1fr 1fr 1fr" : s.columnsLayout === "4-col" ? "repeat(4, 1fr)" : s.columnsLayout === "sidebar-left" ? "1fr 2.5fr" : "2.5fr 1fr"),
        ...(isNarrow ? { gap: "16px" } : gapStyle),
        alignItems: s.alignItems || "stretch",
        justifyItems: (s.justifyItems as React.CSSProperties["justifyItems"]) || undefined,
        alignContent: s.alignContent as React.CSSProperties["alignContent"],
        minWidth: 0,
      } : {
        display: "flex",
        flexDirection: (isNarrow && isRow ? "column" : direction) as React.CSSProperties["flexDirection"],
        justifyContent: s.justifyContent as React.CSSProperties["justifyContent"],
        alignItems: s.alignItems as React.CSSProperties["alignItems"],
        flexWrap: (isNarrow ? "nowrap" : s.flexWrap) as React.CSSProperties["flexWrap"],
        alignContent: s.alignContent as React.CSSProperties["alignContent"],
        ...(isNarrow ? { gap: "16px" } : gapStyle),
        minWidth: 0,
      };
      const isEmpty = !element.children || element.children.length === 0;
      // En el frontend el min-height/height viven en el wrapper interior y
      // el elemento exterior solo aporta padding y fondo.
      const containerOuterStyle = {
        ...inlineStyle,
        width: "100%",
        maxWidth: "100%",
        minWidth: 0,
        minHeight: undefined,
        height: undefined,
        maxHeight: undefined,
        position: "relative",
        pointerEvents: "auto",
      } as React.CSSProperties;
      return (
        <div style={containerOuterStyle}>
          <div
            className="vb-drop-container"
            style={{
              width: "100%",
              maxWidth: wrapWidth,
              margin: "0 auto",
              ...layoutStyle,
              minHeight: s.minHeight || (isEmpty ? "80px" : undefined),
              height: s.height || undefined,
              maxHeight: s.maxHeight || undefined,
              boxSizing: "border-box",
            }}
            onDragOver={handleDragOverLocal}
            onDragLeave={handleDragLeaveLocal}
            onDrop={handleDropLocal}
          >
            {!isEmpty ? element.children!.map((child) => (
              <div key={child.id} style={isRow && !isNarrow ? { flex: s.justifyContent ? "0 1 auto" : "1 1 0%", minWidth: 0, minHeight: 0 } as React.CSSProperties : undefined}>
                <RenderElement element={child} depth={depth + 1} activeElement={activeElement} selectedIds={selectedIds}
                  onSelectElement={onSelectElement} onUpdateElement={onUpdateElement} onDeleteElement={onDeleteElement}
                  onDuplicateElement={onDuplicateElement}
                  onMoveElement={onMoveElement} onMoveElementTo={onMoveElementTo} onContextMenu={onContextMenu} editingId={editingId} setEditingId={setEditingId}
                  wpMetaSimulation={wpMetaSimulation} dragOverId={dragOverId} setDragOverId={setDragOverId}
                  onDrop={onDrop} onAddElement={onAddElement} calcInsertIndex={calcInsertIndex}
                  onCopyStyle={onCopyStyle} onPasteStyle={onPasteStyle} hasCopiedStyle={hasCopiedStyle} device={device} readOnly={readOnly && !element.content.componentSlot} />
              </div>
            )) : (
              <div style={{ padding: "24px", textAlign: "center", border: "2px dashed #cbd5e1", borderRadius: "8px", color: "#94a3b8", fontSize: "11px", width: "100%" }}>
                {__("Arrastra widgets aqui")}
              </div>
            )}
          </div>
        </div>
      );
    }
    case ElementType.TEMPLATE: {
      const linkedTemplate = templates.find((item) => item.id === element.content.templateId);
      const resolved = resolveTemplateElements(linkedTemplate);
      return (
        <div className="vb-template-body" style={{ width: "100%" }}>
          {!linkedTemplate && (
            <div style={{ padding: "20px", border: "2px dashed #f59e0b", borderRadius: "8px", color: "#b45309", fontSize: "11px", textAlign: "center" }}>
              Plantilla enlazada no encontrada (id: {element.content.templateId || "sin id"})
            </div>
          )}
          {resolved.map((child) => (
            <RenderElement
              key={child.id}
              element={child}
              depth={depth + 1}
              activeElement={activeElement} selectedIds={selectedIds}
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
              readOnly
            />
          ))}
        </div>
      );
    }
    case ElementType.COMPONENT: {
      const component = components.find((item) => item.id === element.content.componentId);
      const resolved = resolveComponentElements(component, element.content.componentOverrides);
      const filled = fillComponentSlots(resolved, element.children || []);
      const hasSlotFinder = (items: PageElement[]): boolean =>
        items.some(
          (child) =>
            !!child.content.componentSlot ||
            (child.children ? hasSlotFinder(child.children) : false),
        );
      const hasSlot = hasSlotFinder(resolved);
      const nested = (child: PageElement) => (
        <RenderElement
          key={child.id}
          element={child}
          depth={depth + 1}
          activeElement={activeElement} selectedIds={selectedIds}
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
          readOnly
        />
      );

      return (
        <div className="vb-component-body" style={{ width: "100%" }}>
          {!component && (
            <div style={{ padding: "20px", border: "2px dashed #f59e0b", borderRadius: "8px", color: "#b45309", fontSize: "11px", textAlign: "center" }}>
              Componente no encontrado (id: {element.content.componentId || "sin id"})
            </div>
          )}
          {component && resolved.length === 0 && (
            <div style={{ padding: "20px", border: "2px dashed #cbd5e1", borderRadius: "8px", color: "#94a3b8", fontSize: "11px", textAlign: "center" }}>
              {__("El componente esta vacio.")}
            </div>
          )}
          {filled.map((child) => nested(child))}
          {!hasSlot && element.children && element.children.length > 0 && (
            <div style={{ width: "100%" }}>
              {element.children.map((slotChild) => (
                <RenderElement
                  key={slotChild.id}
                  element={slotChild}
                  depth={depth + 1}
                  activeElement={activeElement} selectedIds={selectedIds}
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
                />
              ))}
            </div>
          )}
        </div>
      );
    }
  }

  return undefined;
}
