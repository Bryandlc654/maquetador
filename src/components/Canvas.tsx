import React, { useState, useCallback, useRef, memo, useEffect } from "react";
import { Trash2, ArrowUp, ArrowDown, Copy, GripVertical, Box, Clipboard, ClipboardCheck, Save, Plus, XIcon, FolderOpen, Sparkles, LayoutGrid, Bold, Italic, Underline, List, ListOrdered, Link as LinkIcon, AlignLeft, AlignCenter, AlignRight, AlignJustify, Unlink, EyeOff } from "lucide-react";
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
import { isWidgetDisabled, useWidgetVisibilityStore } from "../store/widgetVisibilityStore";
import { FormPreview } from "./widgets/FormPreview";
import { MenuPreview, ThemePreview } from "./widgets/ThemePreviews";
import { renderWidgetContent } from "./canvas/renderWidgetContent";
import { __ } from "../i18n";
import { promptDialog } from "../utils/dialogs";

/** Serializes a partial element style into a CSS declaration block for
 *  editor-only pseudo-state previews (:hover / :active). */
function styleToCssText(style: Partial<PageElement["style"]>): string {
  const css = buildInlineStyle(style as PageElement["style"]);
  return Object.entries(css)
    .filter(([, value]) => value !== undefined && value !== null && value !== "")
    .map(([key, value]) => `${key.replace(/[A-Z]/g, (m) => "-" + m.toLowerCase())}:${value}`)
    .join(";");
}

/** Etiquetas legibles para el nombre accesible de los nodos del Canvas. */
const CANVAS_NODE_LABELS: Record<string, string> = {
  [ElementType.SECTION]: "Seccion",
  [ElementType.CONTAINER]: "Contenedor",
  [ElementType.HEADING]: "Encabezado",
  [ElementType.PARAGRAPH]: "Parrafo",
  [ElementType.BUTTON]: "Boton",
  [ElementType.IMAGE]: "Imagen",
  [ElementType.STAT_CARD]: "Estadistica",
  [ElementType.POST_LIST]: "Lista de posts",
  [ElementType.HTML_BLOCK]: "HTML",
  [ElementType.SITE_LOGO]: "Logotipo",
  [ElementType.DIVIDER]: "Separador",
  [ElementType.SPACER]: "Espaciador",
  [ElementType.VIDEO]: "Video",
  [ElementType.ICON_BOX]: "Icono y texto",
  [ElementType.ACCORDION]: "Acordeon",
  [ElementType.TABS]: "Pestanas",
  [ElementType.FORM]: "Formulario",
  [ElementType.COMPONENT]: "Componente",
};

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
  /** Reparentado accesible (Ctrl+Mayús+←/→) desde el menú contextual. */
  onReparent?: (direction: "into" | "out", elementId?: string) => void;
  /** Kits de arranque para página vacía (solo presentación). */
  starterKits?: React.ReactNode;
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
  onReparent,
  starterKits,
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
    // Auto-scroll when dragging near edges. `#canvas-inner` es el marco de la
    // pagina (overflow visible); el scroll real vive en su contenedor padre.
    // Los bordes se miden sobre el scrollport, no sobre el contenido completo:
    // si no, en paginas altas el auto-scroll solo se activaba al final del todo.
    const canvas = document.getElementById("canvas-inner");
    const scroller = canvas?.parentElement;
    if (scroller) {
      const rect = scroller.getBoundingClientRect();
      const scrollSpeed = 10;
      const edgeSize = 50;
      if (e.clientY < rect.top + edgeSize) scroller.scrollBy(0, -scrollSpeed);
      else if (e.clientY > rect.bottom - edgeSize) scroller.scrollBy(0, scrollSpeed);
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
    // El lienzo tiene varios contenedores anidados con onDrop (EmptyCanvas,
    // #canvas-inner y el wrapper). Sin detener la propagación, un solo drop
    // inserta el widget una vez por cada ancestro (el bug de "arrastro uno y
    // aparecen tres").
    e.preventDefault();
    e.stopPropagation();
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
            {elements.length === 0 && starterKits}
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
            } else if (action === "reparent_into") {
              onReparent?.("into", contextMenu.element.id);
            } else if (action === "reparent_out") {
              onReparent?.("out", contextMenu.element.id);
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
  onSelectElement: (el: PageElement | null, multi?: boolean) => void;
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
  const disabledWidgets = useWidgetVisibilityStore((state) => state.disabled);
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

  const handleWrapperKeyDown = useCallback((event: React.KeyboardEvent<HTMLDivElement>) => {
    if (isReadOnly) return;
    const target = event.target as HTMLElement | null;
    // Solo cuando el foco está en el wrapper, nunca en controles o texto editable.
    if (!target || target !== event.currentTarget) return;
    if (
      target.isContentEditable ||
      target.tagName === "INPUT" ||
      target.tagName === "TEXTAREA" ||
      target.tagName === "SELECT" ||
      target.tagName === "BUTTON" ||
      target.tagName === "A"
    ) return;

    // Abrir el menú contextual por teclado (Shift+F10 o tecla Menú).
    if (event.key === "ContextMenu" || (event.shiftKey && event.key === "F10")) {
      event.preventDefault();
      event.stopPropagation();
      const rect = event.currentTarget.getBoundingClientRect();
      event.currentTarget.dispatchEvent(new MouseEvent("contextmenu", {
        bubbles: true,
        cancelable: true,
        clientX: Math.round(rect.left + 16),
        clientY: Math.round(rect.top + 16),
      }));
      return;
    }

    if (event.key === "Enter" || event.key === " " || event.key === "Spacebar") {
      event.preventDefault();
      event.stopPropagation();
      onSelectElement(element, event.ctrlKey || event.metaKey || event.shiftKey);
      return;
    }
    if (event.key === "Escape") {
      if (!isActive && !isSelected) return;
      event.preventDefault();
      event.stopPropagation();
      onSelectElement(null);
      return;
    }
    if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault();
      event.stopPropagation();
      if (!element.isLocked) onDeleteElement(element.id);
    }
  }, [element, isActive, isReadOnly, isSelected, onDeleteElement, onSelectElement]);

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
      product_title: wpMetaSimulation.woo_title || "Camiseta Premium Velocity",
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
    void promptDialog({
      title: __("Insertar enlace"),
      label: __("URL del enlace"),
      defaultValue: "https://",
      placeholder: "https://",
      confirmLabel: __("Insertar"),
    }).then((raw) => {
      if (raw === null) return;
      const trimmed = raw.trim();
      if (!trimmed) return;
      const url = /^(https?:|mailto:|tel:|\/|#)/i.test(trimmed) ? trimmed : `https://${trimmed}`;
      runRichCommand("createLink", url);
    });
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
      <button type="button" title={__("Negrita (Ctrl+B)")} onClick={() => runRichCommand("bold")} className="vb-rich-btn"><Bold className="w-3.5 h-3.5" /></button>
      <button type="button" title={__("Cursiva (Ctrl+I)")} onClick={() => runRichCommand("italic")} className="vb-rich-btn"><Italic className="w-3.5 h-3.5" /></button>
      <button type="button" title={__("Subrayado (Ctrl+U)")} onClick={() => runRichCommand("underline")} className="vb-rich-btn"><Underline className="w-3.5 h-3.5" /></button>
      <span className="w-px h-4 bg-slate-200" />
      <button type="button" title={__("Enlace")} onClick={handleRichLink} className="vb-rich-btn"><LinkIcon className="w-3.5 h-3.5" /></button>
      <button type="button" title={__("Quitar enlace")} onClick={() => runRichCommand("unlink")} className="vb-rich-btn"><Unlink className="w-3.5 h-3.5" /></button>
      {allowLists && (
        <>
          <span className="w-px h-4 bg-slate-200" />
          <button type="button" title={__("Lista con viñetas")} onClick={() => runRichCommand("insertUnorderedList")} className="vb-rich-btn"><List className="w-3.5 h-3.5" /></button>
          <button type="button" title={__("Lista numerada")} onClick={() => runRichCommand("insertOrderedList")} className="vb-rich-btn"><ListOrdered className="w-3.5 h-3.5" /></button>
        </>
      )}
      <span className="w-px h-4 bg-slate-200" />
      <button type="button" title={__("Alinear izquierda")} onClick={() => applyRichAlign("left")} className="vb-rich-btn"><AlignLeft className="w-3.5 h-3.5" /></button>
      <button type="button" title={__("Centrar")} onClick={() => applyRichAlign("center")} className="vb-rich-btn"><AlignCenter className="w-3.5 h-3.5" /></button>
      <button type="button" title={__("Alinear derecha")} onClick={() => applyRichAlign("right")} className="vb-rich-btn"><AlignRight className="w-3.5 h-3.5" /></button>
      <button type="button" title={__("Justificar")} onClick={() => applyRichAlign("justify")} className="vb-rich-btn"><AlignJustify className="w-3.5 h-3.5" /></button>
    </div>
  );

  const renderContent = () =>
    renderWidgetContent({
      RenderElement,
      accordionOpen,
      activeElement,
      activeTab,
      calcInsertIndex,
      carouselIndex,
      components,
      countdownTarget,
      counterValue,
      customIcons,
      depth,
      device,
      dragOverId,
      editingId,
      element,
      handleBlur,
      handleDragLeaveLocal,
      handleDragOverLocal,
      handleDropLocal,
      handleRichKeyDown,
      handleRichPaste,
      hasCopiedStyle,
      inlineStyle,
      innerInlineStyle,
      isActive,
      isEditing,
      isHovered,
      loopItems,
      onAddElement,
      onContextMenu,
      onCopyStyle,
      onDeleteElement,
      onDrop,
      onDuplicateElement,
      onMoveElement,
      onMoveElementTo,
      onPasteStyle,
      onSelectElement,
      onUpdateElement,
      readOnly,
      remaining,
      resolveText,
      richEditorRef,
      richToolbar,
      s,
      selectedIds,
      setAccordionOpen,
      setActiveTab,
      setCarouselIndex,
      setDragOverId,
      setEditingId,
      setSliderIndex,
      sliderIndex,
      templates,
      wpMetaSimulation,
    });

  const nodeLabelText = CANVAS_NODE_LABELS[element.type] || element.type.replace(/_/g, " ");
  const nodeExcerptSource = [
    element.content.text,
    element.content.label,
    element.content.subtext,
    element.content.alt,
    element.content.url,
  ].find((value): value is string => typeof value === "string" && value.trim().length > 0);
  const nodeExcerpt = nodeExcerptSource
    ? resolveText(nodeExcerptSource).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 60)
    : "";
  const nodeStates = [
    isActive || isSelected ? __("seleccionado") : "",
    element.isLocked ? __("bloqueado") : "",
    element.isHidden ? __("oculto") : "",
  ].filter(Boolean).join(", ");
  const nodeAriaLabel = `${__(nodeLabelText)}${nodeExcerpt ? `: ${nodeExcerpt}` : ""}${nodeStates ? ` (${nodeStates})` : ""}`;

  return (
    <div
      {...(isReadOnly ? { "data-ref-id": element.id } : { "data-el-id": element.id })}
      {...elementAttributes}
      data-selected={isSelected ? "true" : undefined}
      role="group"
      aria-label={nodeAriaLabel}
      aria-disabled={isReadOnly || element.isLocked ? true : undefined}
      aria-current={isActive ? "true" : undefined}
      tabIndex={isReadOnly ? -1 : 0}
      onKeyDown={isReadOnly ? undefined : handleWrapperKeyDown}
      id={isReadOnly ? undefined : s.cssId || undefined}
      onClick={isReadOnly ? undefined : handleClick}
      onDoubleClick={isReadOnly ? undefined : handleDoubleClick}
      onContextMenu={isReadOnly ? undefined : (e) => onContextMenu(e, element)}
      draggable={!isReadOnly && !element.isLocked}
      onDragStart={isReadOnly ? undefined : handleDragStart}
      onDragOver={isReadOnly ? undefined : handleDragOverLocal}
      onDragLeave={isReadOnly ? undefined : handleDragLeaveLocal}
      onDrop={isReadOnly ? undefined : (element.type === ElementType.SECTION || element.type === ElementType.CAROUSEL || element.type === ElementType.CONTAINER || element.type === ElementType.COMPONENT ? handleDropLocal : handleDropWrapper)}
      className={`velocita-canvas-node group relative vb-type-${element.type}${isReadOnly ? " vb-component-part" : ""}${assignedClassNames.length ? " " + assignedClassNames.join(" ") : ""}${localClassName ? " " + localClassName : ""}${s.customClass ? " " + s.customClass : ""}`}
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
          <GripVertical aria-hidden="true" className="w-4 h-4 text-slate-300" />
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
      {isWidgetDisabled(String(element.type), disabledWidgets) ? (
        <div
          role="status"
          className="flex items-center gap-3 rounded-xl border border-dashed border-amber-300 bg-amber-50/80 px-4 py-3 text-left"
        >
          <EyeOff className="h-4 w-4 shrink-0 text-amber-600" />
          <span className="min-w-0">
            <strong className="block text-[11px] font-bold text-amber-800">
              {__("Widget desactivado")}
            </strong>
            <span className="mt-0.5 block text-[10px] leading-relaxed text-amber-700">
              {__("Su configuración se conserva. Reactívalo desde Más → Gestor de elementos.")}
            </span>
          </span>
        </div>
      ) : (
        renderContent()
      )}

      {isActive && (
        <div className="absolute -top-7 right-0 flex items-center bg-white border border-slate-200 rounded-lg shadow-md px-1 py-0.5 space-x-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity z-20" style={{ pointerEvents: "auto" }}>
          <button type="button" onClick={(e) => { e.stopPropagation(); onMoveElement(element.id, "up"); }} className="shrink-0 rounded p-1.5 hover:bg-slate-100 vbe-text-muted cursor-pointer" aria-label={__("Mover elemento arriba")} title={__("Mover elemento arriba")}><ArrowUp aria-hidden="true" className="w-3 h-3" /></button>
          <button type="button" onClick={(e) => { e.stopPropagation(); onMoveElement(element.id, "down"); }} className="shrink-0 rounded p-1.5 hover:bg-slate-100 vbe-text-muted cursor-pointer" aria-label={__("Mover elemento abajo")} title={__("Mover elemento abajo")}><ArrowDown aria-hidden="true" className="w-3 h-3" /></button>
          <button type="button" onClick={(e) => { e.stopPropagation(); if (onDuplicateElement) { onDuplicateElement(element.id); } else { const clone = JSON.parse(JSON.stringify(element)); clone.id = `el-${crypto.randomUUID().replace(/-/g, "").substring(0, 12)}`; onUpdateElement(element.id, { children: [...(element.children || []), clone] }); } }} className="shrink-0 rounded p-1.5 hover:bg-slate-100 vbe-text-muted cursor-pointer" aria-label={__("Duplicar elemento")} title={__("Duplicar elemento")}><Copy aria-hidden="true" className="w-3 h-3" /></button>
          {onCopyStyle && <button type="button" onClick={(e) => { e.stopPropagation(); onCopyStyle(); }} className="shrink-0 rounded p-1.5 hover:bg-indigo-100 text-indigo-500 cursor-pointer" aria-label={__("Copiar estilos (Ctrl+Shift+C)")} title={__("Copiar estilos (Ctrl+Shift+C)")}><Clipboard aria-hidden="true" className="w-3 h-3" /></button>}
          {onPasteStyle && hasCopiedStyle && <button type="button" onClick={(e) => { e.stopPropagation(); onPasteStyle(); }} className="shrink-0 rounded p-1.5 hover:bg-indigo-100 text-indigo-500 cursor-pointer" aria-label={__("Pegar estilos (Ctrl+Shift+V)")} title={__("Pegar estilos (Ctrl+Shift+V)")}><ClipboardCheck aria-hidden="true" className="w-3 h-3" /></button>}
          <button type="button" onClick={(e) => { e.stopPropagation(); if (!element.isLocked) onDeleteElement(element.id); }} className="shrink-0 rounded p-1.5 hover:bg-red-100 text-red-500 cursor-pointer" aria-label={__("Eliminar elemento")} title={__("Eliminar elemento")}><Trash2 aria-hidden="true" className="w-3 h-3" /></button>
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
              {__("Global")}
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
              {__("Resp")}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function ContextMenu({ x, y, element, onAction, onClose }: { x: number; y: number; element: PageElement; onAction: (action: string) => void; onClose: () => void }) {
  const { saveTemplate } = useSavedTemplates();
  const menuRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const items = (): HTMLElement[] => {
      const nodes: HTMLElement[] = [];
      menuRef.current?.querySelectorAll('[role="menuitem"]').forEach((node) => {
        if (node instanceof HTMLElement) nodes.push(node);
      });
      return nodes;
    };
    items()[0]?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeRef.current();
        return;
      }
      if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
      const list = items();
      if (list.length === 0) return;
      event.preventDefault();
      const current = list.indexOf(document.activeElement as HTMLElement);
      let next = current;
      if (event.key === "ArrowDown") next = (current + 1) % list.length;
      else if (event.key === "ArrowUp") next = (current - 1 + list.length) % list.length;
      else if (event.key === "Home") next = 0;
      else if (event.key === "End") next = list.length - 1;
      list[Math.max(0, next)]?.focus();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      if (previousFocus && previousFocus.isConnected) previousFocus.focus();
    };
  }, []);

  const hasWp = typeof window !== "undefined" && !!(window as any).velocita_wp_config;
  const items = [
    { label: "Editar contenido", action: "edit" },
    { label: "Duplicar", action: "duplicate" },
    { label: "Mover dentro del contenedor anterior", action: "reparent_into" },
    { label: "Mover fuera al siguiente contenedor", action: "reparent_out" },
    { label: "Guardar como plantilla", action: "save_template" },
    ...(hasWp ? [{ label: "Hacer widget global", action: "make_global" }] : []),
    { label: "Eliminar", action: "delete", danger: true },
  ];
  const handleAction = (action: string) => {
    if (action === "save_template") {
      void promptDialog({
        title: __("Guardar como plantilla"),
        label: __("Nombre de la plantilla"),
        defaultValue: element.type.replace(/_/g, " "),
        required: true,
        confirmLabel: __("Guardar"),
      }).then((name) => {
        if (name) { saveTemplate(name, [element]); onClose(); }
      });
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
      <div
        ref={menuRef}
        role="menu"
        aria-label={__("Acciones del elemento")}
        className="fixed z-50 bg-white border border-slate-200 rounded-xl shadow-2xl py-1 w-56"
        style={{ left: x, top: y }}
      >
        <div className="px-3 py-1.5 border-b border-slate-100"><span className="text-[10px] vbe-text-muted font-medium">{element.type.replace(/_/g, " ")}</span></div>
        {items.map((item) => (
          <button
            key={item.action}
            type="button"
            role="menuitem"
            tabIndex={-1}
            onClick={() => handleAction(item.action)}
            className={`w-full text-start px-3 py-2 text-xs flex items-center space-x-2 transition-colors cursor-pointer ${item.danger ? "text-red-600 hover:bg-red-50" : "text-slate-600 hover:bg-slate-50"}`}
          >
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
      <div className="p-4" data-vb-dropzone="canvas-empty" onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); onDragOver(e); }} onDragLeave={() => setIsDragOver(false)} onDrop={(e) => { setIsDragOver(false); onDrop(e); }}>
        <div className={`w-full border-2 border-dashed rounded-xl transition-all duration-150 px-4 py-8 flex items-center justify-center gap-3 ${isDragOver ? "border-indigo-400 bg-indigo-50/50" : "border-slate-200 bg-transparent"}`}>
          <button type="button" onClick={() => onAddElement(ElementType.SECTION)} className="w-8 h-8 rounded-full bg-slate-100 hover:bg-indigo-100 flex items-center justify-center hover:scale-105 transition-transform cursor-pointer" aria-label={__("Agregar seccion")} title={__("Agregar seccion")}><Plus aria-hidden="true" className="w-4 h-4 text-slate-400 hover:text-indigo-600" /></button>
          <span className="text-[11px] vbe-text-muted">{__("Arrastra widgets aqui")}</span>
        </div>
      </div>
    );
  }
  return (
    <div className="flex items-center justify-center min-h-full p-8">
      <div
        data-vb-dropzone="canvas-empty"
        className={`w-full min-h-[160px] flex flex-col items-center justify-center gap-4 border-2 border-dashed rounded-xl transition-all duration-150 px-8 py-12 ${isDragOver ? "border-indigo-400 bg-indigo-50/50" : "border-slate-200 bg-transparent"}`}
        onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); onDragOver(e); }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={(e) => { setIsDragOver(false); onDrop(e); }}
      >
        <div className="flex gap-3">
          <button onClick={() => onAddElement(ElementType.SECTION)} className="w-10 h-10 rounded-full bg-slate-100 hover:bg-indigo-100 flex items-center justify-center hover:scale-105 transition-transform cursor-pointer" title={__("Agregar seccion")}><Plus className="w-5 h-5 vbe-text-muted hover:text-indigo-600" /></button>
          <button onClick={() => onAddSectionWithLayout("2-col")} className="w-10 h-10 rounded-full bg-slate-100 hover:bg-indigo-100 flex items-center justify-center hover:scale-105 transition-transform cursor-pointer" title={__("Diseno 2 columnas")}><LayoutGrid className="w-4 h-4 vbe-text-muted hover:text-indigo-600" /></button>
          <button onClick={onOpenTemplates} className="w-10 h-10 rounded-full bg-slate-100 hover:bg-indigo-100 flex items-center justify-center hover:scale-105 transition-transform cursor-pointer" title={__("Plantillas")}><FolderOpen className="w-5 h-5 vbe-text-muted hover:text-indigo-600" /></button>
        </div>
        <p className="text-xs vbe-text-muted italic">{__("Arrastra un widget aqui o elige una opcion")}</p>
        <div className="grid grid-cols-3 gap-2 w-full max-w-xs">
          {(["1-col", "2-col", "3-col"] as const).map((layout) => (
            <button key={layout} onClick={() => onAddSectionWithLayout(layout)} className="flex flex-col items-center justify-center bg-white border border-slate-200 rounded-lg p-2 hover:border-indigo-300 hover:shadow-sm transition-all cursor-pointer">
              <div className="flex w-full gap-0.5 h-3 mb-1.5">
                {layout === "1-col" ? <div className="flex-1 bg-slate-200 rounded-sm" /> : layout === "2-col" ? <><div className="flex-1 bg-slate-200 rounded-sm" /><div className="flex-1 bg-slate-200 rounded-sm" /></> : <><div className="flex-1 bg-slate-200 rounded-sm" /><div className="flex-1 bg-slate-200 rounded-sm" /><div className="flex-1 bg-slate-200 rounded-sm" /></>}
              </div>
              <span className="text-[10px] font-medium vbe-text-muted">{layout === "1-col" ? "1 Col" : layout === "2-col" ? "2 Cols" : "3 Cols"}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export default memo(Canvas);
