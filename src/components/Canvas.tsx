import React, { useState, useCallback, useRef, memo, useEffect } from "react";
import { Trash2, ArrowUp, ArrowDown, Copy, GripVertical, Box, Clipboard, ClipboardCheck, Save, Plus, XIcon, FolderOpen, Sparkles, LayoutGrid, Bold, Italic, Underline, List, ListOrdered, Link as LinkIcon, AlignLeft, AlignCenter, AlignRight, AlignJustify, Unlink } from "lucide-react";
import { ElementType, PageElement, ElementStyle } from "../types";
import { buildInlineStyle, buildEffectiveInlineStyle, buildClassComputedInlineStyle } from "../utils/styleBuilder";
import { sanitizeHTML, sanitizeRichText } from "../utils/sanitize";
import {
  classDomName,
  elementClassIds,
  localClassCSS,
  localClassDomName,
  pseudoStateSelectors,
  useClassesStore,
} from "../store/classesStore";
import { useComponentsStore, resolveComponentElements, fillComponentSlots } from "../store/componentsStore";
import { useGlobalsStore } from "../store/globalsStore";
import { useTemplatesStore, resolveTemplateElements } from "../store/templatesStore";
import { useLoopItemsStore } from "../store/loopItemsStore";
import { useThemeStore } from "../store/themeStore";
import { useUIStore } from "../store/uiStore";
import { customAttributesToProps } from "../utils/customAttributes";
import { useSavedTemplates } from "../hooks/useSavedTemplates";
import { ComponentRegistry } from "../core/registry/ComponentRegistry";
import { FormPreview } from "./widgets/FormPreview";
import { MenuPreview, ThemePreview } from "./widgets/ThemePreviews";

/** Serializes a partial element style into a CSS declaration block for
 *  editor-only pseudo-state previews (:hover / :active). */
function styleToCssText(style: Partial<PageElement["style"]>): string {
  const css = buildInlineStyle(style as PageElement["style"]);
  return Object.entries(css)
    .filter(([, value]) => value !== undefined && value !== null && value !== "")
    .map(([key, value]) => `${key.replace(/[A-Z]/g, (m) => "-" + m.toLowerCase())}:${value}`)
    .join(";");
}

interface CanvasProps {
  elements: PageElement[];
  activeElement: PageElement | null;
  onSelectElement: (el: PageElement | null, multi?: boolean) => void;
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
  selectedIds?: string[];
}

function Canvas({
  elements,
  activeElement,
  selectedIds = [],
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
        className={`min-h-full bg-white mx-auto transition-[max-width,width] duration-300 velocita-canvas-scope ${deviceFrameClass}`}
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
                selectedIds={selectedIds}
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
              if (gid !== "error") {
                const globalElement = { ...contextMenu.element, globalId: gid };
                onUpdateElement(contextMenu.element.id, { globalId: gid });
                const store = useGlobalsStore.getState();
                store.replaceGlobals([
                  ...store.globals,
                  {
                    id: "",
                    globalId: gid,
                    title: contextMenu.element.type.replace(/_/g, " "),
                    element: globalElement,
                  },
                ]);
              }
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
  onSelectElement: (el: PageElement, multi?: boolean) => void;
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
  selectedIds?: string[];
  readOnly?: boolean;
}

function RenderElement({
  element, depth, activeElement, onSelectElement, onUpdateElement, onDeleteElement, onDuplicateElement, onMoveElement, onMoveElementTo,
  onContextMenu, editingId, setEditingId, wpMetaSimulation, dragOverId, setDragOverId, onDrop, onAddElement, calcInsertIndex,
  onCopyStyle, onPasteStyle, hasCopiedStyle, device, selectedIds = [], readOnly = false,
}: RenderElementProps) {
  const [isHovered, setIsHovered] = useState(false);
  const richEditorRef = useRef<HTMLElement | null>(null);
  const [carouselIndex, setCarouselIndex] = useState(0);
  const [accordionOpen, setAccordionOpen] = useState(true);
  const [activeTab, setActiveTab] = useState(0);
  const [sliderIndex, setSliderIndex] = useState(0);
  const [counterValue, setCounterValue] = useState(0);
  const [clockNow, setClockNow] = useState(() => Date.now());
  const globalClasses = useClassesStore((state) => state.classes);
  const components = useComponentsStore((state) => state.components);
  const templates = useTemplatesStore((state) => state.templates);
  const loopItems = useLoopItemsStore((state) => state.items);
  const customIcons = useThemeStore((state) => state.design.customIcons);
  const statePreview = useUIStore((state) => state.statePreview);
  const elementAttributes = customAttributesToProps(element.customAttributes);
  const isReadOnly = !!readOnly;
  const isActive = !isReadOnly && activeElement?.id === element.id;
  const isSelected = !isReadOnly && selectedIds.includes(element.id);
  const isEditing = !isReadOnly && editingId === element.id;
  const responsiveOverrides = device === "tablet" || device === "mobile" ? element.style.responsive?.[device] : undefined;
  const previewState =
    statePreview.elementId === element.id ? statePreview.state : "normal";
  const stateOverride =
    previewState !== "normal"
      ? ((element.style[previewState] as Partial<ElementStyle>) || undefined)
      : undefined;
  const baseStyle = responsiveOverrides
    ? { ...element.style, ...responsiveOverrides }
    : element.style;
  const s = (stateOverride
    ? { ...baseStyle, ...stateOverride }
    : baseStyle) as ElementStyle;
  const styleOverrideKeys = [
    ...(responsiveOverrides ? Object.keys(responsiveOverrides) : []),
    ...(stateOverride ? Object.keys(stateOverride) : []),
  ];
  const inlineStyle = buildEffectiveInlineStyle(
    s,
    globalClasses,
    styleOverrideKeys,
  );
  const innerInlineStyle = buildClassComputedInlineStyle(
    s,
    globalClasses,
    styleOverrideKeys,
  );
  const assignedClassNames = elementClassIds(element.style).map(classDomName);
  const localClassName = element.style.localClass ? localClassDomName(element.id) : "";
  const isTextElement = element.type === ElementType.HEADING || element.type === ElementType.PARAGRAPH;
  const isDragOver = !isReadOnly && dragOverId === element.id;

  useEffect(() => {
    if (element.type !== ElementType.COUNTER) return;
    const target = parseInt(String(element.content.statValue || "0").replace(/[^\d.-]/g, ""), 10) || 0;
    const duration = 1200;
    const start = performance.now();
    let frame = 0;
    const tick = (time: number) => {
      const progress = Math.min(1, (time - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setCounterValue(Math.round(target * eased));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [element.type, element.content.statValue]);

  useEffect(() => {
    if (element.type !== ElementType.COUNTDOWN) return;
    setClockNow(Date.now());
    const timer = window.setInterval(() => setClockNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [element.type]);

  const countdownTarget = (() => {
    const raw = String(element.content.text || "").trim();
    const parsed = raw ? Date.parse(raw.replace(" ", "T")) : NaN;
    if (!Number.isNaN(parsed)) return parsed;
    return Date.now() + 30 * 24 * 60 * 60 * 1000;
  })();
  const remaining = Math.max(0, countdownTarget - clockNow);

  const handleClick = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    onSelectElement(element, e.ctrlKey || e.metaKey || e.shiftKey);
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
    // Nested elements are all draggable; without stopping propagation the
    // parent section would overwrite the payload and move itself instead.
    e.stopPropagation();
    e.dataTransfer.setData("text/plain", `reorder:${element.id}`);
    e.dataTransfer.effectAllowed = "all";
    setDragOverId(null);
  }, [element.id]);

  const resolveText = (text?: string): string => {
    if (!text) return "";
    let resolved = text;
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
      resolved = val || element.dynamicBinding.fallbackValue || text;
    }
    if (!resolved.includes("{")) return resolved;
    const tags: Record<string, string> = {
      post_title: wpMetaSimulation.post_title || "Título de ejemplo",
      post_excerpt: wpMetaSimulation.post_excerpt || "Extracto de ejemplo",
      post_date: wpMetaSimulation.post_date || "1 de enero de 2026",
      post_author: wpMetaSimulation.post_author || "Autor",
      post_id: "123",
      post_terms: wpMetaSimulation.post_categories || "Categoría",
      site_title: wpMetaSimulation.site_title || "Mi sitio",
      site_tagline: wpMetaSimulation.site_tagline || "Descripción del sitio",
      current_year: new Date().getFullYear().toString(),
      product_title: wpMetaSimulation.woo_title || "Camiseta Premium Velocita",
      product_price: wpMetaSimulation.woo_price || "$29.99",
      product_regular_price: "$49.99",
      product_sale_price: "$29.99",
      product_sku: "VEL-2026-PROD",
      product_rating: "4.8",
      product_stock: "En stock",
      product_stock_qty: "24",
      product_short_description: "Descripción corta del producto.",
      product_description: "Descripción completa del producto.",
      product_categories: "Ropa Deportiva",
      product_tags: "Premium, Algodón",
      product_type: "simple",
      product_weight: "0.45 kg",
      product_dimensions: "30 × 20 × 5 cm",
      product_image: "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800",
      product_url: "#",
      cart_count: "2",
      cart_subtotal: "$29.99",
      cart_total: "$29.99",
      shop_url: "/tienda",
      cart_url: "/carrito",
      checkout_url: "/finalizar-compra",
      account_url: "/mi-cuenta",
      currency: "$",
    };
    return resolved.replace(/\{([a-zA-Z0-9_:-]+)\}/g, (match, tag) =>
      tag in tags ? tags[tag] : match,
    );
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

  const commitRichText = useCallback((html: string) => {
    const clean = sanitizeRichText(html, element.type === ElementType.PARAGRAPH);
    onUpdateElement(element.id, { content: { ...element.content, text: clean } });
  }, [element, onUpdateElement]);

  const handleBlur = useCallback((e: React.FocusEvent<HTMLElement>) => {
    commitRichText(e.currentTarget.innerHTML);
    setEditingId(null);
  }, [commitRichText, setEditingId]);

  const runRichCommand = useCallback((command: string, value?: string) => {
    const editor = richEditorRef.current;
    if (!editor) return;
    editor.focus();
    document.execCommand(command, false, value);
    commitRichText(editor.innerHTML);
  }, [commitRichText]);

  const handleRichLink = useCallback(() => {
    const raw = window.prompt("URL del enlace", "https://");
    if (raw === null) return;
    const trimmed = raw.trim();
    if (!trimmed) return;
    const url = /^(https?:|mailto:|tel:|\/|#)/i.test(trimmed) ? trimmed : `https://${trimmed}`;
    runRichCommand("createLink", url);
  }, [runRichCommand]);

  const handleRichPaste = useCallback((event: React.ClipboardEvent<HTMLElement>) => {
    event.preventDefault();
    const html = event.clipboardData.getData("text/html");
    const text = event.clipboardData.getData("text/plain");
    const clean = sanitizeRichText(html || text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "<br>"), element.type === ElementType.PARAGRAPH);
    document.execCommand("insertHTML", false, clean);
    commitRichText(richEditorRef.current?.innerHTML || "");
  }, [commitRichText, element.type]);

  const handleRichKeyDown = useCallback((event: React.KeyboardEvent<HTMLElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      commitRichText(event.currentTarget.innerHTML);
      setEditingId(null);
      return;
    }
    if (event.key === "Enter" && !event.shiftKey) {
      const selection = window.getSelection();
      const anchor = selection?.anchorNode;
      const inList = anchor && (anchor.nodeType === Node.ELEMENT_NODE ? (anchor as Element).closest("li") : anchor.parentElement?.closest("li"));
      if (inList) return;
      event.preventDefault();
      if (element.type === ElementType.HEADING) {
        commitRichText(event.currentTarget.innerHTML);
        setEditingId(null);
      } else {
        document.execCommand("insertHTML", false, "<br>");
        commitRichText(event.currentTarget.innerHTML);
      }
    }
  }, [commitRichText, element.type, setEditingId]);

  const applyRichAlign = useCallback((align: "left" | "center" | "right" | "justify") => {
    if (richEditorRef.current) commitRichText(richEditorRef.current.innerHTML);
    onUpdateElement(element.id, {
      style: { ...element.style, textAlign: align },
    });
  }, [commitRichText, element, onUpdateElement]);

  const richToolbar = (allowLists: boolean) => (
    <div
      className="vb-rich-toolbar"
      style={{
        position: "absolute",
        bottom: "100%",
        left: 0,
        marginBottom: "6px",
        zIndex: 60,
        display: "flex",
        alignItems: "center",
        gap: "2px",
        padding: "3px",
        background: "#ffffff",
        border: "1px solid #cbd5e1",
        borderRadius: "9px",
        boxShadow: "0 8px 24px rgba(15,23,42,.16)",
        pointerEvents: "auto",
      }}
      onMouseDown={(event) => event.preventDefault()}
    >
      <button type="button" title="Negrita (Ctrl+B)" onClick={() => runRichCommand("bold")} className="vb-rich-btn"><Bold className="w-3.5 h-3.5" /></button>
      <button type="button" title="Cursiva (Ctrl+I)" onClick={() => runRichCommand("italic")} className="vb-rich-btn"><Italic className="w-3.5 h-3.5" /></button>
      <button type="button" title="Subrayado (Ctrl+U)" onClick={() => runRichCommand("underline")} className="vb-rich-btn"><Underline className="w-3.5 h-3.5" /></button>
      <span className="w-px h-4 bg-slate-200" />
      <button type="button" title="Enlace" onClick={handleRichLink} className="vb-rich-btn"><LinkIcon className="w-3.5 h-3.5" /></button>
      <button type="button" title="Quitar enlace" onClick={() => runRichCommand("unlink")} className="vb-rich-btn"><Unlink className="w-3.5 h-3.5" /></button>
      {allowLists && (
        <>
          <span className="w-px h-4 bg-slate-200" />
          <button type="button" title="Lista con viñetas" onClick={() => runRichCommand("insertUnorderedList")} className="vb-rich-btn"><List className="w-3.5 h-3.5" /></button>
          <button type="button" title="Lista numerada" onClick={() => runRichCommand("insertOrderedList")} className="vb-rich-btn"><ListOrdered className="w-3.5 h-3.5" /></button>
        </>
      )}
      <span className="w-px h-4 bg-slate-200" />
      <button type="button" title="Alinear izquierda" onClick={() => applyRichAlign("left")} className="vb-rich-btn"><AlignLeft className="w-3.5 h-3.5" /></button>
      <button type="button" title="Centrar" onClick={() => applyRichAlign("center")} className="vb-rich-btn"><AlignCenter className="w-3.5 h-3.5" /></button>
      <button type="button" title="Alinear derecha" onClick={() => applyRichAlign("right")} className="vb-rich-btn"><AlignRight className="w-3.5 h-3.5" /></button>
      <button type="button" title="Justificar" onClick={() => applyRichAlign("justify")} className="vb-rich-btn"><AlignJustify className="w-3.5 h-3.5" /></button>
    </div>
  );

  const renderContent = () => {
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
                <div key={child.id} style={isRow ? { flex: "1 1 0%", minWidth: 0, minHeight: 0 } as React.CSSProperties : undefined}>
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
                <div><div style={{ fontSize: "11px", fontWeight: 600 }}>Suelta widgets aqui</div></div>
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
        const cleanText = sanitizeRichText(displayText, false);
        const HTag = (s.htmlTag || "h2") as React.ElementType;
        if (isEditing) return (
          <>
            {richToolbar(false)}
            <HTag
              ref={(node: HTMLElement | null) => { richEditorRef.current = node; }}
              contentEditable
              suppressContentEditableWarning
              className="vb-rich-text"
              onBlur={handleBlur}
              onKeyDown={handleRichKeyDown}
              onPaste={handleRichPaste}
              style={{ ...inlineStyle, outline: "none", cursor: "text", minWidth: "60px" } as React.CSSProperties}
              dangerouslySetInnerHTML={{ __html: cleanText }}
            />
          </>
        );
        return <HTag className="vb-rich-text" style={{ ...inlineStyle, cursor: "pointer", columnCount: s.columnCount } as React.CSSProperties} dangerouslySetInnerHTML={{ __html: cleanText || "Encabezado" }} />;
      }
      case ElementType.PARAGRAPH: {
        const displayText = resolveText(element.content.text);
        const cleanText = sanitizeRichText(displayText, true);
        const hasBlocks = /<(ul|ol|li|p|div|blockquote)\b/i.test(cleanText);
        const ParagraphTag: React.ElementType = hasBlocks ? "div" : "p";
        if (isEditing) return (
          <>
            {richToolbar(true)}
            <div
              ref={(node) => { richEditorRef.current = node; }}
              contentEditable
              suppressContentEditableWarning
              className="vb-rich-text"
              onBlur={handleBlur}
              onKeyDown={handleRichKeyDown}
              onPaste={handleRichPaste}
              style={{ ...inlineStyle, outline: "none", cursor: "text", minWidth: "60px" } as React.CSSProperties}
              dangerouslySetInnerHTML={{ __html: cleanText }}
            />
          </>
        );
        return <ParagraphTag className="vb-rich-text" style={{ ...inlineStyle, cursor: "pointer", columnCount: s.columnCount } as React.CSSProperties} dangerouslySetInnerHTML={{ __html: cleanText || "Lorem ipsum dolor sit amet." }} />;
      }
      case ElementType.BUTTON:
        return <div style={{ ...inlineStyle, textAlign: s.textAlign || "center" } as React.CSSProperties}><a href={element.content.linkUrl || "#"} target={s.linkTarget || "_self"} style={{ ...innerInlineStyle, display: "inline-block", cursor: "pointer", textDecoration: (innerInlineStyle as any).textDecoration || "none" }} onClick={(e) => e.preventDefault()}>{element.content.label || "Boton"}</a></div>;
      case ElementType.IMAGE:
        return <div style={{ ...inlineStyle, textAlign: s.textAlign || "center" } as React.CSSProperties}><img src={element.content.url || "https://images.unsplash.com/photo-1486312338219-ce68d2c6f44d?w=800"} alt={element.content.alt || "Velocita optimized image"} loading="lazy" referrerPolicy="no-referrer" style={{ objectFit: s.objectFit || "cover", width: s.width || "100%", height: s.height || "auto", maxHeight: "400px", borderRadius: (innerInlineStyle as any).borderRadius || s.borderRadius || "12px" }} /></div>;
      case ElementType.STAT_CARD:
        return <div style={{ ...inlineStyle, display: "flex", flexDirection: "column", alignItems: "center" } as React.CSSProperties}><span style={{ fontSize: "12px", textTransform: "uppercase", letterSpacing: "0.05em", opacity: 0.6, marginBottom: "4px" }}>{resolveText(element.content.text) || "Metrica"}</span><span style={{ fontSize: s.fontSize || "36px", fontWeight: s.fontWeight || "900" }}>{element.content.statValue || "0"}<span style={{ color: "#10b981", marginLeft: "4px" }}>{element.content.statSuffix || ""}</span></span></div>;
      case ElementType.POST_LIST:
        return <div style={{ ...inlineStyle, maxWidth: s.maxWidth || "900px" } as React.CSSProperties}>{[{ title: "Como optimizar el TTFB en WordPress al 100%", date: "18 de Julio, 2026" }, { title: "La guia definitiva de bloques semanticos nativos", date: "14 de Julio, 2026" }, { title: "Por que deberias desinstalar plugins pesados", date: "08 de Julio, 2026" }].map((post, i) => <div key={i} style={{ borderBottom: "1px solid #e2e8f0", padding: "12px 0" }}><a href="#" style={{ fontWeight: 700, fontSize: "18px", color: s.textColor || "#1e293b", textDecoration: "none", display: "block" }} onClick={(e) => e.preventDefault()}>{post.title}</a><time style={{ fontSize: "12px", color: "#94a3b8", marginTop: "4px", display: "block" }}>{post.date} &bull; por Velocita Core</time></div>)}</div>;
      case ElementType.HTML_BLOCK:
        return <div style={inlineStyle as React.CSSProperties}><div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "4px 8px", backgroundColor: "rgba(0,0,0,0.3)", borderRadius: "6px 6px 0 0", fontSize: "10px", color: "#34d399", fontFamily: "monospace" }}><span>HTML</span></div><div dangerouslySetInnerHTML={{ __html: sanitizeHTML(element.content.html || "<div class='p-4 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-lg'>Estilo ultra rapido</div>") }} /></div>;
      case ElementType.SITE_LOGO:
        return <div style={{ ...inlineStyle, display: "flex", alignItems: "center" } as React.CSSProperties}>{element.content.url ? <img src={element.content.url} alt={element.content.alt || "Logo"} style={{ maxWidth: "100%", height: "auto", objectFit: s.objectFit || "contain" as any }} /> : <span style={{ color: "#94a3b8", fontSize: "12px" }}>Site Logo</span>}</div>;
      case ElementType.DIVIDER:
        return <div style={{ ...inlineStyle, borderWidth: undefined, borderStyle: undefined, borderColor: undefined } as React.CSSProperties}><hr style={{ border: "none", borderTop: `${s.borderWidth || "1px"} ${s.borderStyle || "solid"} ${s.borderColor || "#e2e8f0"}`, width: "100%", margin: 0 }} />{element.content.text && <div style={{ display: "flex", alignItems: "center", marginTop: "-10px" }}><span style={{ margin: "0 auto", padding: "0 12px", background: s.backgroundColor || "#fff", fontSize: "11px", color: s.textColor || "#94a3b8" }}>{element.content.text}</span></div>}</div>;
      case ElementType.SPACER:
        return <div style={{ ...inlineStyle, display: "flex", alignItems: "center", justifyContent: "center", border: "1px dashed #e2e8f0", borderRadius: "4px" } as React.CSSProperties}><span style={{ fontSize: "10px", color: "#94a3b8" }}>{s.height || "Auto"}</span></div>;
      case ElementType.VIDEO:
        return <div style={{ ...inlineStyle, textAlign: s.textAlign || "center" } as React.CSSProperties}>{element.content.url ? <div style={{ position: "relative", paddingBottom: "56.25%", height: 0, overflow: "hidden", borderRadius: s.borderRadius || "12px" }}><video src={element.content.url} controls style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%", borderRadius: s.borderRadius || "12px" }} /></div> : <div style={{ background: "#f1f5f9", borderRadius: "12px", padding: "40px", textAlign: "center", color: "#94a3b8", fontSize: "12px" }}>Video URL no proporcionada</div>}</div>;
      case ElementType.ICON_BOX:
        {
          const customIcon = customIcons.find((icon) => icon.id === element.content.iconId);
          const iconMarkup = customIcon?.svg
            ? <span className="vb-icon-preview" style={{ display: "flex", width: "24px", height: "24px", color: "#fff" }} dangerouslySetInnerHTML={{ __html: customIcon.svg }} />
            : <Box className="w-6 h-6" />;
          return <div style={{ ...inlineStyle, display: "flex", flexDirection: "column", alignItems: s.textAlign === "center" ? "center" : s.textAlign === "right" ? "flex-end" : "flex-start" } as React.CSSProperties}><div style={{ width: "48px", height: "48px", borderRadius: "12px", backgroundColor: "#6366f1", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: "16px", fontSize: "24px", color: "#fff" }}>{iconMarkup}</div><h3 style={{ fontSize: "20px", fontWeight: "700", margin: 0, marginBottom: "8px", color: s.textColor || "#1e293b" }}>{element.content.text || "Titulo"}</h3><p style={{ fontSize: "14px", color: "#64748b", margin: 0, lineHeight: "1.6" }}>{element.content.subtext || "Descripcion del servicio o caracteristica."}</p></div>;
        }
      case ElementType.TESTIMONIAL:
        return <div style={{ ...inlineStyle, display: "flex", flexDirection: "column" } as React.CSSProperties}><div style={{ fontSize: "32px", color: "#818cf8", lineHeight: "1", marginBottom: "8px", opacity: 0.6 }}>"</div><p style={{ fontSize: s.fontSize || "16px", lineHeight: "1.7", color: s.textColor || "#475569", margin: 0, marginBottom: "16px", fontStyle: "italic" }}>{element.content.text || "Excelente servicio, altamente recomendado."}</p><div style={{ display: "flex", alignItems: "center", marginTop: "auto" }}>{element.content.url ? <img src={element.content.url} alt="" style={{ width: "40px", height: "40px", borderRadius: "50%", objectFit: "cover", marginRight: "12px" }} /> : <div style={{ width: "40px", height: "40px", borderRadius: "50%", backgroundColor: "#e2e8f0", marginRight: "12px" }} />}<div><div style={{ fontSize: "14px", fontWeight: "600", color: s.textColor || "#1e293b" }}>{element.content.subtext || "Cliente"}</div></div></div></div>;
      case ElementType.COUNTER:
        return <div style={{ ...inlineStyle, display: "flex", flexDirection: "column", alignItems: "center" } as React.CSSProperties}><span style={{ fontSize: s.fontSize || "48px", fontWeight: s.fontWeight || "900", color: s.textColor || "#0f172a", lineHeight: "1" }}>{counterValue.toLocaleString()}<span style={{ fontSize: "24px", color: "#6366f1", marginLeft: "2px" }}>{element.content.statSuffix || ""}</span></span><span style={{ fontSize: "14px", color: "#64748b", marginTop: "8px" }}>{element.content.text || "Clientes"}</span></div>;
      case ElementType.ACCORDION:
        return (
          <div style={inlineStyle as React.CSSProperties}>
            <div className={`vb-accordion${accordionOpen ? " is-open" : ""}`} style={{ border: "1px solid #e2e8f0", borderRadius: "8px", overflow: "hidden" }}>
              <button type="button" className="vb-accordion-header" aria-expanded={accordionOpen} onClick={() => setAccordionOpen((value) => !value)} style={{ width: "100%", padding: "12px 16px", background: "#f8fafc", cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center", border: "none", font: "inherit", textAlign: "left" }}>
                <span style={{ fontSize: "14px", fontWeight: "600" }}>{element.content.text || "Titulo del acordeon"}</span>
                <span style={{ fontSize: "12px", display: "inline-block", transform: accordionOpen ? "rotate(180deg)" : "none", transition: "transform .2s" }}>&#9660;</span>
              </button>
              {accordionOpen && (
                <div className="vb-accordion-panel" style={{ padding: "12px 16px", borderTop: "1px solid #e2e8f0", fontSize: "13px", color: "#475569", lineHeight: "1.6" }}>{element.content.subtext || "Contenido del acordeon desplegable."}</div>
              )}
            </div>
          </div>
        );
      case ElementType.TABS: {
        const tabTitles = element.content.tabTitles?.length ? element.content.tabTitles : ["Tab 1", "Tab 2", "Tab 3"];
        const tabContents = element.content.tabContents?.length
          ? element.content.tabContents
          : [element.content.text || "Contenido de la pestana 1.", element.content.subtext || "Contenido de la pestana 2.", "Contenido de la pestana 3."];
        const safeTab = Math.min(activeTab, tabTitles.length - 1);
        return (
          <div className="vb-tabs" style={inlineStyle as React.CSSProperties}>
            <div className="vb-tabs-nav" role="tablist" style={{ display: "flex", borderBottom: "1px solid #e2e8f0", gap: "0", flexWrap: "wrap" }}>
              {tabTitles.map((title, index) => (
                <button
                  key={index}
                  type="button"
                  role="tab"
                  aria-selected={index === safeTab}
                  onClick={() => setActiveTab(index)}
                  style={{ padding: "8px 16px", fontSize: "13px", fontWeight: index === safeTab ? "600" : "400", color: index === safeTab ? "#6366f1" : "#64748b", border: "none", borderBottom: index === safeTab ? "2px solid #6366f1" : "2px solid transparent", background: "transparent", cursor: "pointer", whiteSpace: "nowrap" }}
                >
                  {title}
                </button>
              ))}
            </div>
            <div className="vb-tabs-panel" role="tabpanel" style={{ padding: "16px", fontSize: "13px", color: "#475569", lineHeight: "1.6" }}>{tabContents[safeTab] || ""}</div>
          </div>
        );
      }
      case ElementType.PROGRESS_BAR:
        return <div style={inlineStyle as React.CSSProperties}><div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px", fontSize: "12px", color: "#475569" }}><span>{element.content.text || "Habilidad"}</span><span>{element.content.statValue || "75"}%</span></div><div style={{ width: "100%", height: "8px", background: "#e2e8f0", borderRadius: "4px", overflow: "hidden" }}><div style={{ width: `${element.content.statValue || "75"}%`, height: "100%", background: "linear-gradient(90deg, #6366f1, #10b981)", borderRadius: "4px", transition: "width 0.5s ease" }} /></div></div>;
      case ElementType.ALERT:
        return <div style={{ ...inlineStyle, display: "flex", alignItems: "flex-start" } as React.CSSProperties}><div style={{ width: "20px", height: "20px", borderRadius: "50%", backgroundColor: "#3b82f6", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "10px", fontWeight: "700", marginRight: "12px", flexShrink: 0, marginTop: "1px" }}>i</div><div><div style={{ fontSize: "14px", fontWeight: "600", marginBottom: "4px" }}>{element.content.text || "Informacion importante"}</div><div style={{ fontSize: "12px", opacity: 0.7 }}>{element.content.subtext || "Detalles adicionales del mensaje."}</div></div></div>;
      case ElementType.PRICE_TABLE:
        return <div style={inlineStyle as React.CSSProperties}><div style={{ fontSize: "14px", fontWeight: "600", color: "#6366f1", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "8px" }}>{element.content.text || "Plan Basico"}</div><div style={{ fontSize: "48px", fontWeight: "900", marginBottom: "4px" }}><span style={{ fontSize: "20px" }}>{element.content.statSuffix || "$"}</span>{element.content.statValue || "29"}<span style={{ fontSize: "14px", color: "#94a3b8", fontWeight: "400" }}>/mes</span></div><div style={{ fontSize: "13px", color: "#64748b", lineHeight: "1.8", marginTop: "16px", borderTop: "1px solid #e2e8f0", paddingTop: "16px" }}>{element.content.subtext || "Incluye todas las caracteristicas basicas."}</div><button style={{ marginTop: "16px", width: "100%", padding: "10px", background: "#6366f1", color: "#fff", border: "none", borderRadius: "8px", fontSize: "13px", fontWeight: "600", cursor: "pointer" }}>Empezar</button></div>;
      case ElementType.FLIP_BOX:
        return (
          <div style={inlineStyle as React.CSSProperties}>
            <div className="vb-flip" tabIndex={0}>
              <div className="vb-flip-inner">
                <div className="vb-flip-face vb-flip-front">
                  <div style={{ fontSize: "16px", fontWeight: "700", marginBottom: "8px" }}>{element.content.text || "Texto Frontal"}</div>
                </div>
                <div className="vb-flip-face vb-flip-back">
                  <div style={{ fontSize: "13px", lineHeight: 1.6 }}>{element.content.subtext || "Texto trasero al hacer hover."}</div>
                </div>
              </div>
            </div>
          </div>
        );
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
      case ElementType.COUNTDOWN: {
        const unit = (value: number) => String(value).padStart(2, "0");
        const days = Math.floor(remaining / 86400000);
        const hours = Math.floor((remaining % 86400000) / 3600000);
        const minutes = Math.floor((remaining % 3600000) / 60000);
        const seconds = Math.floor((remaining % 60000) / 1000);
        const values = [unit(days), unit(hours), unit(minutes), unit(seconds)];
        return <div className="vb-countdown" style={inlineStyle as React.CSSProperties} data-target={countdownTarget}><div style={{ display: "flex", justifyContent: "center", gap: "16px" }}>{["Dias", "Horas", "Min", "Seg"].map((label, i) => <div key={i} style={{ textAlign: "center" }}><div style={{ width: "48px", height: "48px", borderRadius: "8px", backgroundColor: "rgba(255,255,255,0.1)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "20px", fontWeight: "900" }}>{values[i]}</div><span style={{ display: "block", marginTop: "4px", fontSize: "10px", opacity: 0.7, textTransform: "uppercase" }}>{label}</span></div>)}</div></div>;
      }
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
                      <RenderElement element={slide} depth={depth + 1} activeElement={activeElement} selectedIds={selectedIds}
                        onSelectElement={onSelectElement} onUpdateElement={onUpdateElement} onDeleteElement={onDeleteElement}
                        onDuplicateElement={onDuplicateElement}
                        onMoveElement={onMoveElement} onMoveElementTo={onMoveElementTo} onContextMenu={onContextMenu} editingId={editingId} setEditingId={setEditingId}
                        wpMetaSimulation={wpMetaSimulation} dragOverId={dragOverId} setDragOverId={setDragOverId}
                        onDrop={onDrop} onAddElement={onAddElement} calcInsertIndex={calcInsertIndex}
                    onCopyStyle={onCopyStyle} onPasteStyle={onPasteStyle} hasCopiedStyle={hasCopiedStyle} device={device} readOnly={readOnly && !element.content.componentSlot} />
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
      case ElementType.IMAGE_SLIDER: {
        const rawImages = (element.content.text || "").split(",").map((item) => item.trim()).filter(Boolean);
        const sliderImages = rawImages.length ? rawImages : [element.content.url || "https://images.unsplash.com/photo-1486312338219-ce68d2c6f44d?w=800", "https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=800"];
        const safeIndex = Math.min(sliderIndex, sliderImages.length - 1);
        return (
          <div className="vb-image-slider" style={{ ...inlineStyle, position: "relative", overflow: "hidden", borderRadius: s.borderRadius || "12px" } as React.CSSProperties}>
            <div style={{ display: "flex", transition: "transform .3s ease", transform: `translateX(-${safeIndex * 100}%)` }}>
              {sliderImages.map((image, index) => (
                <div key={index} style={{ minWidth: "100%", flexShrink: 0 }}>
                  <img src={image} alt={element.content.alt || "Slider"} style={{ width: "100%", height: "auto", display: "block" }} />
                </div>
              ))}
            </div>
            {sliderImages.length > 1 && (
              <>
                <button type="button" onClick={(event) => { event.stopPropagation(); setSliderIndex((value) => (value - 1 + sliderImages.length) % sliderImages.length); }} style={{ position: "absolute", left: "8px", top: "50%", transform: "translateY(-50%)", width: "32px", height: "32px", borderRadius: "50%", border: "none", background: "rgba(15,23,42,.45)", color: "#fff", cursor: "pointer", zIndex: 5 }}>‹</button>
                <button type="button" onClick={(event) => { event.stopPropagation(); setSliderIndex((value) => (value + 1) % sliderImages.length); }} style={{ position: "absolute", right: "8px", top: "50%", transform: "translateY(-50%)", width: "32px", height: "32px", borderRadius: "50%", border: "none", background: "rgba(15,23,42,.45)", color: "#fff", cursor: "pointer", zIndex: 5 }}>›</button>
                <div style={{ position: "absolute", bottom: "10px", left: "50%", transform: "translateX(-50%)", display: "flex", gap: "6px", zIndex: 5 }}>
                  {sliderImages.map((_, index) => (
                    <button key={index} type="button" onClick={(event) => { event.stopPropagation(); setSliderIndex(index); }} style={{ width: "8px", height: "8px", borderRadius: "50%", border: "none", padding: 0, cursor: "pointer", background: index === safeIndex ? "#fff" : "rgba(255,255,255,.45)" }} />
                  ))}
                </div>
              </>
            )}
          </div>
        );
      }
      case ElementType.FORM:
        return <FormPreview element={element} />;
      case ElementType.MENU:
        return <MenuPreview element={element} resolveText={resolveText} />;
      case ElementType.POST_TITLE:
      case ElementType.POST_CONTENT:
      case ElementType.POST_EXCERPT:
      case ElementType.POST_FEATURED_IMAGE:
      case ElementType.POST_INFO:
      case ElementType.POST_COMMENTS:
      case ElementType.POST_NAVIGATION:
      case ElementType.AUTHOR_BOX:
      case ElementType.ARCHIVE_POSTS:
      case ElementType.PORTFOLIO:
        return <ThemePreview element={element} resolveText={resolveText} />;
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
      case ElementType.WC_NOTICES:
        return (
          <div style={{ ...inlineStyle, display: "flex", flexDirection: "column", gap: "8px", width: "100%" } as React.CSSProperties}>
            <div style={{ padding: "12px 16px", borderRadius: "8px", border: "1px solid #86efac", background: "#f0fdf4", color: "#166534", fontSize: "13px" }}>Producto añadido correctamente al carrito.</div>
            <div style={{ padding: "12px 16px", borderRadius: "8px", border: "1px solid #fca5a5", background: "#fef2f2", color: "#991b1b", fontSize: "13px" }}>La cantidad solicitada supera el stock disponible.</div>
          </div>
        );
      case ElementType.WC_ACCOUNT_PAGE:
        return (
          <div style={{ ...inlineStyle, display: "grid", gridTemplateColumns: "220px 1fr", gap: "24px", width: "100%" } as React.CSSProperties}>
            <aside style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "10px", padding: "16px", fontSize: "13px" }}>
              {["Escritorio", "Pedidos", "Descargas", "Direcciones", "Detalles de la cuenta", "Cerrar sesión"].map((item, index) => (
                <div key={item} style={{ padding: "8px 10px", borderRadius: "6px", background: index === 0 ? "#e0e7ff" : "transparent", color: index === 0 ? "#4338ca" : "#475569", fontWeight: index === 0 ? 700 : 500 }}>{item}</div>
              ))}
            </aside>
            <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: "10px", padding: "24px" }}>
              <h3 style={{ margin: "0 0 12px", fontSize: "18px", fontWeight: 700 }}>Mi cuenta</h3>
              <p style={{ margin: 0, fontSize: "13px", color: "#64748b", lineHeight: 1.7 }}>Contenido de la cuenta de cliente: pedidos, direcciones, descargas y datos personales.</p>
            </div>
          </div>
        );
      case ElementType.WC_PRODUCT_STOCK:
        return (
          <div style={{ ...inlineStyle, display: "inline-flex", alignItems: "center", gap: "8px", padding: "8px 12px", borderRadius: "9999px", background: "#ecfdf5", border: "1px solid #a7f3d0", color: "#047857", fontSize: "12px", fontWeight: 700 } as React.CSSProperties}>
            <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "#10b981", display: "inline-block" }} />
            En stock · 24 unidades disponibles
          </div>
        );
      case ElementType.WC_PRODUCT_ADDITIONAL_INFO:
        return (
          <div style={{ ...inlineStyle, width: "100%", border: "1px solid #e2e8f0", borderRadius: "10px", overflow: "hidden" } as React.CSSProperties}>
            <div style={{ padding: "12px 16px", background: "#f8fafc", fontWeight: 700, fontSize: "13px", color: "#334155" }}>Información adicional</div>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
              <tbody>
                {[["Peso", "0.45 kg"], ["Dimensiones", "30 × 20 × 5 cm"], ["Material", "Algodón orgánico"], ["Color", "Azul marino"]].map(([key, value]) => (
                  <tr key={key} style={{ borderTop: "1px solid #f1f5f9" }}>
                    <th style={{ textAlign: "left", padding: "10px 16px", color: "#64748b", fontWeight: 600, width: "35%" }}>{key}</th>
                    <td style={{ padding: "10px 16px", color: "#334155" }}>{value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      case ElementType.WC_PURCHASE_SUMMARY:
        return (
          <div style={{ ...inlineStyle, background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "12px", padding: "20px", display: "flex", flexDirection: "column", gap: "10px" } as React.CSSProperties}>
            <h3 style={{ fontSize: "16px", fontWeight: 700, margin: 0 }}>Resumen de compra</h3>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", color: "#475569" }}><span>Subtotal</span><span>$58.00</span></div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", color: "#475569" }}><span>Envío</span><span>$4.99</span></div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "15px", fontWeight: 800, color: "#4f46e5", borderTop: "1px solid #cbd5e1", paddingTop: "10px" }}><span>Total</span><span>$62.99</span></div>
          </div>
        );
      case ElementType.WC_MENU_CART:
        return (
          <div style={{ ...inlineStyle, display: "inline-flex" } as React.CSSProperties}>
            <a href="#" onClick={(e) => e.preventDefault()} style={{ position: "relative", display: "inline-flex", alignItems: "center", gap: "6px", color: s.textColor || "#0f172a", textDecoration: "none", fontWeight: 600, fontSize: "13px" }}>
              <span style={{ fontSize: "18px" }}>🛒</span>
              {element.content.menuCartShowSubtotal !== false && <span>$29.99</span>}
              {element.content.menuCartShowCount !== false && (
                <span style={{ position: "absolute", top: "-8px", right: "-10px", minWidth: "16px", height: "16px", borderRadius: "9999px", background: "#ef4444", color: "#fff", fontSize: "9px", fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", padding: "0 4px" }}>2</span>
              )}
            </a>
          </div>
        );
      case ElementType.WC_PRODUCT_CATEGORIES: {
        const categoryColumns = element.content.categoriesColumns || "3";
        return (
          <div style={{ ...inlineStyle, width: "100%" } as React.CSSProperties}>
            <div style={{ display: "grid", gridTemplateColumns: `repeat(${categoryColumns}, minmax(0, 1fr))`, gap: "14px" }}>
              {["Ropa", "Calzado", "Accesorios", "Deportes", "Ofertas", "Novedades"].map((category, index) => (
                <a key={category} href="#" onClick={(e) => e.preventDefault()} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", padding: "16px", border: "1px solid #e2e8f0", borderRadius: "10px", background: index === 0 ? "#eef2ff" : "#fff", color: index === 0 ? "#4338ca" : "#334155", textDecoration: "none", fontSize: "13px", fontWeight: 600 }}>
                  <span>{category}</span>
                  {element.content.categoriesShowCount !== false && <span style={{ fontSize: "11px", color: "#94a3b8" }}>{6 - (index % 4)}</span>}
                </a>
              ))}
            </div>
          </div>
        );
      }
      case ElementType.WC_CROSS_SELLS:
        return (
          <div style={{ ...inlineStyle, width: "100%" } as React.CSSProperties}>
            <h3 style={{ fontSize: "18px", fontWeight: 700, margin: "0 0 14px" }}>También te puede interesar</h3>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: "14px" }}>
              {[1, 2, 3, 4].map((i) => (
                <div key={i} style={{ border: "1px solid #e2e8f0", borderRadius: "10px", padding: "12px", background: "#fff" }}>
                  <div style={{ height: "100px", borderRadius: "6px", background: "#f1f5f9", marginBottom: "8px" }} />
                  <div style={{ fontSize: "12px", fontWeight: 600 }}>Complemento {i}</div>
                  <div style={{ fontSize: "13px", fontWeight: 700, color: "#4f46e5", marginTop: "4px" }}>$14.99</div>
                </div>
              ))}
            </div>
          </div>
        );
      case ElementType.WC_UPSELLS:
        return (
          <div style={{ ...inlineStyle, width: "100%" } as React.CSSProperties}>
            <h3 style={{ fontSize: "18px", fontWeight: 700, margin: "0 0 14px" }}>Productos recomendados</h3>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "14px" }}>
              {[1, 2, 3].map((i) => (
                <div key={i} style={{ border: "1px solid #e2e8f0", borderRadius: "10px", padding: "12px", background: "#fff" }}>
                  <div style={{ height: "120px", borderRadius: "6px", background: "#f1f5f9", marginBottom: "8px" }} />
                  <div style={{ fontSize: "12px", fontWeight: 600 }}>Producto superior {i}</div>
                  <div style={{ fontSize: "13px", fontWeight: 700, color: "#4f46e5", marginTop: "4px" }}>$49.99</div>
                </div>
              ))}
            </div>
          </div>
        );
      case ElementType.POPUP:
        return <div style={{ ...inlineStyle, position: "relative", border: "2px dashed #818cf8", minHeight: "150px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" } as React.CSSProperties}>
          <span style={{ fontSize: "10px", color: "#818cf8", fontWeight: "600", textTransform: "uppercase", marginBottom: "4px" }}>Popup — Vista previa</span>
          <span style={{ fontSize: "11px", color: "#64748b" }}>{element.content.text || "Contenido del popup"}</span>
          {element.children && element.children.length > 0 && <div style={{ marginTop: "8px", width: "100%" }}>{element.children.map((child) => <RenderElement key={child.id} element={child} depth={depth + 1} activeElement={activeElement} selectedIds={selectedIds} onSelectElement={onSelectElement} onUpdateElement={onUpdateElement} onDeleteElement={onDeleteElement} onDuplicateElement={onDuplicateElement} onMoveElement={onMoveElement} onMoveElementTo={onMoveElementTo} onContextMenu={onContextMenu} editingId={editingId} setEditingId={setEditingId} wpMetaSimulation={wpMetaSimulation} dragOverId={dragOverId} setDragOverId={setDragOverId} onDrop={onDrop} onAddElement={onAddElement} calcInsertIndex={calcInsertIndex} onCopyStyle={onCopyStyle} onPasteStyle={onPasteStyle} hasCopiedStyle={hasCopiedStyle} device={device} readOnly={readOnly && !element.content.componentSlot} />)}</div>}
          <div style={{ position: "absolute", top: "8px", right: "12px", fontSize: "18px", color: "#94a3b8", cursor: "pointer" }}>&times;</div>
        </div>;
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
                  Arrastra elementos aquí para construir la plantilla (Skin) de cada ítem del Loop.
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
                <div key={child.id} style={isRow && !isNarrow ? { flex: "1 1 0%", minWidth: 0, minHeight: 0 } as React.CSSProperties : undefined}>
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
                  Arrastra widgets aqui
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
                El componente esta vacio.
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
      default: {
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
        return <div>Tipo desconocido</div>;
      }
    }
  };

  return (
    <div
      {...(isReadOnly ? { "data-ref-id": element.id } : { "data-el-id": element.id })}
      {...elementAttributes}
      data-selected={isSelected ? "true" : undefined}
      id={isReadOnly ? undefined : s.cssId || undefined}
      onClick={isReadOnly ? undefined : handleClick}
      onDoubleClick={isReadOnly ? undefined : handleDoubleClick}
      onContextMenu={isReadOnly ? undefined : (e) => onContextMenu(e, element)}
      draggable={!isReadOnly && !element.isLocked}
      onDragStart={isReadOnly ? undefined : handleDragStart}
      onDragOver={isReadOnly ? undefined : handleDragOverLocal}
      onDragLeave={isReadOnly ? undefined : handleDragLeaveLocal}
      onDrop={isReadOnly ? undefined : (element.type === ElementType.SECTION || element.type === ElementType.CAROUSEL || element.type === ElementType.CONTAINER || element.type === ElementType.COMPONENT ? handleDropLocal : handleDropWrapper)}
      className={`group relative vb-type-${element.type}${isReadOnly ? " vb-component-part" : ""}${assignedClassNames.length ? " " + assignedClassNames.join(" ") : ""}${localClassName ? " " + localClassName : ""}${s.customClass ? " " + s.customClass : ""}`}
      onMouseEnter={isReadOnly ? undefined : () => setIsHovered(true)}
      onMouseLeave={isReadOnly ? undefined : () => setIsHovered(false)}
      style={{
        position: "relative",
        pointerEvents: isReadOnly ? "none" : "auto",
        minWidth: "0",
        maxWidth: "100%",
        overflowWrap: "anywhere",
        wordBreak: "break-word",
        minHeight: element.type === ElementType.SECTION ? "80px" : undefined,
        opacity: element.isHidden ? 0.45 : undefined,
        transition: isReadOnly ? undefined : "outline 0.1s ease, box-shadow 0.15s ease",
        outline: isDragOver ? "2px solid #6366f1" : isActive ? "2px solid #6366f1" : isSelected ? "2px solid #10b981" : (isHovered ? "1px solid #818cf8" : undefined),
        outlineOffset: "2px",
        boxShadow: isActive ? "0 0 0 2px #6366f1, 0 0 0 4px rgba(99,102,241,0.2)" : isSelected ? "0 0 0 1px rgba(16,185,129,0.35)" : isDragOver ? "0 0 20px rgba(99,102,241,0.3)" : undefined,
        cursor: isReadOnly ? "inherit" : "pointer",
      }}
    >
      {(() => {
        const target = s.cssId && !isReadOnly
          ? `#${s.cssId.replace(/[^a-zA-Z0-9_-]/g, "")}`
          : isReadOnly
            ? `[data-ref-id="${element.id}"]`
            : `[data-el-id="${element.id}"]`;
        const stateRules = (["hover", "active", "focus", "visited", "checked"] as const)
          .flatMap((state) => {
            const stateStyle = s[state];
            if (!stateStyle || !Object.keys(stateStyle).length) return [];
            const declarations = styleToCssText(stateStyle);
            if (!declarations) return [];
            return pseudoStateSelectors(target, state).map(
              (selector) => `${selector}{${declarations}}`,
            );
          });
        const rules = [
          localClassCSS(element.id, element.style.localClass),
          s.customCss ? `${target}{${String(s.customCss).replace(/[<>]/g, "")}}` : "",
          ...stateRules,
        ].filter(Boolean).join("\n");
        return rules ? <style dangerouslySetInnerHTML={{ __html: rules }} /> : null;
      })()}
      {!isReadOnly && (
        <div className="absolute -left-6 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity z-10 cursor-grab active:cursor-grabbing" style={{ pointerEvents: "auto" }}>
          <GripVertical className="w-4 h-4 text-slate-300" />
        </div>
      )}

      {isSelected && !isActive && (
        <span
          className="absolute -top-2 -left-2 z-20 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-[9px] font-bold text-white shadow"
          aria-hidden="true"
        >
          ✓
        </span>
      )}
      {renderContent()}

      {isActive && (
        <div className="absolute -top-7 right-0 flex items-center bg-white border border-slate-200 rounded-lg shadow-md px-1 py-0.5 space-x-0.5 opacity-0 group-hover:opacity-100 transition-opacity z-20" style={{ pointerEvents: "auto" }}>
          <button onClick={(e) => { e.stopPropagation(); onMoveElement(element.id, "up"); }} className="p-1 rounded hover:bg-slate-100 text-slate-500 cursor-pointer"><ArrowUp className="w-3 h-3" /></button>
          <button onClick={(e) => { e.stopPropagation(); onMoveElement(element.id, "down"); }} className="p-1 rounded hover:bg-slate-100 text-slate-500 cursor-pointer"><ArrowDown className="w-3 h-3" /></button>
          <button onClick={(e) => { e.stopPropagation(); if (onDuplicateElement) { onDuplicateElement(element.id); } else { const clone = JSON.parse(JSON.stringify(element)); clone.id = `el-${crypto.randomUUID().replace(/-/g, "").substring(0, 12)}`; onUpdateElement(element.id, { children: [...(element.children || []), clone] }); } }} className="p-1 rounded hover:bg-slate-100 text-slate-500 cursor-pointer"><Copy className="w-3 h-3" /></button>
          {onCopyStyle && <button onClick={(e) => { e.stopPropagation(); onCopyStyle(); }} className="p-1 rounded hover:bg-indigo-100 text-indigo-500 cursor-pointer" title="Copiar estilos (Ctrl+Shift+C)"><Clipboard className="w-3 h-3" /></button>}
          {onPasteStyle && hasCopiedStyle && <button onClick={(e) => { e.stopPropagation(); onPasteStyle(); }} className="p-1 rounded hover:bg-indigo-100 text-indigo-500 cursor-pointer" title="Pegar estilos (Ctrl+Shift+V)"><ClipboardCheck className="w-3 h-3" /></button>}
          <button onClick={(e) => { e.stopPropagation(); if (!element.isLocked) onDeleteElement(element.id); }} className="p-1 rounded hover:bg-red-100 text-red-500 cursor-pointer"><Trash2 className="w-3 h-3" /></button>
        </div>
      )}

      {!isReadOnly && (
        <>
          <div className={`absolute -top-5 left-0 text-white text-[8px] font-medium px-2 py-0.5 rounded-t-md z-20 uppercase tracking-wider transition-opacity ${isActive ? "bg-indigo-500 opacity-100" : "bg-slate-600 opacity-0 group-hover:opacity-100"}`} style={{ pointerEvents: "none" }}>
            {element.type === ElementType.COMPONENT ? "componente" : element.type.replace(/_/g, " ")}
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
          {(s.motionSticky ||
            s.motionParallax ||
            s.motionEntrance ||
            s.motionScrollVertical ||
            s.motionScrollHorizontal ||
            s.motionScrollRotate ||
            s.motionScrollScale ||
            s.motionScrollBlur ||
            s.motionScrollOpacity ||
            s.motionMouseTilt ||
            s.motionMouseTrack ||
            (s.motionScrollSnap && s.motionScrollSnap !== "none")) && (
            <div className={`absolute -top-5 left-24 text-white text-[7px] font-medium px-1.5 py-0.5 rounded-t-md z-20 uppercase transition-opacity ${isActive ? "bg-purple-500 opacity-100" : "bg-purple-600 opacity-0 group-hover:opacity-100"}`} style={{ pointerEvents: "none" }}>
              {s.motionSticky
                ? "Sticky"
                : s.motionParallax
                  ? "Parallax"
                  : s.motionMouseTilt || s.motionMouseTrack
                    ? "Mouse"
                    : s.motionScrollSnap && s.motionScrollSnap !== "none"
                      ? "Snap"
                      : "Motion"}
            </div>
          )}
          {s.responsive && (s.responsive.tablet || s.responsive.mobile) && (
            <div className={`absolute -top-5 left-40 text-white text-[7px] font-medium px-1.5 py-0.5 rounded-t-md z-20 uppercase transition-opacity ${isActive ? "bg-cyan-500 opacity-100" : "bg-cyan-600 opacity-0 group-hover:opacity-100"}`} style={{ pointerEvents: "none" }}>
              Resp
            </div>
          )}
        </>
      )}
    </div>
  );
}

function ContextMenu({ x, y, element, onAction, onClose }: { x: number; y: number; element: PageElement; onAction: (action: string) => void; onClose: () => void }) {
  const { saveTemplate } = useSavedTemplates();
  const hasWp = typeof window !== "undefined" && !!(window as any).velocita_wp_config;
  const items = [
    { label: "Editar contenido", action: "edit" },
    { label: "Duplicar", action: "duplicate" },
    { label: "Guardar como plantilla", action: "save_template" },
    ...(hasWp ? [{ label: "Hacer widget global", action: "make_global" }] : []),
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
