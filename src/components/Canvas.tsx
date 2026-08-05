import React, { useState, useCallback, useRef, memo } from "react";
import { Trash2, ArrowUp, ArrowDown, Copy, GripVertical, Box, Clipboard, ClipboardCheck, Save, Plus, XIcon, FolderOpen, Sparkles, LayoutGrid } from "lucide-react";
import { ElementType, PageElement } from "../types";
import { buildInlineStyle } from "../utils/styleBuilder";
import { sanitizeHTML } from "../utils/sanitize";
import { useSavedTemplates } from "./SavedTemplatesPanel";

interface CanvasProps {
  elements: PageElement[];
  activeElement: PageElement | null;
  onSelectElement: (el: PageElement | null) => void;
  onUpdateElement: (id: string, updated: Partial<PageElement>) => void;
  onDeleteElement: (id: string) => void;
  onDuplicateElement: (id: string) => void;
  onMoveElement: (id: string, direction: "up" | "down") => void;
  onMoveElementTo: (elementId: string, targetParentId: string | undefined, insertIndex: number) => void;
  device: "desktop" | "tablet" | "mobile";
  onClearAll: () => void;
  wpMetaSimulation: {
    site_title: string;
    post_title: string;
    post_author: string;
    post_date: string;
    post_excerpt: string;
    post_featured_image: string;
    post_categories: string;
    site_tagline: string;
    custom_meta: string;
    acf_text: string;
    acf_image: string;
    acf_url: string;
    woo_price: string;
    woo_title: string;
  };
  onAddSectionWithLayout: (layout: "1-col" | "2-col" | "3-col" | "4-col" | "sidebar-left" | "sidebar-right") => void;
  onAddElement: (type: ElementType, parentId?: string, insertIndex?: number) => void;
  onCopyStyle?: () => void;
  onPasteStyle?: () => void;
  hasCopiedStyle?: boolean;
}

function Canvas({
  elements,
  activeElement,
  onSelectElement,
  onUpdateElement,
  onDeleteElement,
  onDuplicateElement,
  onMoveElement,
  onMoveElementTo,
  onAddElement,
  onCopyStyle,
  onPasteStyle,
  hasCopiedStyle,
  device,
  onClearAll,
  wpMetaSimulation,
  onAddSectionWithLayout,
}: CanvasProps) {
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; element: PageElement } | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const canvasRef = useRef<HTMLDivElement>(null);

  const handleCanvasClick = useCallback((e: React.MouseEvent) => {
    if (e.target === e.currentTarget || (e.target as HTMLElement).id === "canvas-inner") {
      onSelectElement(null);
    }
    setContextMenu(null);
    setEditingId(null);
  }, [onSelectElement]);

  const handleContextMenu = useCallback((e: React.MouseEvent, el: PageElement) => {
    e.preventDefault();
    e.stopPropagation();
    setContextMenu({ x: e.clientX, y: e.clientY, element: el });
  }, []);

  const bps: Record<string, number> = typeof window !== "undefined" && (window as any).__velocita_breakpoints ? Object.fromEntries((window as any).__velocita_breakpoints.map((b: any) => [b.name, b.width])) : { tablet: 768, mobile: 480 };
  const deviceWidth = device === "desktop" ? "100%" : device === "tablet" ? (bps.tablet || 768) + "px" : (bps.mobile || 375) + "px";
  const deviceFrameClass = device === "desktop" ? "" : device === "tablet" || device === "mobile" ? "mx-auto border-x border-slate-300" : "mx-auto border-x border-slate-300 rounded-[2rem]";

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    // Auto-scroll when dragging near edges
    const canvas = document.getElementById("canvas-inner");
    if (canvas) {
      const rect = canvas.getBoundingClientRect();
      const scrollSpeed = 10;
      const edgeSize = 50;
      if (e.clientY < rect.top + edgeSize) canvas.scrollBy(0, -scrollSpeed);
      else if (e.clientY > rect.bottom - edgeSize) canvas.scrollBy(0, scrollSpeed);
    }
  }, []);

  const calcInsertIndex = useCallback((parentEl: HTMLElement, mouseX: number, mouseY: number): number => {
    const children = Array.from(parentEl.children);
    if (children.length === 0) return 0;
    const parentStyle = window.getComputedStyle(parentEl);
    const isRow = parentStyle.display.includes("flex") && (parentStyle.flexDirection === "row" || parentStyle.flexDirection === "row-reverse");
    const isGrid = parentStyle.display === "grid";
    const useHorizontal = isRow || isGrid;
    for (let i = 0; i < children.length; i++) {
      const rect = children[i].getBoundingClientRect();
      const mid = useHorizontal ? rect.left + rect.width / 2 : rect.top + rect.height / 2;
      const mousePos = useHorizontal ? mouseX : mouseY;
      if (mousePos < mid) return i;
    }
    return children.length;
  }, []);

  const handleDrop = useCallback((e: React.DragEvent, parentId?: string) => {
    e.preventDefault();
    const data = e.dataTransfer.getData("text/plain");
    if (!data) return;

    // Reorder existing element
    if (data.startsWith("reorder:")) {
      const elId = data.replace("reorder:", "");
      const container = (parentId
        ? (document.querySelector(`[data-el-id="${parentId}"] .vb-drop-container`) || document.getElementById("velocita-canvas-content"))
        : document.getElementById("velocita-canvas-content")) as HTMLElement | null;
      if (!container) return;
      const insertIndex = calcInsertIndex(container, e.clientX, e.clientY);
      onMoveElementTo(elId, parentId, insertIndex);
      return;
    }

    // Add new widget
    const type = data as ElementType;
    if (!Object.values(ElementType).includes(type)) return;

    const container = (parentId
      ? (document.querySelector(`[data-el-id="${parentId}"] .vb-drop-container`) || document.getElementById("velocita-canvas-content"))
      : document.getElementById("velocita-canvas-content")) as HTMLElement | null;

    const insertIndex = container ? calcInsertIndex(container, e.clientX, e.clientY) : undefined;

    onAddElement(type, parentId, insertIndex);
  }, [onAddElement, onMoveElementTo, calcInsertIndex]);

  return (
    <div
      className="flex-1 overflow-auto bg-slate-100 relative"
      onClick={handleCanvasClick}
      onDragOver={handleDragOver}
      onDrop={(e) => handleDrop(e)}
    >
      <div
        ref={canvasRef}
        id="canvas-inner"
        className={`min-h-full bg-white mx-auto transition-all duration-300 ${deviceFrameClass}`}
        style={{
          maxWidth: deviceWidth,
          boxShadow: device !== "desktop" ? "0 0 40px rgba(0,0,0,0.1)" : undefined,
        }}
        onClick={handleCanvasClick}
        onDragOver={handleDragOver}
        onDrop={(e) => handleDrop(e)}
      >
        <div id="velocita-canvas-content">
          {elements.length > 0 && elements.map((el) => (
            <RenderElement
              key={el.id}
              element={el}
                depth={0}
                activeElement={activeElement}
                onSelectElement={onSelectElement}
                onUpdateElement={onUpdateElement}
                onDeleteElement={onDeleteElement}
                onDuplicateElement={onDuplicateElement}
                onMoveElement={onMoveElement}
                onMoveElementTo={onMoveElementTo}
                onContextMenu={handleContextMenu}
                editingId={editingId}
                setEditingId={setEditingId}
                wpMetaSimulation={wpMetaSimulation}
                dragOverId={dragOverId}
                setDragOverId={setDragOverId}
                onDrop={handleDrop}
                onAddElement={onAddElement}
                calcInsertIndex={calcInsertIndex}
                onCopyStyle={onCopyStyle}
                onPasteStyle={onPasteStyle}
                hasCopiedStyle={hasCopiedStyle}
                device={device}
              />
            ))}
            <EmptyCanvas
              onAddElement={onAddElement}
              onAddSectionWithLayout={onAddSectionWithLayout}
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              compact
            />
          </div>
      </div>

      {contextMenu && (
        <ContextMenu x={contextMenu.x} y={contextMenu.y} element={contextMenu.element}
          onAction={(action) => {
            if (action === "delete") onDeleteElement(contextMenu.element.id);
            else if (action === "duplicate") {
              onDuplicateElement(contextMenu.element.id);
            } else if (action.startsWith("make_global:")) {
              const gid = action.replace("make_global:", "");
              if (gid !== "error") onUpdateElement(contextMenu.element.id, { globalId: gid });
            } else if (action === "edit") {
              onSelectElement(contextMenu.element);
              setEditingId(contextMenu.element.id);
            }
            setContextMenu(null);
          }}
          onClose={() => setContextMenu(null)}
        />
      )}
    </div>
  );
}

interface RenderElementProps {
  key?: string;
  element: PageElement;
  depth: number;
  activeElement: PageElement | null;
  onSelectElement: (el: PageElement) => void;
  onUpdateElement: (id: string, updated: Partial<PageElement>) => void;
  onDeleteElement: (id: string) => void;
  onDuplicateElement?: (id: string) => void;
  onMoveElement: (id: string, direction: "up" | "down") => void;
  onMoveElementTo: (elementId: string, targetParentId: string | undefined, insertIndex: number) => void;
  onContextMenu: (e: React.MouseEvent, el: PageElement) => void;
  editingId: string | null;
  setEditingId: (id: string | null) => void;
  wpMetaSimulation: any;
  dragOverId: string | null;
  setDragOverId: (id: string | null) => void;
  onDrop: (e: React.DragEvent, parentId?: string) => void;
  onAddElement: (type: ElementType, parentId?: string, insertIndex?: number) => void;
  calcInsertIndex: (parentEl: HTMLElement, mouseX: number, mouseY: number) => number;
  onCopyStyle?: () => void;
  onPasteStyle?: () => void;
  hasCopiedStyle?: boolean;
  device?: "desktop" | "tablet" | "mobile";
}

function RenderElement({
  element, depth, activeElement, onSelectElement, onUpdateElement, onDeleteElement, onDuplicateElement, onMoveElement, onMoveElementTo,
  onContextMenu, editingId, setEditingId, wpMetaSimulation, dragOverId, setDragOverId, onDrop, onAddElement, calcInsertIndex,
  onCopyStyle, onPasteStyle, hasCopiedStyle, device,
}: RenderElementProps) {
  const [isHovered, setIsHovered] = useState(false);
  const [carouselIndex, setCarouselIndex] = useState(0);
  const isActive = activeElement?.id === element.id;
  const isEditing = editingId === element.id;
  const s = element.style;
  const inlineStyle = buildInlineStyle(s);
  const isTextElement = element.type === ElementType.HEADING || element.type === ElementType.PARAGRAPH;
  const isDragOver = dragOverId === element.id;

  const handleClick = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    onSelectElement(element);
  }, [element, onSelectElement]);

  const handleDoubleClick = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    if (isTextElement) { setEditingId(element.id); onSelectElement(element); }
  }, [element, isTextElement, onSelectElement, setEditingId]);

  const handleDragOverLocal = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = "move";
    setDragOverId(element.id);
  }, [element.id, setDragOverId]);

  const handleDragLeaveLocal = useCallback(() => {
    setDragOverId(null);
  }, [setDragOverId]);

  const handleDropLocal = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOverId(null);
    onDrop(e, element.id);
  }, [element.id, setDragOverId, onDrop]);

  const handleDropWrapper = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOverId(null);
    const data = e.dataTransfer.getData("text/plain");
    if (!data) return;

    const target = e.currentTarget as HTMLElement;
    const container = (target.parentElement?.closest(".vb-drop-container")
      || document.getElementById("velocita-canvas-content")) as HTMLElement | null;
    if (!container) { const t = data as ElementType; if (Object.values(ElementType).includes(t)) onAddElement(t); return; }

    const owner = container.closest("[data-el-id]") as HTMLElement | null;
    const parentId = owner?.getAttribute("data-el-id") || undefined;
    const insertIndex = calcInsertIndex(container, e.clientX, e.clientY);

    if (data.startsWith("reorder:")) {
      const elId = data.replace("reorder:", "");
      onMoveElementTo(elId, parentId, insertIndex);
      return;
    }
    const dragType = data as ElementType;
    if (!Object.values(ElementType).includes(dragType)) return;
    onAddElement(dragType, parentId, insertIndex);
  }, [setDragOverId, onAddElement, calcInsertIndex, onMoveElementTo]);

  const handleDragStart = useCallback((e: React.DragEvent) => {
    e.dataTransfer.setData("text/plain", `reorder:${element.id}`);
    e.dataTransfer.effectAllowed = "all";
    setDragOverId(null);
  }, [element.id]);

  const resolveText = (text?: string): string => {
    if (!text) return "";
    if (element.dynamicBinding?.enabled) {
      const field = element.dynamicBinding.fieldKey;
      const val = field === "site_title" ? wpMetaSimulation.site_title
        : field === "site_tagline" ? wpMetaSimulation.site_tagline
        : field === "post_title" ? wpMetaSimulation.post_title
        : field === "post_author" ? wpMetaSimulation.post_author
        : field === "post_date" ? wpMetaSimulation.post_date
        : field === "post_excerpt" ? wpMetaSimulation.post_excerpt
        : field === "post_featured_image" ? wpMetaSimulation.post_featured_image
        : field === "post_categories" ? wpMetaSimulation.post_categories
        : field === "current_year" ? new Date().getFullYear().toString()
        : field === "acf_text" ? wpMetaSimulation.acf_text
        : field === "acf_image" ? wpMetaSimulation.acf_image
        : field === "acf_url" ? wpMetaSimulation.acf_url
        : field === "woo_price" ? wpMetaSimulation.woo_price
        : field === "woo_title" ? wpMetaSimulation.woo_title
        : wpMetaSimulation.custom_meta;
      return val || element.dynamicBinding.fallbackValue || text;
    }
    return text;
  };

  const resolveUrl = (url?: string): string => {
    if (element.dynamicBinding?.enabled) {
      const field = element.dynamicBinding.fieldKey;
      if (field === "post_featured_image") return wpMetaSimulation.post_featured_image || url || "";
      if (field === "acf_image") return wpMetaSimulation.acf_image || url || "";
      if (field === "acf_url") return wpMetaSimulation.acf_url || url || "";
    }
    return url || "";
  };

  const handleBlur = useCallback((e: React.FocusEvent<HTMLElement>) => {
    const newText = e.currentTarget.textContent || "";
    onUpdateElement(element.id, { content: { ...element.content, text: newText } });
    setEditingId(null);
  }, [element, onUpdateElement, setEditingId]);

  const renderContent = () => {
    switch (element.type) {
      case ElementType.SECTION: {
        const isGrid = s.columnsLayout && s.columnsLayout !== "1-col";
        const isFullWidth = s.contentWidth === "full_width";
        const wrapWidth = isFullWidth ? "100%" : (s.maxWidth || "1200px");
        const gridStyle: React.CSSProperties = isGrid ? {
          display: "grid",
          gridTemplateColumns: (device && device !== "desktop") ? "1fr" : (s.columnsLayout === "2-col" ? "1fr 1fr" : s.columnsLayout === "3-col" ? "1fr 1fr 1fr" : s.columnsLayout === "4-col" ? "repeat(4, 1fr)" : s.columnsLayout === "sidebar-left" ? "1fr 2.5fr" : "2.5fr 1fr"),
          gap: (device && device !== "desktop") ? "16px" : (s.gap || "24px"),
          alignItems: s.alignItems || "stretch",
        } : {
          display: "flex",
          flexDirection: (s.flexDirection as React.CSSProperties["flexDirection"]) || "column",
          justifyContent: s.justifyContent as React.CSSProperties["justifyContent"],
          alignItems: s.alignItems as React.CSSProperties["alignItems"],
          flexWrap: s.flexWrap as React.CSSProperties["flexWrap"],
          gap: s.gap || "24px",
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
              minHeight: s.minHeight || undefined,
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
                <div key={child.id} style={isRow ? { flex: "1 1 0%", minWidth: 0, minHeight: 0 } as React.CSSProperties : undefined}>
                  <RenderElement element={child} depth={depth + 1} activeElement={activeElement}
                    onSelectElement={onSelectElement} onUpdateElement={onUpdateElement} onDeleteElement={onDeleteElement}
                    onDuplicateElement={onDuplicateElement}
                    onMoveElement={onMoveElement} onMoveElementTo={onMoveElementTo} onContextMenu={onContextMenu} editingId={editingId} setEditingId={setEditingId}
                    wpMetaSimulation={wpMetaSimulation} dragOverId={dragOverId} setDragOverId={setDragOverId}
                    onDrop={onDrop} onAddElement={onAddElement} calcInsertIndex={calcInsertIndex}
                    onCopyStyle={onCopyStyle} onPasteStyle={onPasteStyle} hasCopiedStyle={hasCopiedStyle} />
                </div>
              ))
            ) : (
              <div style={{ border: "2px dashed #cbd5e1", borderRadius: "12px", padding: "32px", textAlign: "center", color: "#94a3b8", minHeight: "80px", display: "flex", alignItems: "center", justifyContent: "center" }}
                onDragOver={handleDragOverLocal} onDragLeave={handleDragLeaveLocal} onDrop={handleDropLocal}>
                <div><div style={{ fontSize: "11px", fontWeight: 600 }}>Suelta widgets aqui</div></div>
              </div>
            )}
          </div>
        );

        const divColor = s.shapeDividerColor || s.backgroundColor || "#ffffff";
        const svgWaves: Record<string, string> = {
          wave: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 120" preserveAspectRatio="none" style="display:block;width:100%;height:60px"><path d="M0,60 C200,0 400,120 600,60 C800,0 1000,120 1200,60 L1200,120 L0,120 Z" fill="${divColor}"/></svg>`,
          triangle: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 120" preserveAspectRatio="none" style="display:block;width:100%;height:60px"><polygon points="0,120 600,0 1200,120" fill="${divColor}"/></svg>`,
          curve: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 120" preserveAspectRatio="none" style="display:block;width:100%;height:60px"><path d="M0,120 C300,0 900,0 1200,120" fill="${divColor}"/></svg>`,
          tilt: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 120" preserveAspectRatio="none" style="display:block;width:100%;height:60px"><polygon points="0,0 1200,120 0,120" fill="${divColor}"/></svg>`,
          arrow: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 120" preserveAspectRatio="none" style="display:block;width:100%;height:60px"><polygon points="600,0 1200,120 0,120" fill="${divColor}"/></svg>`,
        };

        return (
          <SectionTag
            style={{ ...inlineStyle, width: "100%", maxWidth: "100%", pointerEvents: "auto", minHeight: s.minHeight || undefined, position: "relative", overflow: s.overflow !== "visible" ? s.overflow : (s.shapeDividerTop || s.shapeDividerBottom ? "hidden" : undefined) } as React.CSSProperties}
            onDragOver={handleDragOverLocal}
            onDragLeave={handleDragLeaveLocal}
            onDrop={handleDropLocal}
          >
            {s.sectionLink ? <a href={s.sectionLink} style={{ position: "absolute", inset: 0, zIndex: 1, pointerEvents: "none" }} onClick={(e) => e.preventDefault()} /> : null}
            {s.backgroundVideo && <video src={s.backgroundVideo} autoPlay muted loop playsInline style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", zIndex: 0 }} />}
            <div style={{ position: "relative", zIndex: 1 }}>
              <div className="opacity-0 group-hover:opacity-100 transition-opacity" style={{ position: "absolute", top: "-14px", left: "50%", transform: "translateX(-50%)", zIndex: 10, display: "flex", alignItems: "center", gap: "2px", background: "#6366f1", borderRadius: "6px 6px 0 0", padding: "2px 8px" }}>
                <button onClick={(e) => { e.stopPropagation(); onAddElement(ElementType.SECTION, undefined, 0); }} className="text-white hover:text-indigo-200 cursor-pointer p-0.5"><Plus className="w-3 h-3" /></button>
                <div className="cursor-grab active:cursor-grabbing p-0.5"><GripVertical className="w-3.5 h-3.5 text-white" /></div>
                <button onClick={(e) => { e.stopPropagation(); onDeleteElement(element.id); }} className="text-white hover:text-red-300 cursor-pointer p-0.5"><XIcon className="w-3 h-3" /></button>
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
      case ElementType.HEADING: {
        const displayText = resolveText(element.content.text);
        const HTag = (s.htmlTag || "h2") as React.ElementType;
        if (isEditing) return <HTag contentEditable suppressContentEditableWarning onBlur={handleBlur} style={{ ...inlineStyle, outline: "none", cursor: "text", minWidth: "60px" } as React.CSSProperties} dangerouslySetInnerHTML={{ __html: sanitizeHTML(displayText) }} />;
        return <HTag style={{ ...inlineStyle, cursor: "pointer", columnCount: s.columnCount } as React.CSSProperties} dangerouslySetInnerHTML={{ __html: sanitizeHTML(displayText || "Encabezado") }} />;
      }
      case ElementType.PARAGRAPH: {
        const displayText = resolveText(element.content.text);
        if (isEditing) return <p contentEditable suppressContentEditableWarning onBlur={handleBlur} style={{ ...inlineStyle, outline: "none", cursor: "text", minWidth: "60px" } as React.CSSProperties} dangerouslySetInnerHTML={{ __html: sanitizeHTML(displayText) }} />;
        return <p style={{ ...inlineStyle, cursor: "pointer", columnCount: s.columnCount } as React.CSSProperties} dangerouslySetInnerHTML={{ __html: sanitizeHTML(displayText || "Lorem ipsum dolor sit amet.") }} />;
      }
      case ElementType.BUTTON:
        return <div style={{ ...inlineStyle, textAlign: s.textAlign || "center" } as React.CSSProperties}><a href={element.content.linkUrl || "#"} target={s.linkTarget || "_self"} style={{ ...inlineStyle, display: "inline-block", cursor: "pointer", textDecoration: s.textDecoration || "none" }} onClick={(e) => e.preventDefault()}>{element.content.label || "Boton"}</a></div>;
      case ElementType.IMAGE:
        return <div style={{ ...inlineStyle, textAlign: s.textAlign || "center" } as React.CSSProperties}><img src={element.content.url || "https://images.unsplash.com/photo-1486312338219-ce68d2c6f44d?w=800"} alt={element.content.alt || "Velocita optimized image"} loading="lazy" referrerPolicy="no-referrer" style={{ objectFit: s.objectFit || "cover", width: s.width || "100%", height: s.height || "auto", maxHeight: "400px", borderRadius: s.borderRadius || "12px" }} /></div>;
      case ElementType.STAT_CARD:
        return <div style={{ ...inlineStyle, display: "flex", flexDirection: "column", alignItems: "center" } as React.CSSProperties}><span style={{ fontSize: "12px", textTransform: "uppercase", letterSpacing: "0.05em", opacity: 0.6, marginBottom: "4px" }}>{resolveText(element.content.text) || "Metrica"}</span><span style={{ fontSize: s.fontSize || "36px", fontWeight: s.fontWeight || "900" }}>{element.content.statValue || "0"}<span style={{ color: "#10b981", marginLeft: "4px" }}>{element.content.statSuffix || ""}</span></span></div>;
      case ElementType.POST_LIST:
        return <div style={{ ...inlineStyle, maxWidth: s.maxWidth || "900px" } as React.CSSProperties}>{[{ title: "Como optimizar el TTFB en WordPress al 100%", date: "18 de Julio, 2026" }, { title: "La guia definitiva de bloques semanticos nativos", date: "14 de Julio, 2026" }, { title: "Por que deberias desinstalar plugins pesados", date: "08 de Julio, 2026" }].map((post, i) => <div key={i} style={{ borderBottom: "1px solid #e2e8f0", padding: "12px 0" }}><a href="#" style={{ fontWeight: 700, fontSize: "18px", color: s.textColor || "#1e293b", textDecoration: "none", display: "block" }} onClick={(e) => e.preventDefault()}>{post.title}</a><time style={{ fontSize: "12px", color: "#94a3b8", marginTop: "4px", display: "block" }}>{post.date} &bull; por Velocita Core</time></div>)}</div>;
      case ElementType.HTML_BLOCK:
        return <div style={inlineStyle as React.CSSProperties}><div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "4px 8px", backgroundColor: "rgba(0,0,0,0.3)", borderRadius: "6px 6px 0 0", fontSize: "10px", color: "#34d399", fontFamily: "monospace" }}><span>HTML</span></div><div dangerouslySetInnerHTML={{ __html: sanitizeHTML(element.content.html || "<div class='p-4 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-lg'>Estilo ultra rapido</div>") }} /></div>;
      case ElementType.SITE_LOGO:
        return <div style={{ ...inlineStyle, display: "flex", alignItems: "center" } as React.CSSProperties}>{element.content.url ? <img src={element.content.url} alt={element.content.alt || "Logo"} style={{ maxWidth: "100%", height: "auto", objectFit: s.objectFit || "contain" as any }} /> : <span style={{ color: "#94a3b8", fontSize: "12px" }}>Site Logo</span>}</div>;
      case ElementType.DIVIDER:
        return <div style={inlineStyle as React.CSSProperties}><hr style={{ border: "none", borderTop: `${s.borderWidth || "1px"} ${s.borderStyle || "solid"} ${s.borderColor || "#e2e8f0"}`, width: "100%", margin: 0 }} />{element.content.text && <div style={{ display: "flex", alignItems: "center", marginTop: "-10px" }}><span style={{ margin: "0 auto", padding: "0 12px", background: s.backgroundColor || "#fff", fontSize: "11px", color: s.textColor || "#94a3b8" }}>{element.content.text}</span></div>}</div>;
      case ElementType.SPACER:
        return <div style={{ ...inlineStyle, display: "flex", alignItems: "center", justifyContent: "center", border: "1px dashed #e2e8f0", borderRadius: "4px" } as React.CSSProperties}><span style={{ fontSize: "10px", color: "#94a3b8" }}>{s.height || "Auto"}</span></div>;
      case ElementType.VIDEO:
        return <div style={{ ...inlineStyle, textAlign: s.textAlign || "center" } as React.CSSProperties}>{element.content.url ? <div style={{ position: "relative", paddingBottom: "56.25%", height: 0, overflow: "hidden", borderRadius: s.borderRadius || "12px" }}><video src={element.content.url} controls style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%", borderRadius: s.borderRadius || "12px" }} /></div> : <div style={{ background: "#f1f5f9", borderRadius: "12px", padding: "40px", textAlign: "center", color: "#94a3b8", fontSize: "12px" }}>Video URL no proporcionada</div>}</div>;
      case ElementType.ICON_BOX:
        return <div style={{ ...inlineStyle, display: "flex", flexDirection: "column", alignItems: s.textAlign === "center" ? "center" : s.textAlign === "right" ? "flex-end" : "flex-start" } as React.CSSProperties}><div style={{ width: "48px", height: "48px", borderRadius: "12px", backgroundColor: "#6366f1", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: "16px", fontSize: "24px", color: "#fff" }}><Box className="w-6 h-6" /></div><h3 style={{ fontSize: "20px", fontWeight: "700", margin: 0, marginBottom: "8px", color: s.textColor || "#1e293b" }}>{element.content.text || "Titulo"}</h3><p style={{ fontSize: "14px", color: "#64748b", margin: 0, lineHeight: "1.6" }}>{element.content.subtext || "Descripcion del servicio o caracteristica."}</p></div>;
      case ElementType.TESTIMONIAL:
        return <div style={{ ...inlineStyle, display: "flex", flexDirection: "column" } as React.CSSProperties}><div style={{ fontSize: "32px", color: "#818cf8", lineHeight: "1", marginBottom: "8px", opacity: 0.6 }}>"</div><p style={{ fontSize: s.fontSize || "16px", lineHeight: "1.7", color: s.textColor || "#475569", margin: 0, marginBottom: "16px", fontStyle: "italic" }}>{element.content.text || "Excelente servicio, altamente recomendado."}</p><div style={{ display: "flex", alignItems: "center", marginTop: "auto" }}>{element.content.url ? <img src={element.content.url} alt="" style={{ width: "40px", height: "40px", borderRadius: "50%", objectFit: "cover", marginRight: "12px" }} /> : <div style={{ width: "40px", height: "40px", borderRadius: "50%", backgroundColor: "#e2e8f0", marginRight: "12px" }} />}<div><div style={{ fontSize: "14px", fontWeight: "600", color: s.textColor || "#1e293b" }}>{element.content.subtext || "Cliente"}</div></div></div></div>;
      case ElementType.COUNTER:
        return <div style={{ ...inlineStyle, display: "flex", flexDirection: "column", alignItems: "center" } as React.CSSProperties}><span style={{ fontSize: s.fontSize || "48px", fontWeight: s.fontWeight || "900", color: s.textColor || "#0f172a", lineHeight: "1" }}>{element.content.statValue || "0"}<span style={{ fontSize: "24px", color: "#6366f1", marginLeft: "2px" }}>{element.content.statSuffix || ""}</span></span><span style={{ fontSize: "14px", color: "#64748b", marginTop: "8px" }}>{element.content.text || "Clientes"}</span></div>;
      case ElementType.ACCORDION:
        return <div style={inlineStyle as React.CSSProperties}><div style={{ border: "1px solid #e2e8f0", borderRadius: "8px", overflow: "hidden" }}><div style={{ padding: "12px 16px", background: "#f8fafc", cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center" }}><span style={{ fontSize: "14px", fontWeight: "600" }}>{element.content.text || "Titulo del acordeon"}</span><span style={{ fontSize: "12px" }}>&#9660;</span></div><div style={{ padding: "12px 16px", borderTop: "1px solid #e2e8f0", fontSize: "13px", color: "#475569", lineHeight: "1.6" }}>{element.content.subtext || "Contenido del acordeon desplegable."}</div></div></div>;
      case ElementType.TABS:
        return <div style={inlineStyle as React.CSSProperties}><div style={{ display: "flex", borderBottom: "1px solid #e2e8f0", gap: "0", flexWrap: "wrap" }}>{["Tab 1", "Tab 2", "Tab 3"].map((t, i) => <div key={i} style={{ padding: "8px 16px", fontSize: "13px", fontWeight: i === 0 ? "600" : "400", color: i === 0 ? "#6366f1" : "#64748b", borderBottom: i === 0 ? "2px solid #6366f1" : "2px solid transparent", cursor: "pointer", whiteSpace: "nowrap" }}>{t}</div>)}</div><div style={{ padding: "16px", fontSize: "13px", color: "#475569", lineHeight: "1.6" }}>{element.content.text || "Contenido de la pestana activa."}</div></div>;
      case ElementType.PROGRESS_BAR:
        return <div style={inlineStyle as React.CSSProperties}><div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px", fontSize: "12px", color: "#475569" }}><span>{element.content.text || "Habilidad"}</span><span>{element.content.statValue || "75"}%</span></div><div style={{ width: "100%", height: "8px", background: "#e2e8f0", borderRadius: "4px", overflow: "hidden" }}><div style={{ width: `${element.content.statValue || "75"}%`, height: "100%", background: "linear-gradient(90deg, #6366f1, #10b981)", borderRadius: "4px", transition: "width 0.5s ease" }} /></div></div>;
      case ElementType.ALERT:
        return <div style={{ ...inlineStyle, display: "flex", alignItems: "flex-start" } as React.CSSProperties}><div style={{ width: "20px", height: "20px", borderRadius: "50%", backgroundColor: "#3b82f6", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "10px", fontWeight: "700", marginRight: "12px", flexShrink: 0, marginTop: "1px" }}>i</div><div><div style={{ fontSize: "14px", fontWeight: "600", marginBottom: "4px" }}>{element.content.text || "Informacion importante"}</div><div style={{ fontSize: "12px", opacity: 0.7 }}>{element.content.subtext || "Detalles adicionales del mensaje."}</div></div></div>;
      case ElementType.PRICE_TABLE:
        return <div style={inlineStyle as React.CSSProperties}><div style={{ fontSize: "14px", fontWeight: "600", color: "#6366f1", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "8px" }}>{element.content.text || "Plan Basico"}</div><div style={{ fontSize: "48px", fontWeight: "900", marginBottom: "4px" }}><span style={{ fontSize: "20px" }}>{element.content.statSuffix || "$"}</span>{element.content.statValue || "29"}<span style={{ fontSize: "14px", color: "#94a3b8", fontWeight: "400" }}>/mes</span></div><div style={{ fontSize: "13px", color: "#64748b", lineHeight: "1.8", marginTop: "16px", borderTop: "1px solid #e2e8f0", paddingTop: "16px" }}>{element.content.subtext || "Incluye todas las caracteristicas basicas."}</div><button style={{ marginTop: "16px", width: "100%", padding: "10px", background: "#6366f1", color: "#fff", border: "none", borderRadius: "8px", fontSize: "13px", fontWeight: "600", cursor: "pointer" }}>Empezar</button></div>;
      case ElementType.FLIP_BOX:
        return <div style={inlineStyle as React.CSSProperties}><div style={{ fontSize: "16px", fontWeight: "700", marginBottom: "8px" }}>{element.content.text || "Texto Frontal"}</div><div style={{ fontSize: "13px", opacity: 0.9 }}>{element.content.subtext || "Texto trasero al hacer hover."}</div></div>;
      case ElementType.STAR_RATING:
        return <div style={inlineStyle as React.CSSProperties}>{"★".repeat(parseInt(element.content.statValue || "5")).padEnd(5, "☆").split("").map((s, i) => <span key={i} style={{ color: i < parseInt(element.content.statValue || "5") ? "#fbbf24" : "#d1d5db" }}>{s}</span>)}</div>;
      case ElementType.SHARING_BUTTONS:
        return <div style={{ ...inlineStyle, display: "flex", justifyContent: "center", gap: "8px", flexWrap: "wrap" } as React.CSSProperties}>{[{ l: "FB", c: "#1877f2" }, { l: "TW", c: "#1da1f2" }, { l: "IN", c: "#0a66c2" }, { l: "WA", c: "#25d366" }].map((b) => <span key={b.l} style={{ width: "36px", height: "36px", borderRadius: "50%", backgroundColor: b.c, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "11px", fontWeight: "700", cursor: "pointer" }}>{b.l}</span>)}</div>;
      case ElementType.MENU_ANCHOR:
        return <div style={{ ...inlineStyle, display: "flex", alignItems: "center", justifyContent: "center", border: "1px dashed #818cf8", borderRadius: "4px", minHeight: "4px" } as React.CSSProperties}><span style={{ fontSize: "9px", color: "#818cf8", fontWeight: "600", padding: "2px 6px" }}>{element.content.text ? "#" + element.content.text : "Anchor"}</span></div>;
      case ElementType.GOOGLE_MAPS:
        return <div style={{ ...inlineStyle, display: "flex", alignItems: "center", justifyContent: "center", backgroundColor: "#f1f5f9" } as React.CSSProperties}><span style={{ color: "#94a3b8", fontSize: "14px" }}>{element.content.url ? "Mapa" : "Ingresa la URL del mapa"}</span></div>;
      case ElementType.CTA:
        return <div style={inlineStyle as React.CSSProperties}><h2 style={{ fontSize: "28px", fontWeight: "800", margin: "0 0 12px 0", color: s.textColor || "#fff" }}>{element.content.text || "Llamado a la accion"}</h2><p style={{ fontSize: "16px", opacity: 0.9, margin: "0 0 24px 0", lineHeight: "1.6" }}>{element.content.subtext || "Texto descriptivo del CTA."}</p><a href={element.content.linkUrl || "#"} style={{ display: "inline-block", padding: "12px 28px", backgroundColor: "#ffffff", color: "#6366f1", borderRadius: "8px", fontWeight: "700", fontSize: "14px", textDecoration: "none", cursor: "pointer" }} onClick={(e) => e.preventDefault()}>{element.content.label || "Empezar ahora"}</a></div>;
      case ElementType.TEAM_MEMBER:
        return <div style={inlineStyle as React.CSSProperties}><div style={{ width: "80px", height: "80px", borderRadius: "50%", overflow: "hidden", margin: "0 auto 16px", backgroundColor: "#e2e8f0" }}>{element.content.url ? <img src={element.content.url} alt={element.content.alt || ""} style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", color: "#94a3b8", fontSize: "24px" }}>👤</div>}</div><h3 style={{ fontSize: "16px", fontWeight: "700", margin: "0 0 4px 0" }}>{element.content.text || "Nombre"}</h3><p style={{ fontSize: "13px", color: "#64748b", margin: 0 }}>{element.content.subtext || "Cargo"}</p></div>;
      case ElementType.COUNTDOWN:
        return <div style={inlineStyle as React.CSSProperties}><div style={{ display: "flex", justifyContent: "center", gap: "16px" }}>{["Dias", "Horas", "Min", "Seg"].map((label, i) => <div key={i} style={{ textAlign: "center" }}><div style={{ width: "48px", height: "48px", borderRadius: "8px", backgroundColor: "rgba(255,255,255,0.1)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "20px", fontWeight: "900" }}>{["00", "00", "00", "00"][i]}</div><span style={{ display: "block", marginTop: "4px", fontSize: "10px", opacity: 0.7, textTransform: "uppercase" }}>{label}</span></div>)}</div></div>;
      case ElementType.SOCIAL_ICONS:
        return <div style={{ ...inlineStyle, display: "flex", justifyContent: "center", gap: "12px", flexWrap: "wrap" } as React.CSSProperties}>{[{ l: "FB", c: "#1877f2" }, { l: "IG", c: "#e4405f" }, { l: "TW", c: "#1da1f2" }, { l: "YT", c: "#ff0000" }, { l: "LI", c: "#0a66c2" }, { l: "GH", c: "#333333" }].map((b) => <a key={b.l} href="#" style={{ width: "40px", height: "40px", borderRadius: "50%", backgroundColor: b.c, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "12px", fontWeight: "700", textDecoration: "none", cursor: "pointer" }} onClick={(e) => e.preventDefault()}>{b.l}</a>)}</div>;
      case ElementType.AUDIO:
        return <div style={inlineStyle as React.CSSProperties}>{element.content.url ? <audio src={element.content.url} controls style={{ width: "100%", borderRadius: s.borderRadius || "8px" }} /> : <div style={{ backgroundColor: "#f1f5f9", borderRadius: "8px", padding: "24px", textAlign: "center", color: "#94a3b8", fontSize: "12px" }}>URL de audio no proporcionada</div>}</div>;
      case ElementType.GALLERY:
        const images = (element.content.text || "https://images.unsplash.com/photo-1,https://images.unsplash.com/photo-2,https://images.unsplash.com/photo-3").split(",");
        return <div style={{ ...inlineStyle, display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: s.gap || "12px" } as React.CSSProperties}>{images.map((url, i) => <div key={i} style={{ borderRadius: s.borderRadius || "8px", overflow: "hidden", aspectRatio: "4/3", backgroundColor: "#e2e8f0" }}><img src={url.trim() || "https://images.unsplash.com/photo-1486312338219-ce68d2c6f44d?w=400"} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} loading="lazy" /></div>)}</div>;
      case ElementType.CAROUSEL: {
        const slides = element.children || [];
        const currentIndex = Math.min(carouselIndex, Math.max(0, slides.length - 1));
        return (
          <div style={{ ...inlineStyle, position: "relative", overflow: "hidden", minHeight: "200px" } as React.CSSProperties}>
            {slides.length > 0 ? (
              <>
                <div style={{ display: "flex", transition: "transform 0.3s ease", transform: `translateX(-${currentIndex * 100}%)` }}>
                  {slides.map((slide, i) => (
                    <div key={slide.id} style={{ minWidth: "100%", flexShrink: 0 }}>
                      <RenderElement element={slide} depth={depth + 1} activeElement={activeElement}
                        onSelectElement={onSelectElement} onUpdateElement={onUpdateElement} onDeleteElement={onDeleteElement}
                        onDuplicateElement={onDuplicateElement}
                        onMoveElement={onMoveElement} onMoveElementTo={onMoveElementTo} onContextMenu={onContextMenu} editingId={editingId} setEditingId={setEditingId}
                        wpMetaSimulation={wpMetaSimulation} dragOverId={dragOverId} setDragOverId={setDragOverId}
                        onDrop={onDrop} onAddElement={onAddElement} calcInsertIndex={calcInsertIndex}
                    onCopyStyle={onCopyStyle} onPasteStyle={onPasteStyle} hasCopiedStyle={hasCopiedStyle} device={device} />
                    </div>
                  ))}
                </div>
                {slides.length > 1 && (
                  <>
                    <button onClick={(e) => { e.stopPropagation(); setCarouselIndex((i) => (i - 1 + slides.length) % slides.length); }}
                      style={{ position: "absolute", left: "8px", top: "50%", transform: "translateY(-50%)", width: "32px", height: "32px", borderRadius: "50%", backgroundColor: "rgba(0,0,0,0.4)", color: "#fff", border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "14px", zIndex: 10 }}>‹</button>
                    <button onClick={(e) => { e.stopPropagation(); setCarouselIndex((i) => (i + 1) % slides.length); }}
                      style={{ position: "absolute", right: "8px", top: "50%", transform: "translateY(-50%)", width: "32px", height: "32px", borderRadius: "50%", backgroundColor: "rgba(0,0,0,0.4)", color: "#fff", border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "14px", zIndex: 10 }}>›</button>
                    <div style={{ position: "absolute", bottom: "8px", left: "50%", transform: "translateX(-50%)", display: "flex", gap: "6px", zIndex: 10 }}>
                      {slides.map((_, i) => (
                        <button key={i} onClick={(e) => { e.stopPropagation(); setCarouselIndex(i); }}
                          style={{ width: "8px", height: "8px", borderRadius: "50%", backgroundColor: i === currentIndex ? "#6366f1" : "rgba(255,255,255,0.6)", border: "none", cursor: "pointer", padding: 0, transition: "background 0.2s" }} />
                      ))}
                    </div>
                  </>
                )}
              </>
            ) : (
              <div style={{ padding: "40px", textAlign: "center", border: "2px dashed #cbd5e1", borderRadius: "12px", minHeight: "150px", display: "flex", alignItems: "center", justifyContent: "center", color: "#94a3b8", fontSize: "12px" }}>
                Agrega elementos dentro del carrusel desde el panel de estructura. Arrastra widgets aqui.
              </div>
            )}
          </div>
        );
      }
      case ElementType.IMAGE_SLIDER:
        return <div style={{ ...inlineStyle, position: "relative", overflow: "hidden", borderRadius: s.borderRadius || "12px" } as React.CSSProperties}><img src={element.content.url || "https://images.unsplash.com/photo-1486312338219-ce68d2c6f44d?w=800"} alt={element.content.alt || "Slider"} style={{ width: "100%", height: "auto", display: "block" }} /><div style={{ position: "absolute", bottom: "12px", left: "50%", transform: "translateX(-50%)", display: "flex", gap: "6px" }}>{[1, 2, 3].map((_, i) => <div key={i} style={{ width: "8px", height: "8px", borderRadius: "50%", backgroundColor: i === 0 ? "#fff" : "rgba(255,255,255,0.4)", border: "none" }} />)}</div></div>;
      case ElementType.FORM:
        return <div style={inlineStyle as React.CSSProperties}><div style={{ marginBottom: "16px" }}><h3 style={{ fontSize: "20px", fontWeight: "700", margin: "0 0 8px 0" }}>{element.content.text || "Formulario"}</h3>{element.content.subtext && <p style={{ fontSize: "13px", color: "#64748b", margin: 0 }}>{element.content.subtext}</p>}</div>{["Nombre", "Email", "Telefono", "Mensaje"].map((label, i) => <div key={i} style={{ marginBottom: "12px" }}><label style={{ fontSize: "12px", fontWeight: "600", display: "block", marginBottom: "4px", color: "#475569" }}>{label}{i < 3 && <span style={{ color: "#ef4444" }}>*</span>}</label>{i < 3 ? <input type={i === 1 ? "email" : i === 2 ? "tel" : "text"} style={{ width: "100%", padding: "8px 12px", border: "1px solid #e2e8f0", borderRadius: "6px", fontSize: "13px", boxSizing: "border-box" }} disabled /> : <textarea style={{ width: "100%", padding: "8px 12px", border: "1px solid #e2e8f0", borderRadius: "6px", fontSize: "13px", boxSizing: "border-box", minHeight: "80px", resize: "vertical" }} disabled />}</div>)}<button style={{ width: "100%", padding: "10px", backgroundColor: "#6366f1", color: "#fff", border: "none", borderRadius: "8px", fontSize: "14px", fontWeight: "600", cursor: "pointer" }}>{element.content.label || "Enviar"}</button><div style={{ fontSize: "11px", color: "#94a3b8", marginTop: "8px", textAlign: "center" }}>Webhook: {element.content.webhookUrl ? "Configurado" : "No"} | Email: {element.content.emailTo || "Admin"} | Pasos: {element.content.steps || 1}</div></div>;
      case ElementType.LOGIN:
        return <div style={inlineStyle as React.CSSProperties}><h3 style={{ fontSize: "20px", fontWeight: "700", margin: "0 0 4px 0" }}>{element.content.text || "Iniciar Sesion"}</h3><p style={{ fontSize: "13px", color: "#64748b", margin: "0 0 20px 0" }}>{element.content.subtext || "Accede a tu cuenta"}</p>{["Usuario", "Contraseña"].map((label, i) => <div key={i} style={{ marginBottom: "12px" }}><label style={{ fontSize: "12px", fontWeight: "600", display: "block", marginBottom: "4px", color: "#475569" }}>{label}</label><input type={i === 0 ? "text" : "password"} style={{ width: "100%", padding: "10px 12px", border: "1px solid #e2e8f0", borderRadius: "8px", fontSize: "13px", boxSizing: "border-box" }} disabled /></div>)}<button style={{ width: "100%", padding: "10px", backgroundColor: "#6366f1", color: "#fff", border: "none", borderRadius: "8px", fontSize: "14px", fontWeight: "600", cursor: "pointer" }}>Entrar</button></div>;
      case ElementType.TABLE_WIDGET:
        const headers = ["Columna 1", "Columna 2", "Columna 3", "Columna 4"];
        const rows = [["Dato 1", "Dato 2", "Dato 3", "Dato 4"], ["Dato 5", "Dato 6", "Dato 7", "Dato 8"]];
        return <div style={{ ...inlineStyle, overflowX: "auto" } as React.CSSProperties}><table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}><thead><tr style={{ backgroundColor: "#f8fafc" }}>{headers.map((h, i) => <th key={i} style={{ padding: "10px 16px", textAlign: "left", fontWeight: "700", color: "#475569", borderBottom: "2px solid #e2e8f0" }}>{h}</th>)}</tr></thead><tbody>{rows.map((row, ri) => <tr key={ri} style={{ borderBottom: "1px solid #f1f5f9" }}>{row.map((cell, ci) => <td key={ci} style={{ padding: "10px 16px", color: "#334155" }}>{cell}</td>)}</tr>)}</tbody></table></div>;
      case ElementType.BLOCKQUOTE:
        return <div style={{ ...inlineStyle, display: "flex", alignItems: "flex-start" } as React.CSSProperties}><div style={{ width: "4px", borderRadius: "2px", backgroundColor: "#6366f1", marginRight: "16px", alignSelf: "stretch", flexShrink: 0 }} /><div><p style={{ fontSize: s.fontSize || "16px", lineHeight: "1.8", color: s.textColor || "#334155", margin: "0 0 12px 0", fontStyle: "italic" }}>{element.content.text || "La innovacion distingue a los lideres de los seguidores."}</p><p style={{ fontSize: "13px", color: "#6366f1", fontWeight: "600", margin: 0 }}>— {element.content.subtext || "Steve Jobs"}</p></div></div>;
      case ElementType.SEARCH:
        return <div style={inlineStyle as React.CSSProperties}><div style={{ display: "flex", alignItems: "center", border: "1px solid #e2e8f0", borderRadius: "8px", overflow: "hidden" }}><input type="text" placeholder={element.content.text || "Buscar..."} style={{ flex: 1, padding: "10px 16px", border: "none", fontSize: "14px", outline: "none", minWidth: 0 }} disabled /><button style={{ padding: "10px 20px", backgroundColor: "#6366f1", color: "#fff", border: "none", fontSize: "14px", fontWeight: "600", cursor: "pointer", whiteSpace: "nowrap" }}>Buscar</button></div></div>;
      case ElementType.BREADCRUMBS:
        const crumbs = ["Inicio", "Categoria", element.content.text || "Pagina actual"];
        return <div style={inlineStyle as React.CSSProperties}>{crumbs.map((c, i) => <span key={i}><a href="#" style={{ color: i < crumbs.length - 1 ? "#6366f1" : "#475569", textDecoration: "none", fontWeight: i < crumbs.length - 1 ? "400" : "600" }} onClick={(e) => e.preventDefault()}>{c}</a>{i < crumbs.length - 1 && <span style={{ color: "#94a3b8", margin: "0 8px" }}>/</span>}</span>)}</div>;
      case ElementType.SCROLL_TOP:
        return <div style={inlineStyle as React.CSSProperties}><button style={{ width: "44px", height: "44px", borderRadius: "50%", backgroundColor: "#6366f1", color: "#fff", border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "20px", boxShadow: "0 4px 12px rgba(99,102,241,0.3)" }} onClick={(e) => e.preventDefault()}>↑</button></div>;
      case ElementType.WHATSAPP:
        return <div style={inlineStyle as React.CSSProperties}><a href={element.content.linkUrl || "#"} style={{ width: "56px", height: "56px", borderRadius: "50%", backgroundColor: "#25d366", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "28px", textDecoration: "none", boxShadow: "0 4px 12px rgba(37,211,102,0.3)", cursor: "pointer" }} onClick={(e) => e.preventDefault()}><span dangerouslySetInnerHTML={{ __html: "💬" }} /></a></div>;
      case ElementType.NEWSLETTER:
        return <div style={inlineStyle as React.CSSProperties}><h3 style={{ fontSize: "22px", fontWeight: "800", margin: "0 0 8px 0" }}>{element.content.text || "Suscribete"}</h3><p style={{ fontSize: "14px", opacity: 0.9, margin: "0 0 20px 0", lineHeight: "1.5" }}>{element.content.subtext || "Recibe las ultimas noticias."}</p><div style={{ display: "flex", alignItems: "center", maxWidth: "400px", margin: "0 auto" }}><input type="email" placeholder="tu@email.com" style={{ flex: 1, padding: "10px 16px", border: "2px solid rgba(255,255,255,0.3)", borderRadius: "8px 0 0 8px", fontSize: "14px", outline: "none", backgroundColor: "rgba(255,255,255,0.1)", color: "#fff", minWidth: 0 }} disabled /><button style={{ padding: "10px 20px", backgroundColor: "#10b981", color: "#fff", border: "none", borderRadius: "0 8px 8px 0", fontSize: "14px", fontWeight: "600", cursor: "pointer", whiteSpace: "nowrap" }}>Suscribir</button></div></div>;
      case ElementType.PRODUCT_GRID:
        return <div style={{ ...inlineStyle, display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: "24px" } as React.CSSProperties}>{[1, 2, 3, 4].map((i) => <div key={i} style={{ background: "#fff", borderRadius: "8px", overflow: "hidden", border: "1px solid #e2e8f0" }}><div style={{ height: "180px", background: "#f1f5f9", display: "flex", alignItems: "center", justifyContent: "center", color: "#94a3b8", fontSize: "12px" }}>Producto {i}</div><div style={{ padding: "16px" }}><h3 style={{ fontSize: "14px", fontWeight: "600", margin: "0 0 8px 0" }}>Producto {i}</h3><span style={{ fontSize: "16px", fontWeight: "700", color: "#6366f1" }}>$29.99</span></div></div>)}</div>;
      case ElementType.ADD_TO_CART:
        return <div style={inlineStyle as React.CSSProperties}><button style={{ display: "inline-block", padding: "12px 24px", backgroundColor: "#6366f1", color: "#fff", border: "none", borderRadius: "8px", fontSize: "14px", fontWeight: "600", cursor: "pointer" }}>Añadir al carrito</button><span style={{ display: "block", marginTop: "4px", fontSize: "10px", color: "#94a3b8" }}>Selecciona un producto en la pestaña Contenido</span></div>;
      case ElementType.WC_PRODUCT_TITLE:
        return <h1 style={{ ...inlineStyle, fontSize: s.fontSize || "28px", fontWeight: s.fontWeight || "800", color: s.textColor || "#0f172a", margin: "0 0 12px 0" } as React.CSSProperties}>{resolveText(element.content.text) || "Camiseta Premium Velocita"}</h1>;
      case ElementType.WC_PRODUCT_PRICE:
        return <div style={{ ...inlineStyle, fontSize: s.fontSize || "24px", fontWeight: "700", color: s.textColor || "#4f46e5", display: "flex", alignItems: "center", gap: "8px" } as React.CSSProperties}><span style={{ textDecoration: "line-through", color: "#94a3b8", fontSize: "16px", fontWeight: "400" }}>$49.99</span><span>$29.99</span></div>;
      case ElementType.WC_PRODUCT_RATING:
        return <div style={{ ...inlineStyle, display: "flex", alignItems: "center", gap: "6px", fontSize: "14px" } as React.CSSProperties}><span style={{ color: "#fbbf24" }}>★★★★★</span><span style={{ color: "#64748b", fontSize: "12px" }}>(12 valoraciones de clientes)</span></div>;
      case ElementType.WC_PRODUCT_DESCRIPTION:
        return <div style={{ ...inlineStyle, fontSize: s.fontSize || "14px", color: s.textColor || "#475569", lineHeight: "1.7" } as React.CSSProperties}>{element.content.text || "Camiseta deportiva ultra ligera confeccionada en algodón orgánico de alta densidad. Diseñada para ofrecer máxima respirabilidad y confort durante todo el día."}</div>;
      case ElementType.WC_PRODUCT_GALLERY:
        return (
          <div style={{ ...inlineStyle, width: "100%" } as React.CSSProperties}>
            <div style={{ width: "100%", height: "360px", background: "#f8fafc", borderRadius: "12px", border: "1px solid #e2e8f0", overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: "12px" }}>
              <img src="https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800" alt="Producto Principal" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            </div>
            <div style={{ display: "flex", gap: "8px" }}>
              {[1, 2, 3, 4].map((i) => (
                <div key={i} style={{ width: "64px", height: "64px", borderRadius: "8px", border: i === 1 ? "2px solid #4f46e5" : "1px solid #e2e8f0", overflow: "hidden", background: "#f1f5f9" }}>
                  <img src={`https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=200`} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                </div>
              ))}
            </div>
          </div>
        );
      case ElementType.WC_PRODUCT_ADD_TO_CART:
        return (
          <div style={{ ...inlineStyle, display: "flex", flexDirection: "column", gap: "12px", background: "#f8fafc", padding: "16px", borderRadius: "12px", border: "1px solid #e2e8f0" } as React.CSSProperties}>
            <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
              <label style={{ fontSize: "11px", fontWeight: 700, color: "#475569", textTransform: "uppercase" }}>Talla</label>
              <select style={{ padding: "8px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "13px", background: "#fff" }}><option>M — Mediano</option><option>S — Pequeño</option><option>L — Grande</option></select>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <div style={{ display: "flex", alignItems: "center", border: "1px solid #cbd5e1", borderRadius: "6px", overflow: "hidden", background: "#fff" }}>
                <button style={{ padding: "8px 12px", border: "none", background: "#f1f5f9", cursor: "pointer" }}>-</button>
                <input type="text" defaultValue="1" style={{ width: "36px", textAlign: "center", border: "none", fontSize: "13px" }} />
                <button style={{ padding: "8px 12px", border: "none", background: "#f1f5f9", cursor: "pointer" }}>+</button>
              </div>
              <button style={{ flex: 1, padding: "12px 24px", background: s.backgroundColor || "#4f46e5", color: s.textColor || "#fff", border: "none", borderRadius: "8px", fontWeight: "700", cursor: "pointer", fontSize: "14px" }}>
                Añadir al carrito
              </button>
            </div>
          </div>
        );
      case ElementType.WC_PRODUCT_META:
        return (
          <div style={{ ...inlineStyle, fontSize: "12px", color: "#64748b", display: "flex", flexDirection: "column", gap: "4px", borderTop: "1px solid #e2e8f0", paddingTop: "12px" } as React.CSSProperties}>
            <div><strong style={{ color: "#334155" }}>SKU:</strong> VEL-2026-PROD</div>
            <div><strong style={{ color: "#334155" }}>Categoría:</strong> <span style={{ color: "#4f46e5" }}>Ropa Deportiva</span></div>
            <div><strong style={{ color: "#334155" }}>Etiquetas:</strong> Premium, Algodón, Verano</div>
          </div>
        );
      case ElementType.WC_PRODUCT_TABS:
        return (
          <div style={{ ...inlineStyle, border: "1px solid #e2e8f0", borderRadius: "12px", overflow: "hidden" } as React.CSSProperties}>
            <div style={{ display: "flex", background: "#f8fafc", borderBottom: "1px solid #e2e8f0" }}>
              <button style={{ padding: "12px 20px", border: "none", background: "#fff", borderBottom: "2px solid #4f46e5", fontWeight: "700", color: "#4f46e5", cursor: "pointer", fontSize: "13px" }}>Descripción</button>
              <button style={{ padding: "12px 20px", border: "none", background: "transparent", color: "#64748b", cursor: "pointer", fontSize: "13px" }}>Información adicional</button>
              <button style={{ padding: "12px 20px", border: "none", background: "transparent", color: "#64748b", cursor: "pointer", fontSize: "13px" }}>Reseñas (12)</button>
            </div>
            <div style={{ padding: "20px", fontSize: "13px", color: "#475569", lineHeight: "1.7" }}>
              Detalles extendidos del producto de WooCommerce. Incluye especificaciones técnicas, materiales de confección e instrucciones de lavado.
            </div>
          </div>
        );
      case ElementType.WC_RELATED_PRODUCTS:
        return (
          <div style={{ ...inlineStyle, width: "100%" } as React.CSSProperties}>
            <h3 style={{ fontSize: "18px", fontWeight: "700", color: "#0f172a", marginBottom: "16px" }}>Productos Relacionados</h3>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "16px" }}>
              {[1, 2, 3, 4].map((i) => (
                <div key={i} style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: "8px", padding: "12px" }}>
                  <div style={{ height: "120px", background: "#f1f5f9", borderRadius: "6px", marginBottom: "8px" }} />
                  <div style={{ fontSize: "12px", fontWeight: "600", color: "#1e293b" }}>Producto Relacionado {i}</div>
                  <div style={{ fontSize: "13px", fontWeight: "700", color: "#4f46e5", marginTop: "4px" }}>$19.99</div>
                </div>
              ))}
            </div>
          </div>
        );
      case ElementType.WC_BREADCRUMBS:
        return (
          <div style={{ ...inlineStyle, fontSize: "12px", color: "#64748b", display: "flex", gap: "6px", alignItems: "center" } as React.CSSProperties}>
            <span>Inicio</span><span>/</span><span>Tienda</span><span>/</span><span>Ropa</span><span>/</span><span style={{ color: "#0f172a", fontWeight: "600" }}>Camiseta Premium</span>
          </div>
        );
      case ElementType.WC_CART_PAGE:
        return (
          <div style={{ ...inlineStyle, display: "grid", gridTemplateColumns: "2fr 1fr", gap: "24px", width: "100%" } as React.CSSProperties}>
            <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: "12px", padding: "20px" }}>
              <h3 style={{ fontSize: "16px", fontWeight: "700", marginBottom: "16px" }}>Carrito de Compras (2 productos)</h3>
              <table style={{ width: "100%", fontSize: "13px", textAlign: "left", borderCollapse: "collapse" }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid #e2e8f0", color: "#64748b" }}>
                    <th style={{ paddingBottom: "8px" }}>Producto</th>
                    <th style={{ paddingBottom: "8px" }}>Precio</th>
                    <th style={{ paddingBottom: "8px" }}>Cantidad</th>
                    <th style={{ paddingBottom: "8px" }}>Subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  <tr style={{ borderBottom: "1px solid #f1f5f9" }}>
                    <td style={{ padding: "12px 0", fontWeight: "600" }}>Camiseta Premium Velocita</td>
                    <td>$29.99</td>
                    <td>1</td>
                    <td style={{ fontWeight: "700" }}>$29.99</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "12px", padding: "20px", display: "flex", flexDirection: "column", gap: "12px" }}>
              <h3 style={{ fontSize: "16px", fontWeight: "700" }}>Totales del Carrito</h3>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px" }}><span>Subtotal</span><span>$29.99</span></div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "15px", fontWeight: "800", color: "#4f46e5", borderTop: "1px solid #cbd5e1", paddingTop: "8px" }}><span>Total</span><span>$29.99</span></div>
              <button style={{ padding: "12px", background: "#4f46e5", color: "#fff", border: "none", borderRadius: "8px", fontWeight: "700", cursor: "pointer", fontSize: "13px", marginTop: "8px" }}>Finalizar Compra</button>
            </div>
          </div>
        );
      case ElementType.WC_CHECKOUT_PAGE:
        return (
          <div style={{ ...inlineStyle, display: "grid", gridTemplateColumns: "1.2fr 1fr", gap: "24px", width: "100%" } as React.CSSProperties}>
            <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: "12px", padding: "20px", display: "flex", flexDirection: "column", gap: "12px" }}>
              <h3 style={{ fontSize: "16px", fontWeight: "700" }}>Detalles de Facturación</h3>
              <input type="text" placeholder="Nombre completo" style={{ padding: "10px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "13px" }} />
              <input type="email" placeholder="Correo electrónico" style={{ padding: "10px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "13px" }} />
              <input type="text" placeholder="Dirección de envío" style={{ padding: "10px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "13px" }} />
            </div>
            <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "12px", padding: "20px", display: "flex", flexDirection: "column", gap: "12px" }}>
              <h3 style={{ fontSize: "16px", fontWeight: "700" }}>Tu Pedido</h3>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px" }}><span>Camiseta Premium x1</span><span>$29.99</span></div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "15px", fontWeight: "800", color: "#4f46e5", borderTop: "1px solid #cbd5e1", paddingTop: "8px" }}><span>Total</span><span>$29.99</span></div>
              <button style={{ padding: "12px", background: "#10b981", color: "#fff", border: "none", borderRadius: "8px", fontWeight: "700", cursor: "pointer", fontSize: "14px", marginTop: "8px" }}>Realizar el pedido</button>
            </div>
          </div>
        );
      case ElementType.WC_MINI_CART:
        return (
          <div style={{ ...inlineStyle, display: "inline-flex", alignItems: "center", gap: "8px", position: "relative" } as React.CSSProperties}>
            <button style={{ display: "inline-flex", alignItems: "center", gap: "8px", padding: "8px 14px", backgroundColor: s.backgroundColor || "#1e293b", color: s.textColor || "#ffffff", border: "none", borderRadius: s.borderRadius || "8px", fontWeight: "600", fontSize: "13px", cursor: "pointer", position: "relative" }}>
              <span>🛍️</span>
              {element.content.showSubtotal !== false && <span style={{ fontWeight: "700" }}>$29.99</span>}
              {element.content.showBadge !== false && (
                <span style={{ position: "absolute", top: "-6px", right: "-6px", backgroundColor: "#ef4444", color: "#ffffff", borderRadius: "9999px", width: "18px", height: "18px", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "10px", fontWeight: "800" }}>
                  2
                </span>
              )}
            </button>
          </div>
        );
      case ElementType.POPUP:
        return <div style={{ ...inlineStyle, position: "relative", border: "2px dashed #818cf8", minHeight: "150px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" } as React.CSSProperties}>
          <span style={{ fontSize: "10px", color: "#818cf8", fontWeight: "600", textTransform: "uppercase", marginBottom: "4px" }}>Popup — Vista previa</span>
          <span style={{ fontSize: "11px", color: "#64748b" }}>{element.content.text || "Contenido del popup"}</span>
          {element.children && element.children.length > 0 && <div style={{ marginTop: "8px", width: "100%" }}>{element.children.map((child) => <RenderElement key={child.id} element={child} depth={depth + 1} activeElement={activeElement} onSelectElement={onSelectElement} onUpdateElement={onUpdateElement} onDeleteElement={onDeleteElement} onDuplicateElement={onDuplicateElement} onMoveElement={onMoveElement} onMoveElementTo={onMoveElementTo} onContextMenu={onContextMenu} editingId={editingId} setEditingId={setEditingId} wpMetaSimulation={wpMetaSimulation} dragOverId={dragOverId} setDragOverId={setDragOverId} onDrop={onDrop} onAddElement={onAddElement} calcInsertIndex={calcInsertIndex} onCopyStyle={onCopyStyle} onPasteStyle={onPasteStyle} hasCopiedStyle={hasCopiedStyle} />)}</div>}
          <div style={{ position: "absolute", top: "8px", right: "12px", fontSize: "18px", color: "#94a3b8", cursor: "pointer" }}>&times;</div>
        </div>;
      case ElementType.LOOP_GRID: {
        const columns = element.content.loopColumns || "3";
        const gap = element.content.loopGap || "20px";
        const limit = Math.min(Math.max(element.content.queryLimit || 3, 1), 6);
        const repeatCount = Math.max(limit, 1);

        const gridStyle: React.CSSProperties = {
          ...inlineStyle,
          display: "grid",
          gridTemplateColumns: `repeat(${columns}, 1fr)`,
          gap: gap,
          width: "100%",
          position: "relative",
          pointerEvents: "auto",
        };

        const hasChildren = element.children && element.children.length > 0;

        return (
          <div style={{ width: "100%" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "8px", padding: "4px 8px", background: "rgba(99, 102, 241, 0.08)", borderRadius: "6px", border: "1px solid rgba(99, 102, 241, 0.2)" }}>
              <span style={{ fontSize: "10px", fontWeight: "700", color: "#4f46e5", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                Loop Grid — {element.content.queryPostType || "post"} ({repeatCount} items)
              </span>
              <span style={{ fontSize: "9px", color: "#64748b" }}>
                Paginación: {element.content.paginationType || "none"}
              </span>
            </div>
            
            <div
              style={gridStyle}
              onDragOver={handleDragOverLocal}
              onDragLeave={handleDragLeaveLocal}
              onDrop={handleDropLocal}
            >
              {hasChildren ? (
                Array.from({ length: repeatCount }).map((_, itemIndex) => (
                  <div
                    key={`loop-item-${itemIndex}`}
                    style={{
                      position: "relative",
                      opacity: itemIndex === 0 ? 1 : 0.85,
                      border: itemIndex === 0 ? "1px dashed rgba(99, 102, 241, 0.5)" : "1px solid transparent",
                      borderRadius: "12px",
                      padding: "4px",
                    }}
                  >
                    {itemIndex === 0 && (
                      <span
                        style={{
                          position: "absolute",
                          top: "-8px",
                          right: "8px",
                          fontSize: "8px",
                          fontWeight: 800,
                          backgroundColor: "#4f46e5",
                          color: "#ffffff",
                          padding: "1px 6px",
                          borderRadius: "4px",
                          zIndex: 10,
                          textTransform: "uppercase",
                        }}
                      >
                        Item 1 (Plantilla Base)
                      </span>
                    )}

                    {element.children!.map((child) => (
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
                      />
                    ))}
                  </div>
                ))
              ) : (
                <div style={{ gridColumn: "1 / -1", padding: "32px", textAlign: "center", border: "2px dashed #cbd5e1", borderRadius: "12px", color: "#94a3b8", fontSize: "12px" }}>
                  Arrastra elementos aquí para construir la plantilla (Skin) de cada ítem del Loop
                </div>
              )}
            </div>

            {element.content.paginationType === "load_more" && (
              <div style={{ textAlign: "center", marginTop: "16px" }}>
                <button style={{ padding: "8px 20px", background: "#f1f5f9", border: "1px solid #cbd5e1", borderRadius: "8px", fontSize: "12px", fontWeight: "600", color: "#475569", cursor: "pointer" }}>
                  Cargar más entradas (AJAX Simulación)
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
      case ElementType.CONTAINER: {
        const isGrid = s.columnsLayout && s.columnsLayout !== "1-col";
        const gs: React.CSSProperties = isGrid ? {
          display: "grid",
          gridTemplateColumns: s.columnsLayout === "2-col" ? "1fr 1fr" : s.columnsLayout === "3-col" ? "1fr 1fr 1fr" : s.columnsLayout === "4-col" ? "repeat(4, 1fr)" : s.columnsLayout === "sidebar-left" ? "1fr 2.5fr" : "2.5fr 1fr",
          gap: s.gap || "24px", alignItems: s.alignItems || "stretch",
        } : {
          display: "flex",
          flexDirection: (s.flexDirection as any) || "column", justifyContent: s.justifyContent as any, alignItems: s.alignItems as any, flexWrap: s.flexWrap as any, gap: s.gap || "24px",
        };
        return (
          <div style={{ ...inlineStyle, ...gs, position: "relative", pointerEvents: "auto" } as React.CSSProperties}
            onDragOver={handleDragOverLocal} onDragLeave={handleDragLeaveLocal} onDrop={handleDropLocal}>
            {element.children && element.children.length > 0 ? element.children.map((child) => (
              <div key={child.id} style={((s.flexDirection || "column") === "row") ? { flex: "1 1 0%", minWidth: 0, minHeight: 0 } as React.CSSProperties : undefined}>
                <RenderElement element={child} depth={depth + 1} activeElement={activeElement}
                  onSelectElement={onSelectElement} onUpdateElement={onUpdateElement} onDeleteElement={onDeleteElement}
                  onDuplicateElement={onDuplicateElement}
                  onMoveElement={onMoveElement} onMoveElementTo={onMoveElementTo} onContextMenu={onContextMenu} editingId={editingId} setEditingId={setEditingId}
                  wpMetaSimulation={wpMetaSimulation} dragOverId={dragOverId} setDragOverId={setDragOverId}
                  onDrop={onDrop} onAddElement={onAddElement} calcInsertIndex={calcInsertIndex}
                  onCopyStyle={onCopyStyle} onPasteStyle={onPasteStyle} hasCopiedStyle={hasCopiedStyle} device={device} />
              </div>
            )) : <div style={{ padding: "24px", textAlign: "center", border: "2px dashed #cbd5e1", borderRadius: "8px", color: "#94a3b8", fontSize: "11px" }}>Arrastra widgets aqui</div>}
          </div>
        );
      }
      default:
        return <div>Tipo desconocido</div>;
    }
  };

  return (
    <div
      data-el-id={element.id}
      onClick={handleClick}
      onDoubleClick={handleDoubleClick}
      onContextMenu={(e) => onContextMenu(e, element)}
      draggable
      onDragStart={handleDragStart}
      onDragOver={handleDragOverLocal}
      onDragLeave={handleDragLeaveLocal}
      onDrop={element.type === ElementType.SECTION || element.type === ElementType.CAROUSEL || element.type === ElementType.CONTAINER ? handleDropLocal : handleDropWrapper}
      className="group relative"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      style={{
        position: "relative",
        pointerEvents: "auto",
        minWidth: "0",
        maxWidth: "100%",
        overflowWrap: "anywhere",
        wordBreak: "break-word",
        minHeight: element.type === ElementType.SECTION ? "80px" : undefined,
        transition: "outline 0.1s ease, box-shadow 0.15s ease",
        outline: isDragOver ? "2px solid #6366f1" : (isHovered && !isActive) ? "1px solid #818cf8" : undefined,
        outlineOffset: "2px",
        boxShadow: isActive ? "0 0 0 2px #6366f1, 0 0 0 4px rgba(99,102,241,0.2)" : isDragOver ? "0 0 20px rgba(99,102,241,0.3)" : undefined,
        cursor: "pointer",
      }}
    >
      <div className="absolute -left-6 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity z-10 cursor-grab active:cursor-grabbing" style={{ pointerEvents: "auto" }}>
        <GripVertical className="w-4 h-4 text-slate-300" />
      </div>

      {renderContent()}

      {isActive && (
        <div className="absolute -top-7 right-0 flex items-center bg-white border border-slate-200 rounded-lg shadow-md px-1 py-0.5 space-x-0.5 opacity-0 group-hover:opacity-100 transition-opacity z-20" style={{ pointerEvents: "auto" }}>
          <button onClick={(e) => { e.stopPropagation(); onMoveElement(element.id, "up"); }} className="p-1 rounded hover:bg-slate-100 text-slate-500 cursor-pointer"><ArrowUp className="w-3 h-3" /></button>
          <button onClick={(e) => { e.stopPropagation(); onMoveElement(element.id, "down"); }} className="p-1 rounded hover:bg-slate-100 text-slate-500 cursor-pointer"><ArrowDown className="w-3 h-3" /></button>
          <button onClick={(e) => { e.stopPropagation(); const clone = JSON.parse(JSON.stringify(element)); clone.id = `el-${crypto.randomUUID().replace(/-/g, "").substring(0, 12)}`; onUpdateElement(element.id, { children: [...(element.children || []), clone] }); }} className="p-1 rounded hover:bg-slate-100 text-slate-500 cursor-pointer"><Copy className="w-3 h-3" /></button>
          {onCopyStyle && <button onClick={(e) => { e.stopPropagation(); onCopyStyle(); }} className="p-1 rounded hover:bg-indigo-100 text-indigo-500 cursor-pointer" title="Copiar estilos (Ctrl+Shift+C)"><Clipboard className="w-3 h-3" /></button>}
          {onPasteStyle && hasCopiedStyle && <button onClick={(e) => { e.stopPropagation(); onPasteStyle(); }} className="p-1 rounded hover:bg-indigo-100 text-indigo-500 cursor-pointer" title="Pegar estilos (Ctrl+Shift+V)"><ClipboardCheck className="w-3 h-3" /></button>}
          <button onClick={(e) => { e.stopPropagation(); onDeleteElement(element.id); }} className="p-1 rounded hover:bg-red-100 text-red-500 cursor-pointer"><Trash2 className="w-3 h-3" /></button>
        </div>
      )}

      <div className={`absolute -top-5 left-0 text-white text-[8px] font-medium px-2 py-0.5 rounded-t-md z-20 uppercase tracking-wider transition-opacity ${isActive ? "bg-indigo-500 opacity-100" : "bg-slate-600 opacity-0 group-hover:opacity-100"}`} style={{ pointerEvents: "none" }}>
        {element.type.replace(/_/g, " ")}
      </div>
      {s.hiddenOn && s.hiddenOn !== "none" && (
        <div className={`absolute -top-5 right-0 text-white text-[7px] font-medium px-1.5 py-0.5 rounded-t-md z-20 uppercase transition-opacity ${isActive ? "bg-amber-500 opacity-100" : "bg-amber-600 opacity-0 group-hover:opacity-100"}`} style={{ pointerEvents: "none" }}>
          {s.hiddenOn === "desktop" ? "Oculto Desk" : s.hiddenOn === "tablet" ? "Oculto Tab" : s.hiddenOn === "mobile" ? "Oculto Mob" : s.hiddenOn === "tablet-mobile" ? "Oculto Tab+Mob" : s.hiddenOn}
        </div>
      )}
      {element.globalId && (
        <div className={`absolute -top-5 right-16 text-white text-[7px] font-medium px-1.5 py-0.5 rounded-t-md z-20 uppercase transition-opacity ${isActive ? "bg-emerald-500 opacity-100" : "bg-emerald-600 opacity-0 group-hover:opacity-100"}`} style={{ pointerEvents: "none" }}>
          Global
        </div>
      )}
      {(s.motionSticky || s.motionParallax || s.motionEntrance) && (
        <div className={`absolute -top-5 left-24 text-white text-[7px] font-medium px-1.5 py-0.5 rounded-t-md z-20 uppercase transition-opacity ${isActive ? "bg-purple-500 opacity-100" : "bg-purple-600 opacity-0 group-hover:opacity-100"}`} style={{ pointerEvents: "none" }}>
          {s.motionSticky ? "Sticky" : s.motionParallax ? "Parallax" : "Motion"}
        </div>
      )}
      {s.responsive && (s.responsive.tablet || s.responsive.mobile) && (
        <div className={`absolute -top-5 left-40 text-white text-[7px] font-medium px-1.5 py-0.5 rounded-t-md z-20 uppercase transition-opacity ${isActive ? "bg-cyan-500 opacity-100" : "bg-cyan-600 opacity-0 group-hover:opacity-100"}`} style={{ pointerEvents: "none" }}>
          Resp
        </div>
      )}
    </div>
  );
}

function ContextMenu({ x, y, element, onAction, onClose }: { x: number; y: number; element: PageElement; onAction: (action: string) => void; onClose: () => void }) {
  const { saveTemplate } = useSavedTemplates();
  const items = [
    { label: "Editar contenido", action: "edit" },
    { label: "Duplicar", action: "duplicate" },
    { label: "Guardar como plantilla", action: "save_template" },
    { label: "Hacer widget global", action: "make_global" },
    { label: "Eliminar", action: "delete", danger: true },
  ];
  const handleAction = (action: string) => {
    if (action === "save_template") {
      const name = prompt("Nombre de la plantilla:", element.type.replace(/_/g, " "));
      if (name) { saveTemplate(name, [element]); onClose(); }
      return;
    }
    if (action === "make_global") {
      const wpConfig = (window as any).velocita_wp_config;
      if (wpConfig) {
        const formData = new FormData();
        formData.append("action", "velocita_make_global");
        formData.append("nonce", wpConfig.nonce);
        formData.append("element", JSON.stringify({ ...element, globalId: undefined }));
        fetch(wpConfig.ajax_url, { method: "POST", body: formData }).then((r) => r.json()).then((d) => {
          if (d.success) onAction("make_global:" + d.data.globalId);
        }).catch(() => onAction("make_global:error"));
      }
      onClose();
      return;
    }
    onAction(action);
  };
  return (
    <>
      <div className="fixed inset-0 z-40" onClick={onClose} />
      <div className="fixed z-50 bg-white border border-slate-200 rounded-xl shadow-2xl py-1 w-56" style={{ left: x, top: y }}>
        <div className="px-3 py-1.5 border-b border-slate-100"><span className="text-[10px] text-slate-400 font-medium">{element.type.replace(/_/g, " ")}</span></div>
        {items.map((item) => (
          <button key={item.action} onClick={() => handleAction(item.action)} className={`w-full text-left px-3 py-1.5 text-xs flex items-center space-x-2 transition-colors cursor-pointer ${item.danger ? "text-red-600 hover:bg-red-50" : "text-slate-600 hover:bg-slate-50"}`}>
            <span>{item.label}</span>
          </button>
        ))}
      </div>
    </>
  );
}

function EmptyCanvas({
  onAddElement, onAddSectionWithLayout, onDrop, onDragOver, onOpenTemplates, compact,
}: {
  onAddElement: (type: ElementType) => void;
  onAddSectionWithLayout: (layout: "1-col" | "2-col" | "3-col" | "4-col" | "sidebar-left" | "sidebar-right") => void;
  onDrop: (e: React.DragEvent) => void;
  onDragOver: (e: React.DragEvent) => void;
  onOpenTemplates?: () => void;
  compact?: boolean;
}) {
  const [isDragOver, setIsDragOver] = useState(false);
  if (compact) {
    return (
      <div className="p-4" onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); onDragOver(e); }} onDragLeave={() => setIsDragOver(false)} onDrop={(e) => { setIsDragOver(false); onDrop(e); }}>
        <div className={`w-full border-2 border-dashed rounded-xl transition-all duration-150 px-4 py-8 flex items-center justify-center gap-3 ${isDragOver ? "border-indigo-400 bg-indigo-50/50" : "border-slate-200 bg-transparent"}`}>
          <button onClick={() => onAddElement(ElementType.SECTION)} className="w-8 h-8 rounded-full bg-slate-100 hover:bg-indigo-100 flex items-center justify-center hover:scale-105 transition-transform cursor-pointer"><Plus className="w-4 h-4 text-slate-400 hover:text-indigo-600" /></button>
          <span className="text-[11px] text-slate-400">Arrastra widgets aqui</span>
        </div>
      </div>
    );
  }
  return (
    <div className="flex items-center justify-center min-h-full p-8">
      <div
        className={`w-full min-h-[160px] flex flex-col items-center justify-center gap-4 border-2 border-dashed rounded-xl transition-all duration-150 px-8 py-12 ${isDragOver ? "border-indigo-400 bg-indigo-50/50" : "border-slate-200 bg-transparent"}`}
        onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); onDragOver(e); }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={(e) => { setIsDragOver(false); onDrop(e); }}
      >
        <div className="flex gap-3">
          <button onClick={() => onAddElement(ElementType.SECTION)} className="w-10 h-10 rounded-full bg-slate-100 hover:bg-indigo-100 flex items-center justify-center hover:scale-105 transition-transform cursor-pointer" title="Agregar seccion"><Plus className="w-5 h-5 text-slate-500 hover:text-indigo-600" /></button>
          <button onClick={() => onAddSectionWithLayout("2-col")} className="w-10 h-10 rounded-full bg-slate-100 hover:bg-indigo-100 flex items-center justify-center hover:scale-105 transition-transform cursor-pointer" title="Diseno 2 columnas"><LayoutGrid className="w-4 h-4 text-slate-500 hover:text-indigo-600" /></button>
          <button onClick={onOpenTemplates} className="w-10 h-10 rounded-full bg-slate-100 hover:bg-indigo-100 flex items-center justify-center hover:scale-105 transition-transform cursor-pointer" title="Plantillas"><FolderOpen className="w-5 h-5 text-slate-500 hover:text-indigo-600" /></button>
        </div>
        <p className="text-xs text-slate-400 italic">Arrastra un widget aqui o elige una opcion</p>
        <div className="grid grid-cols-3 gap-2 w-full max-w-xs">
          {(["1-col", "2-col", "3-col"] as const).map((layout) => (
            <button key={layout} onClick={() => onAddSectionWithLayout(layout)} className="flex flex-col items-center justify-center bg-white border border-slate-200 rounded-lg p-2 hover:border-indigo-300 hover:shadow-sm transition-all cursor-pointer">
              <div className="flex w-full gap-0.5 h-3 mb-1.5">
                {layout === "1-col" ? <div className="flex-1 bg-slate-200 rounded-sm" /> : layout === "2-col" ? <><div className="flex-1 bg-slate-200 rounded-sm" /><div className="flex-1 bg-slate-200 rounded-sm" /></> : <><div className="flex-1 bg-slate-200 rounded-sm" /><div className="flex-1 bg-slate-200 rounded-sm" /><div className="flex-1 bg-slate-200 rounded-sm" /></>}
              </div>
              <span className="text-[9px] font-medium text-slate-400">{layout === "1-col" ? "1 Col" : layout === "2-col" ? "2 Cols" : "3 Cols"}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export default memo(Canvas);
