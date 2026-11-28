import React, { useState, useCallback, memo, useEffect, useMemo, useRef } from "react";
import { ContainerPanel } from "./inspector/ContainerPanel";
import { SectionPanel } from "./inspector/SectionPanel";
import { QueryBuilderPanel } from "./inspector/QueryBuilderPanel";
import { useWpMedia } from "../hooks/useWpMedia";
import {
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Copy,
  Layers,
  Type,
  Palette,
  SlidersHorizontal,
  Wand2,
  ChevronDown,
  ChevronRight,
  Sparkles,
  Zap,
  ExternalLink,
  Code,
  Link2,
  Image as ImageIcon,
  Hash,
  BarChart3,
  List,
  LayoutGrid,
  LayoutTemplate,
  ShoppingBag,
  ShoppingCart,
  CreditCard,
  Tag,
  Star,
  X,
  Boxes,
  Menu as MenuIcon,
  ClipboardPaste,
  Search,
  Clock,
  Pencil,
} from "lucide-react";
import { ElementType, PageElement, ElementStyle, ElementStateName } from "../types";
import { generateId, defaultStyles } from "../data";
import { getDefaultStyle } from "../utils/styleBuilder";
import { isValidCustomAttributeName } from "../utils/customAttributes";
import { useUIStore } from "../store/uiStore";
import { InteractionsPanel } from "./inspector/InteractionsPanel";
import ColorPicker from "./inspector/ColorPicker";
import SpacingControl from "./inspector/SpacingControl";
import FontSelector from "./inspector/FontSelector";
import { IconPicker } from "./inspector/IconPicker";
import { DynamicTagPicker } from "./inspector/DynamicTagPicker";
import SelectControl from "./inspector/SelectControl";
import AlignmentControl from "./inspector/AlignmentControl";
import {
  FONT_SIZES,
  FONT_WEIGHTS,
  BORDER_STYLES,
  BOX_SHADOWS,
  POSITION_OPTIONS,
  SPACING_PRESETS,
} from "../utils/styleBuilder";
import { mergeLocalOverrides } from "../utils/styleBuilder";
import { getMergedClassStyles } from "../utils/styleBuilder";
import { ContentPropertiesPanel } from "./inspector/ContentPropertiesPanel";
import { ComponentRegistry } from "../core/registry/ComponentRegistry";
import {
  CLASS_STYLE_KEYS,
  classDomName,
  elementClassIds,
  useClassesStore,
} from "../store/classesStore";
import ClassStyleEditor from "./inspector/ClassStyleEditor";
import VariableApplier from "./inspector/VariableApplier";
import { useComponentsStore, collectOverrideTargets } from "../store/componentsStore";
import { useGlobalsStore, findGlobal } from "../store/globalsStore";
import { useSelectionStore } from "../store/selectionStore";
import { FormBuilderPanel } from "./inspector/FormBuilderPanel";

// Map de strings a componentes para los iconos del registry
const IconMap: Record<string, React.ElementType> = {
  Plus, Trash2, ArrowUp, ArrowDown, Copy, Layers, Type, Palette, SlidersHorizontal,
  Wand2, ChevronDown, ChevronRight, Sparkles, Zap, ExternalLink, Code, Link2,
  Image: ImageIcon, Hash, BarChart3, List, LayoutGrid, LayoutTemplate,
  ShoppingBag, ShoppingCart, CreditCard, Tag, Star, Menu: MenuIcon
};

interface SidebarProps {
  onAddElement: (type: ElementType | string) => void;
  activeElement: PageElement | null;
  onUpdateElement: (id: string, updated: Partial<PageElement>) => void;
  onDeleteElement: (id: string) => void;
  onMoveElement: (id: string, direction: "up" | "down") => void;
  onDuplicateElement?: (id: string) => void;
  onGenerateAIBlock: (prompt: string, type: string) => void;
  isGeneratingAI: boolean;
  aiMessage?: string | null;
  onImportTemplate: (name: string) => void;
  onConfigurePopup?: () => void;
  onManageClasses?: () => void;
  onManageVariables?: () => void;
  onInsertComponent?: (componentId: string) => void;
  onInsertGlobal?: (globalId: string) => void;
  onEditComponent?: (componentId: string) => void;
  onUnlinkComponent?: (element: PageElement) => void;
  onSyncGlobal?: (globalId: string, element: PageElement) => Promise<boolean>;
  device?: "desktop" | "tablet" | "mobile";
  onDeleteSelection?: () => void;
  onDuplicateSelection?: () => void;
  onMoveSelection?: (direction: "up" | "down") => void;
  onCopySelection?: () => void;
  onPasteElements?: () => void;
  canPasteElements?: boolean;
}

type InspectorTab = "content" | "style" | "advanced" | "interactions";
type SidebarMode = "widgets" | "inspector" | "ai";

type ContentFieldKey = keyof PageElement["content"];

interface ContentFieldDef {
  key: ContentFieldKey;
  label: string;
  multiline?: boolean;
  placeholder?: string;
  dynamic?: boolean;
}

/**
 * Content fields for widgets that do not have a bespoke editor below.
 * Keeps the inspector useful for every text-based block instead of showing
 * an empty "Contenido" tab.
 */
const GENERIC_CONTENT_FIELDS: Partial<Record<string, ContentFieldDef[]>> = {
  [ElementType.HEADING]: [{ key: "text", label: "Texto", multiline: true, dynamic: true }],
  [ElementType.PARAGRAPH]: [{ key: "text", label: "Texto", multiline: true, dynamic: true }],
  [ElementType.BLOCKQUOTE]: [
    { key: "text", label: "Cita", multiline: true, dynamic: true },
    { key: "subtext", label: "Autor", placeholder: "Nombre del autor" },
  ],
  [ElementType.ICON_BOX]: [
    { key: "text", label: "Titulo", dynamic: true },
    { key: "subtext", label: "Descripcion", multiline: true },
  ],
  [ElementType.TESTIMONIAL]: [
    { key: "text", label: "Testimonio", multiline: true, dynamic: true },
    { key: "subtext", label: "Nombre del cliente" },
    { key: "url", label: "Avatar (URL)", placeholder: "https://..." },
  ],
  [ElementType.ACCORDION]: [
    { key: "text", label: "Titulo / Pregunta" },
    { key: "subtext", label: "Respuesta", multiline: true },
  ],
  [ElementType.TABS]: [{ key: "text", label: "Contenido de la pestana activa", multiline: true }],
  [ElementType.CTA]: [
    { key: "text", label: "Titulo", dynamic: true },
    { key: "subtext", label: "Descripcion", multiline: true },
    { key: "label", label: "Texto del boton" },
    { key: "linkUrl", label: "URL del boton", placeholder: "https://..." },
  ],
  [ElementType.ALERT]: [
    { key: "text", label: "Titulo", dynamic: true },
    { key: "subtext", label: "Detalle", multiline: true },
  ],
  [ElementType.PRICE_TABLE]: [
    { key: "text", label: "Nombre del plan" },
    { key: "statSuffix", label: "Moneda / prefijo", placeholder: "$" },
    { key: "statValue", label: "Precio", placeholder: "29" },
    { key: "subtext", label: "Caracteristicas (una por linea o separadas por comas)", multiline: true },
  ],
  [ElementType.FLIP_BOX]: [
    { key: "text", label: "Texto frontal" },
    { key: "subtext", label: "Texto trasero", multiline: true },
  ],
  [ElementType.TEAM_MEMBER]: [
    { key: "text", label: "Nombre" },
    { key: "subtext", label: "Cargo" },
    { key: "url", label: "Foto (URL)", placeholder: "https://..." },
  ],
  [ElementType.PROGRESS_BAR]: [
    { key: "text", label: "Habilidad" },
    { key: "statValue", label: "Porcentaje (0-100)", placeholder: "75" },
  ],
  [ElementType.COUNTER]: [
    { key: "text", label: "Etiqueta" },
    { key: "statValue", label: "Valor", placeholder: "1500" },
    { key: "statSuffix", label: "Sufijo", placeholder: "+" },
  ],
  [ElementType.STAR_RATING]: [{ key: "statValue", label: "Estrellas (1-5)", placeholder: "5" }],
  [ElementType.MENU_ANCHOR]: [{ key: "text", label: "ID de ancla", placeholder: "mi-seccion" }],
  [ElementType.DIVIDER]: [{ key: "text", label: "Texto central (opcional)" }],
  [ElementType.GALLERY]: [{ key: "text", label: "URLs de imagenes (separadas por comas)", multiline: true }],
  [ElementType.GOOGLE_MAPS]: [{ key: "url", label: "URL del mapa", placeholder: "https://maps.google.com/..." }],
  [ElementType.SITE_LOGO]: [
    { key: "url", label: "Logo (URL)" },
    { key: "linkUrl", label: "Enlace del logo", placeholder: "https://..." },
    { key: "alt", label: "Texto alternativo" },
  ],
  [ElementType.VIDEO]: [{ key: "url", label: "URL del video", placeholder: "https://.../video.mp4" }],
  [ElementType.AUDIO]: [{ key: "url", label: "URL del audio", placeholder: "https://.../audio.mp3" }],
  [ElementType.COUNTDOWN]: [{ key: "text", label: "Fecha objetivo (YYYY-MM-DD)", placeholder: "2027-01-01" }],
  [ElementType.SEARCH]: [{ key: "text", label: "Placeholder del buscador", placeholder: "Buscar..." }],
  [ElementType.LOGIN]: [
    { key: "text", label: "Titulo" },
    { key: "subtext", label: "Descripcion" },
  ],
  [ElementType.BREADCRUMBS]: [{ key: "text", label: "Separador", placeholder: "›" }],
};


function Sidebar({
  onAddElement,
  activeElement,
  onUpdateElement,
  onDeleteElement,
  onMoveElement,
  onDuplicateElement,
  onGenerateAIBlock,
  isGeneratingAI,
  aiMessage,
  onImportTemplate,
  onConfigurePopup,
  onManageClasses,
  onManageVariables,
  onInsertComponent,
  onInsertGlobal,
  onEditComponent,
  onUnlinkComponent,
  onSyncGlobal,
  device = "desktop",
  onDeleteSelection,
  onDuplicateSelection,
  onMoveSelection,
  onCopySelection,
  onPasteElements,
  canPasteElements,
}: SidebarProps) {
  const [sidebarMode, setSidebarMode] = useState<SidebarMode>(
    activeElement ? "inspector" : "widgets"
  );
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>("content");
  const [expandedSections, setExpandedSections] = useState<
    Record<string, boolean>
  >({
    typography: true,
    colors: true,
    spacing: true,
    border: false,
    effects: false,
    layout: false,
  });
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiBlockType, setAiBlockType] = useState("hero");
  const [showTemplates, setShowTemplates] = useState(false);
  const selectedIds = useSelectionStore((s: any) => s.selectedIds);

  const toggleSection = (key: string) =>
    setExpandedSections((prev) => ({ ...prev, [key]: !prev[key] }));

  const updateStyle = useCallback(
    (partial: Partial<PageElement["style"]>) => {
      if (!activeElement) return;
      if (device !== "desktop") {
        const currentResponsive = activeElement.style.responsive || {};
        const deviceOverrides = currentResponsive[device] || {};
        onUpdateElement(activeElement.id, {
          style: { ...activeElement.style, responsive: { ...currentResponsive, [device]: { ...deviceOverrides, ...partial } } },
        });
      } else {
        const localOverrides = mergeLocalOverrides(activeElement.style, partial);
        onUpdateElement(activeElement.id, {
          style: { ...activeElement.style, ...partial, localOverrides },
        });
      }
    },
    [activeElement, onUpdateElement, device]
  );

  const updateContent = useCallback(
    (partial: Partial<PageElement["content"]>) => {
      if (!activeElement) return;
      onUpdateElement(activeElement.id, {
        content: { ...activeElement.content, ...partial },
      });
    },
    [activeElement, onUpdateElement]
  );

  // Only switch to inspector when element is first selected, not on every render.
  // Al insertar desde la librería mantenemos BLOQUES abierto para añadir varios
  // widgets seguidos; el usuario puede pulsar INSPECTOR o "Editar".
  const keepWidgetsOpenRef = useRef(false);
  const handleAddFromWidgets = useCallback(
    (type: ElementType | string) => {
      keepWidgetsOpenRef.current = true;
      onAddElement(type);
    },
    [onAddElement],
  );

  useEffect(() => {
    if (keepWidgetsOpenRef.current) {
      keepWidgetsOpenRef.current = false;
      return;
    }
    if (activeElement || selectedIds.length > 1) setSidebarMode("inspector");
    else setSidebarMode("widgets");
  }, [activeElement?.id, selectedIds.length]);

  return (
    <div className="w-80 bg-white border-r border-slate-200 flex flex-col h-full overflow-hidden">
      <SidebarHeader
        mode={sidebarMode}
        setMode={setSidebarMode}
        hasActive={!!activeElement}
      />

      {sidebarMode === "widgets" && (
        <WidgetsPanel
          onAddElement={handleAddFromWidgets}
          selectedElement={activeElement}
          onOpenInspector={() => setSidebarMode("inspector")}
          showTemplates={showTemplates}
          setShowTemplates={setShowTemplates}
          onImportTemplate={onImportTemplate}
          onInsertComponent={onInsertComponent}
          onInsertGlobal={onInsertGlobal}
        />
      )}

      {sidebarMode === "inspector" && (() => {
        if (selectedIds && selectedIds.length > 1) {
          return (
            <div className="flex flex-col items-center justify-center p-6 text-center text-slate-500 h-full">
              <Layers className="w-12 h-12 mb-3 text-indigo-300" />
              <h3 className="text-sm font-semibold text-slate-700 mb-1">Múltiples elementos</h3>
              <p className="text-xs mb-5">{selectedIds.length} elementos seleccionados</p>
              <div className="grid w-full max-w-[220px] grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onMoveSelection?.("up")}
                  className="flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-2 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
                >
                  <ArrowUp className="w-3.5 h-3.5" /> Subir
                </button>
                <button
                  type="button"
                  onClick={() => onMoveSelection?.("down")}
                  className="flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-2 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
                >
                  <ArrowDown className="w-3.5 h-3.5" /> Bajar
                </button>
                <button
                  type="button"
                  onClick={onDuplicateSelection}
                  className="flex items-center justify-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2 py-2 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100"
                >
                  <Copy className="w-3.5 h-3.5" /> Duplicar
                </button>
                <button
                  type="button"
                  onClick={onCopySelection}
                  className="flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-2 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
                >
                  <Copy className="w-3.5 h-3.5" /> Copiar
                </button>
                <button
                  type="button"
                  onClick={onPasteElements}
                  disabled={!canPasteElements}
                  className="flex items-center justify-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-2 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ClipboardPaste className="w-3.5 h-3.5" /> Pegar
                </button>
                <button
                  type="button"
                  onClick={onDeleteSelection}
                  className="flex items-center justify-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2 py-2 text-[11px] font-semibold text-red-700 hover:bg-red-100"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Eliminar
                </button>
              </div>
              <p className="text-[10px] mt-5 opacity-70">
                Ctrl/Cmd+C copiar · Ctrl/Cmd+V pegar · Alt+↑/↓ mover · Supr eliminar
              </p>
            </div>
          );
        }

        if (activeElement) {
          return (
            <InspectorPanel
          element={activeElement}
          device={device}
          inspectorTab={inspectorTab}
          setInspectorTab={setInspectorTab}
          expandedSections={expandedSections}
          toggleSection={toggleSection}
          updateStyle={updateStyle}
          updateContent={updateContent}
          onUpdateElement={onUpdateElement}
          onDeleteElement={onDeleteElement}
          onMoveElement={onMoveElement}
          onDuplicateElement={onDuplicateElement}
          onConfigurePopup={onConfigurePopup}
          onManageClasses={onManageClasses}
          onManageVariables={onManageVariables}
          onEditComponent={onEditComponent}
          onUnlinkComponent={onUnlinkComponent}
          onSyncGlobal={onSyncGlobal}
        />
          );
        }
        return null;
      })()}

      {sidebarMode === "ai" && (
        <AIPanel
          prompt={aiPrompt}
          setPrompt={setAiPrompt}
          blockType={aiBlockType}
          setBlockType={setAiBlockType}
          onGenerate={onGenerateAIBlock}
          isGenerating={isGeneratingAI}
          message={aiMessage}
        />
      )}
    </div>
  );
}

function SidebarHeader({
  mode,
  setMode,
  hasActive,
}: {
  mode: SidebarMode;
  setMode: (m: SidebarMode) => void;
  hasActive: boolean;
}) {
  return (
    <div className="border-b border-slate-200 bg-slate-50">
      <div className="flex">
        <button
          onClick={() => setMode("widgets")}
          className={`flex-1 py-2.5 text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer ${
            mode === "widgets"
              ? "text-indigo-600 border-b-2 border-indigo-600 bg-white"
              : "text-slate-500 hover:text-slate-700"
          }`}
        >
          <LayoutGrid className="w-3.5 h-3.5 inline mr-1" />
          Bloques
        </button>
        <button
          onClick={() => hasActive && setMode("inspector")}
          className={`flex-1 py-2.5 text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer ${
            !hasActive ? "text-slate-300 cursor-not-allowed" : mode === "inspector"
              ? "text-indigo-600 border-b-2 border-indigo-600 bg-white"
              : "text-slate-500 hover:text-slate-700"
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5 inline mr-1" />
          Inspector
        </button>
        <button
          onClick={() => setMode("ai")}
          className={`flex-1 py-2.5 text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer ${
            mode === "ai"
              ? "text-indigo-600 border-b-2 border-indigo-600 bg-white"
              : "text-slate-500 hover:text-slate-700"
          }`}
        >
          <Wand2 className="w-3.5 h-3.5 inline mr-1" />
          IA
        </button>
      </div>
    </div>
  );
}

function WidgetsPanel({
  onAddElement,
  selectedElement,
  onOpenInspector,
  showTemplates,
  setShowTemplates,
  onImportTemplate,
  onInsertComponent,
  onInsertGlobal,
}: {
  onAddElement: (type: ElementType | string) => void;
  selectedElement?: PageElement | null;
  onOpenInspector?: () => void;
  showTemplates: boolean;
  setShowTemplates: (v: boolean) => void;
  onImportTemplate: (name: string) => void;
  onInsertComponent?: (componentId: string) => void;
  onInsertGlobal?: (globalId: string) => void;
}) {
  const components = useComponentsStore((state) => state.components);
  const globals = useGlobalsStore((state) => state.globals);
  const [query, setQuery] = useState("");
  const [recentTypes, setRecentTypes] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const parsed = JSON.parse(window.localStorage.getItem("velocita-recent-widgets") || "[]");
      return Array.isArray(parsed) ? parsed.filter((item) => typeof item === "string").slice(0, 8) : [];
    } catch {
      return [];
    }
  });

  // Use ComponentRegistry to build widget groups dynamically
  const widgetGroupsMap = ComponentRegistry.getWidgetsByGroup();
  const widgetGroups = Array.from(widgetGroupsMap.entries()).map(([title, items]) => ({
    title,
    items
  }));
  
  // Custom sorting to maintain a familiar order
  const order = ["Estructura", "Texto", "Medios", "Tema", "Dinamicos", "Formularios", "Navegacion", "Utilidades", "WooCommerce", "Popups"];
  widgetGroups.sort((a, b) => {
    let indexA = order.indexOf(a.title);
    let indexB = order.indexOf(b.title);
    if (indexA === -1) indexA = 999;
    if (indexB === -1) indexB = 999;
    return indexA - indexB;
  });

  const allWidgets = widgetGroups.flatMap((group) => group.items);
  const search = query.trim().toLowerCase();
  const searchResults = useMemo(() => {
    if (!search) return [];
    return allWidgets.filter((widget) =>
      [widget.label, widget.name, widget.desc, widget.group, String(widget.type)]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(search),
    );
  }, [search, allWidgets]);
  const recentWidgets = recentTypes
    .map((type) => allWidgets.find((widget) => String(widget.type) === type))
    .filter(Boolean) as typeof allWidgets;

  const insertWidget = (type: string) => {
    setRecentTypes((previous) => {
      const next = [type, ...previous.filter((item) => item !== type)].slice(0, 8);
      try {
        window.localStorage.setItem("velocita-recent-widgets", JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
    onAddElement(type);
  };

  const renderWidgetGroup = (title: string, items: typeof allWidgets, recent = false) => {
    if (items.length === 0) return null;
    return (
      <div key={title} className="mb-4">
        <h3 className="mb-2 flex items-center gap-1 px-1 text-[10px] font-bold uppercase tracking-widest text-slate-400">
          {recent && <Clock className="h-3 w-3" />}
          {title}
        </h3>
        <div className="grid grid-cols-2 gap-1.5">
          {items.map((w) => {
            const IconComp = typeof w.icon === "string" ? IconMap[w.icon] || Layers : (w.icon as any) || Layers;
            return (
              <button
                key={w.type}
                draggable
                title={w.desc || w.label}
                onDragStart={(e) => {
                  e.dataTransfer.setData("text/plain", w.type);
                  e.dataTransfer.effectAllowed = "all";
                  const d = document.createElement("div");
                  d.textContent = w.label;
                  d.style.cssText = "padding:4px 12px;background:#1e293b;color:#fff;font-size:11px;border-radius:4px;font-family:sans-serif;position:fixed;top:-100px";
                  document.body.appendChild(d);
                  e.dataTransfer.setDragImage(d, 24, 10);
                  setTimeout(() => d.remove(), 0);
                }}
                onClick={() => insertWidget(String(w.type))}
                className="flex flex-col items-center justify-center p-2.5 bg-slate-50 border border-slate-200 rounded-xl hover:border-indigo-300 hover:bg-indigo-50 transition-all group cursor-grab active:cursor-grabbing"
              >
                <IconComp className="w-5 h-5 text-slate-400 group-hover:text-indigo-500 mb-1.5 transition-colors" />
                <span className="text-[10px] font-bold text-slate-600 group-hover:text-indigo-700">
                  {w.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const templates = [
    { id: "saas", label: "SaaS Landing", icon: "🚀" },
    { id: "agency", label: "Agencia Creativa", icon: "🎨" },
    { id: "minimalist", label: "Minimalista", icon: "✨" },
  ];

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="sticky top-0 z-20 space-y-2 border-b border-slate-100 bg-white p-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") setQuery("");
            }}
            placeholder="Buscar bloque o widget..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-7 text-[11px] text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-600"
              title="Limpiar búsqueda"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>

        {selectedElement && (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-indigo-100 bg-indigo-50 px-2 py-1.5">
            <span className="flex min-w-0 items-center gap-1.5 text-[9px] font-semibold text-indigo-700">
              <Pencil className="h-3 w-3 shrink-0" />
              <span className="truncate">Seleccionado: {selectedElement.type}</span>
            </span>
            <button
              type="button"
              onClick={onOpenInspector}
              className="shrink-0 rounded bg-indigo-600 px-2 py-0.5 text-[9px] font-semibold text-white hover:bg-indigo-700"
            >
              Editar
            </button>
          </div>
        )}
      </div>

      {!search && (components.length > 0 || globals.length > 0) && (
        <div className="border-b border-slate-100 p-3">
          {components.length > 0 && (
            <div className="mb-3">
              <h3 className="mb-2 px-1 text-[10px] font-bold uppercase tracking-widest text-slate-400">
                Componentes
              </h3>
              <div className="space-y-1">
                {components.map((component) => (
                  <button
                    key={component.id}
                    type="button"
                    onClick={() => onInsertComponent?.(component.id)}
                    className="flex w-full items-center justify-between gap-2 rounded-lg border border-slate-200 px-2 py-1.5 text-left hover:border-indigo-300 hover:bg-indigo-50"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-[11px] font-semibold text-slate-700">
                        {component.title}
                      </span>
                      <span className="block text-[8px] text-slate-400">
                        {component.elements.length} bloque(s)
                      </span>
                    </span>
                    <Plus className="h-3 w-3 shrink-0 text-indigo-500" />
                  </button>
                ))}
              </div>
            </div>
          )}
          {globals.length > 0 && (
            <div>
              <h3 className="mb-2 px-1 text-[10px] font-bold uppercase tracking-widest text-slate-400">
                Widgets globales
              </h3>
              <div className="space-y-1">
                {globals.map((global) => (
                  <button
                    key={global.globalId}
                    type="button"
                    onClick={() => onInsertGlobal?.(global.globalId)}
                    className="flex w-full items-center justify-between gap-2 rounded-lg border border-emerald-100 bg-emerald-50/50 px-2 py-1.5 text-left hover:border-emerald-300 hover:bg-emerald-50"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-[11px] font-semibold text-slate-700">
                        {global.title}
                      </span>
                      <span className="block truncate text-[8px] text-emerald-600">
                        sincronizado
                      </span>
                    </span>
                    <Layers className="h-3 w-3 shrink-0 text-emerald-500" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="p-3">
        {search ? (
          searchResults.length > 0 ? (
            renderWidgetGroup(`Resultados (${searchResults.length})`, searchResults)
          ) : (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-6 text-center">
              <Search className="mx-auto mb-2 h-5 w-5 text-slate-300" />
              <p className="text-[10px] font-semibold text-slate-600">Sin resultados</p>
              <p className="mt-1 text-[9px] text-slate-400">Prueba con otro nombre o limpia la búsqueda.</p>
              <button
                type="button"
                onClick={() => setQuery("")}
                className="mt-2 text-[9px] font-semibold text-indigo-600 hover:text-indigo-800"
              >
                Limpiar búsqueda
              </button>
            </div>
          )
        ) : (
          <>
            {renderWidgetGroup("Recientes", recentWidgets, true)}
            {widgetGroups.map((group) => renderWidgetGroup(group.title, group.items))}
          </>
        )}

        <div className="border-t border-slate-100 pt-3 mt-3">
          <button
            onClick={() => setShowTemplates(!showTemplates)}
            className="w-full flex items-center justify-between bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 hover:border-indigo-300 transition-colors cursor-pointer"
          >
            <div className="flex items-center space-x-2">
              <LayoutTemplate className="w-4 h-4 text-indigo-500" />
              <span className="text-[11px] font-bold text-slate-700">
                Plantillas
              </span>
            </div>
            {showTemplates ? (
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
            )}
          </button>
          {showTemplates && (
            <div className="mt-2 space-y-1.5">
              {templates.map((t) => (
                <button
                  key={t.id}
                  onClick={() => onImportTemplate(t.id)}
                  className="w-full flex items-center space-x-2 bg-white border border-slate-200 rounded-lg px-3 py-2 hover:border-indigo-300 hover:bg-indigo-50 transition-colors cursor-pointer"
                >
                  <span className="text-sm">{t.icon}</span>
                  <span className="text-[11px] font-medium text-slate-700">
                    {t.label}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function InspectorPanel({
  element,
  device,
  inspectorTab,
  setInspectorTab,
  expandedSections,
  toggleSection,
  updateStyle,
  updateContent,
  onUpdateElement,
  onDeleteElement,
  onMoveElement,
  onDuplicateElement,
  onConfigurePopup,
  onManageClasses,
  onManageVariables,
  onEditComponent,
  onUnlinkComponent,
  onSyncGlobal,
}: {
  element: PageElement;
  device: "desktop" | "tablet" | "mobile";
  inspectorTab: InspectorTab;
  setInspectorTab: (t: InspectorTab) => void;
  expandedSections: Record<string, boolean>;
  toggleSection: (key: string) => void;
  updateStyle: (partial: Partial<PageElement["style"]>) => void;
  updateContent: (partial: Partial<PageElement["content"]>) => void;
  onUpdateElement: (id: string, updated: Partial<PageElement>) => void;
  onDeleteElement: (id: string) => void;
  onMoveElement: (id: string, direction: "up" | "down") => void;
  onDuplicateElement?: (id: string) => void;
  onConfigurePopup?: () => void;
  onManageClasses?: () => void;
  onManageVariables?: () => void;
  onEditComponent?: (componentId: string) => void;
  onUnlinkComponent?: (element: PageElement) => void;
  onSyncGlobal?: (globalId: string, element: PageElement) => Promise<boolean>;
}) {
  // Show (and edit) the values that apply to the device currently being
  // previewed. Base styles remain untouched on desktop.
  const responsiveStyle = device !== "desktop" ? (element.style.responsive?.[device] || {}) : {};
  const displayElement: PageElement = device !== "desktop"
    ? { ...element, style: { ...element.style, ...responsiveStyle } }
    : element;
  const canAdvanced =
    typeof window === "undefined" ||
    (window as any).velocita_wp_config?.advanced_can_edit !== false;
  const canEditCode =
    typeof window === "undefined" ||
    (window as any).velocita_wp_config?.code_can_edit !== false;
  const inspectorTabs: InspectorTab[] = canAdvanced
    ? ["content", "style", "advanced", "interactions"]
    : ["content", "style", "interactions"];

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <div className="border-b border-slate-200 bg-slate-50">
        <div className="flex items-center justify-between px-3 py-2">
          <div className="flex items-center space-x-2">
            <div className="w-6 h-6 rounded-md bg-indigo-100 flex items-center justify-center">
              <span className="text-[9px] font-bold text-indigo-600">
                {element.type.charAt(0).toUpperCase()}
              </span>
            </div>
            <div>
              <span className="text-[11px] font-bold text-slate-700 block">
                {element.type.replace(/_/g, " ").replace(/\b\w/g, (c) =>
                  c.toUpperCase()
                )}
              </span>
              <span className="text-[8px] text-slate-400 font-mono">
                {element.id.substring(0, 12)}
              </span>
            </div>
          </div>
          <div className="flex items-center space-x-0.5">
            <button
              onClick={() => { if (!element.isLocked) onMoveElement(element.id, "up"); }}
              className="p-1 rounded hover:bg-slate-200 text-slate-500 cursor-pointer"
              title="Mover arriba"
            >
              <ArrowUp className="w-3 h-3" />
            </button>
            <button
              onClick={() => { if (!element.isLocked) onMoveElement(element.id, "down"); }}
              className="p-1 rounded hover:bg-slate-200 text-slate-500 cursor-pointer"
              title="Mover abajo"
            >
              <ArrowDown className="w-3 h-3" />
            </button>
            <button
              onClick={() => {
                if (onDuplicateElement) {
                  onDuplicateElement(element.id);
                  return;
                }
                const clone = JSON.parse(JSON.stringify(element));
                clone.id = `el-${generateId()}`;
                onUpdateElement(element.id, {
                  children: [...(element.children || []), clone],
                });
              }}
              className="p-1 rounded hover:bg-slate-200 text-slate-500 cursor-pointer"
              title="Duplicar"
            >
              <Copy className="w-3 h-3" />
            </button>
            <button
              onClick={() => { if (!element.isLocked) onDeleteElement(element.id); }}
              className="p-1 rounded hover:bg-red-100 text-red-500 cursor-pointer"
              title="Eliminar"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        </div>
        <div className="flex px-3">
          {inspectorTabs.map((tab) => (
            <button
              key={tab}
              onClick={() => setInspectorTab(tab)}
              className={`flex-1 py-2 text-[9px] font-bold uppercase tracking-wider transition-colors border-b-2 cursor-pointer ${
                inspectorTab === tab
                  ? "text-indigo-600 border-indigo-600"
                  : "text-slate-400 border-transparent hover:text-slate-600"
              }`}
            >
              {tab === "content"
                ? "Contenido"
                : tab === "style"
                  ? "Estilo"
                  : tab === "advanced"
                    ? "Avanzado"
                    : "Acciones"}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {inspectorTab === "content" && (
          <ContentTab element={displayElement} updateContent={updateContent} updateStyle={updateStyle} onConfigurePopup={onConfigurePopup} />
        )}
        {inspectorTab === "style" && (
          <StyleTab
            element={displayElement}
            updateStyle={updateStyle}
            expandedSections={expandedSections}
            toggleSection={toggleSection}
            onManageVariables={onManageVariables}
          />
        )}
        {inspectorTab === "advanced" && canAdvanced && (
          <AdvancedTab
            element={element}
            updateStyle={updateStyle}
            onUpdateElement={onUpdateElement}
            onManageClasses={onManageClasses}
            onEditComponent={onEditComponent}
            onUnlinkComponent={onUnlinkComponent}
            onSyncGlobal={onSyncGlobal}
            canEditCode={canEditCode}
          />
        )}
        {inspectorTab === "interactions" && (
          <InteractionsPanel
            element={element}
            onUpdateElement={onUpdateElement}
          />
        )}
      </div>
    </div>
  );
}

function ContentTab({
  element,
  updateContent,
  updateStyle,
  onConfigurePopup,
}: {
  element: PageElement;
  updateContent: (p: Partial<PageElement["content"]>) => void;
  updateStyle: (p: Partial<PageElement["style"]>) => void;
  onConfigurePopup?: () => void;
}) {
  return (
    <div className="space-y-3">
      {/* Auto-generated properties from registry */}
      <ContentPropertiesPanel element={element} updateContent={updateContent} />

      {/* Generic content fields for widgets without a bespoke editor */}
      {(GENERIC_CONTENT_FIELDS[element.type] || []).map((field) => {
        const rawValue = element.content[field.key];
        const value = typeof rawValue === "string" ? rawValue : rawValue === undefined || rawValue === null ? "" : String(rawValue);
        return (
          <div key={field.key} className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                {field.label}
              </label>
              {field.dynamic && (
                <DynamicTagPicker
                  onSelectTag={(tag) => updateContent({ [field.key]: value + tag } as Partial<PageElement["content"]>)}
                />
              )}
            </div>
            {field.multiline ? (
              <textarea
                value={value}
                onChange={(e) => updateContent({ [field.key]: e.target.value } as Partial<PageElement["content"]>)}
                placeholder={field.placeholder}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500 min-h-[80px]"
              />
            ) : (
              <input
                type="text"
                value={value}
                onChange={(e) => updateContent({ [field.key]: e.target.value } as Partial<PageElement["content"]>)}
                placeholder={field.placeholder}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            )}
            {(element.type === ElementType.HEADING || element.type === ElementType.PARAGRAPH) && field.key === "text" && (
              <p className="text-[9px] leading-relaxed text-slate-400">
                Acepta HTML: &lt;strong&gt;, &lt;em&gt;, &lt;a&gt;, &lt;ul&gt;, &lt;ol&gt;. Doble clic en el canvas para editar con la barra de formato.
              </p>
            )}
          </div>
        );
      })}

      {element.type === ElementType.ICON_BOX && (
        <IconPicker
          label="Icono"
          value={element.content.iconId || ""}
          onChange={(iconId) => updateContent({ iconId })}
        />
      )}

      {element.type === ElementType.BUTTON && (
        <>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                Etiqueta del Botón
              </label>
              <DynamicTagPicker
                onSelectTag={(tag) =>
                  updateContent({ label: (element.content.label || "") + tag })
                }
              />
            </div>
            <input
              type="text"
              value={element.content.label || ""}
              onChange={(e) => updateContent({ label: e.target.value })}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              placeholder="Saber Más"
            />
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                URL del Enlace
              </label>
              <DynamicTagPicker
                onSelectTag={(tag) =>
                  updateContent({ linkUrl: (element.content.linkUrl || "") + tag })
                }
              />
            </div>
            <input
              type="url"
              value={element.content.linkUrl || ""}
              onChange={(e) => updateContent({ linkUrl: e.target.value })}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500"
              placeholder="https://..."
            />
          </div>
          <SelectControl
            label="Abrir en"
            value={element.style.linkTarget || "_self"}
            onChange={(v) =>
              updateStyle({ linkTarget: v as ElementStyle["linkTarget"] })
            }
            options={[
              { label: "Misma ventana", value: "_self" },
              { label: "Nueva ventana", value: "_blank" },
            ]}
          />
        </>
      )}

      {element.type === ElementType.IMAGE && (
        <ImageUploadSection element={element} updateContent={updateContent} />
      )}

      {element.type === ElementType.IMAGE_SLIDER && (
        <div className="space-y-1.5">
          <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
            URLs de imagenes (una por linea o separadas por comas)
          </label>
          <textarea
            value={element.content.text || ""}
            onChange={(e) => updateContent({ text: e.target.value })}
            rows={4}
            className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-[11px] text-slate-700 font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500 resize-none"
            placeholder="https://.../imagen-1.jpg&#10;https://.../imagen-2.jpg"
          />
        </div>
      )}

      {element.type === ElementType.TABS && (() => {
        const titles = element.content.tabTitles?.length ? element.content.tabTitles : ["Tab 1", "Tab 2", "Tab 3"];
        const bodies = element.content.tabContents?.length
          ? element.content.tabContents
          : [element.content.text || "Contenido de la pestana 1.", element.content.subtext || "Contenido de la pestana 2.", "Contenido de la pestana 3."];
        return (
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
            <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
              Pestanas
            </span>
            {[0, 1, 2].map((index) => (
              <div key={index} className="space-y-1 rounded-lg border border-slate-200 bg-white p-2">
                <input
                  value={titles[index] || ""}
                  onChange={(e) => {
                    const next = [...titles];
                    next[index] = e.target.value;
                    updateContent({ tabTitles: next });
                  }}
                  className="w-full bg-slate-50 border border-slate-200 rounded px-2 py-1 text-[11px] text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  placeholder={`Titulo pestana ${index + 1}`}
                />
                <textarea
                  value={bodies[index] || ""}
                  onChange={(e) => {
                    const next = [...bodies];
                    next[index] = e.target.value;
                    updateContent({ tabContents: next });
                  }}
                  rows={2}
                  className="w-full bg-slate-50 border border-slate-200 rounded px-2 py-1 text-[11px] text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500 resize-none"
                  placeholder={`Contenido pestana ${index + 1}`}
                />
              </div>
            ))}
          </div>
        );
      })()}

      {element.type === ElementType.COUNTDOWN && (
        <div className="space-y-1.5">
          <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
            Fecha objetivo
          </label>
          <input
            type="text"
            value={element.content.text || ""}
            onChange={(e) => updateContent({ text: e.target.value })}
            className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            placeholder="2027-01-01 00:00"
          />
        </div>
      )}

      {element.type === ElementType.POST_INFO && (
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
          <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">Mostrar en la info</span>
          <label className="flex items-center gap-1 text-[11px] text-slate-600">
            <input type="checkbox" checked={element.content.showDate !== false} onChange={(e) => updateContent({ showDate: e.target.checked })} /> Fecha
          </label>
          <label className="flex items-center gap-1 text-[11px] text-slate-600">
            <input type="checkbox" checked={element.content.showAuthor !== false} onChange={(e) => updateContent({ showAuthor: e.target.checked })} /> Autor
          </label>
          <label className="flex items-center gap-1 text-[11px] text-slate-600">
            <input type="checkbox" checked={element.content.showCategories !== false} onChange={(e) => updateContent({ showCategories: e.target.checked })} /> Categorías
          </label>
        </div>
      )}

      {(element.type === ElementType.ARCHIVE_POSTS || element.type === ElementType.PORTFOLIO) && (
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
          <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
            Ajustes de listado
          </span>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[9px] text-slate-400 font-bold uppercase block mb-1">Post type</label>
              <input
                value={element.content.archivePostType || (element.type === ElementType.PORTFOLIO ? "portfolio" : "post")}
                onChange={(e) => updateContent({ archivePostType: e.target.value })}
                className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-[11px] text-slate-700 font-mono"
                placeholder="post"
              />
            </div>
            <div>
              <label className="text-[9px] text-slate-400 font-bold uppercase block mb-1">Límite</label>
              <input
                type="number"
                min={1}
                max={24}
                value={element.content.archiveLimit || 6}
                onChange={(e) => updateContent({ archiveLimit: Number(e.target.value) })}
                className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-[11px] text-slate-700"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[9px] text-slate-400 font-bold uppercase block mb-1">Columnas</label>
              <select value={element.content.archiveColumns || "3"} onChange={(e) => updateContent({ archiveColumns: e.target.value as any })} className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-[11px]">
                <option value="1">1</option><option value="2">2</option><option value="3">3</option><option value="4">4</option>
              </select>
            </div>
            <label className="mt-4 flex items-center gap-1 text-[10px] text-slate-600">
              <input type="checkbox" checked={element.content.showExcerpt !== false} onChange={(e) => updateContent({ showExcerpt: e.target.checked })} /> Extracto
            </label>
          </div>
          <p className="text-[9px] text-slate-400">
            En archivos y búsqueda se usa el query principal; fuera de ellos se consulta el post type indicado.
          </p>
        </div>
      )}

      {element.type === ElementType.POST_TITLE && (
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-2 text-[9px] text-slate-500">
          El título real de la entrada se toma del query de WordPress.
        </div>
      )}

      {element.type === ElementType.MENU && (
        <div className="space-y-3">
          <div className="space-y-1.5">
            <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
              Menu de WordPress
            </label>
            <select
              value={String(element.content.menuId || "")}
              onChange={(e) => updateContent({ menuId: e.target.value })}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer"
            >
              <option value="">Selecciona un menu...</option>
              {(((window as any).velocita_wp_config?.menus || []) as Array<{ id: string; name: string }>).map((menu) => (
                <option key={menu.id} value={String(menu.id)}>{menu.name}</option>
              ))}
            </select>
            <p className="text-[9px] text-slate-400">
              Si no eliges menu se usa la ubicacion del tema o el primer menu disponible.
            </p>
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
              Ubicacion del tema (fallback)
            </label>
            <select
              value={element.content.menuLocation || ""}
              onChange={(e) => updateContent({ menuLocation: e.target.value })}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer"
            >
              <option value="">Ninguna</option>
              {Object.entries(((window as any).velocita_wp_config?.menu_locations || {}) as Record<string, string>).map(([slug, label]) => (
                <option key={slug} value={slug}>{label}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <SelectControl
              label="Disposicion"
              value={element.content.menuLayout || "horizontal"}
              onChange={(value) => updateContent({ menuLayout: value as "horizontal" | "vertical" })}
              options={[
                { label: "Horizontal", value: "horizontal" },
                { label: "Vertical", value: "vertical" },
              ]}
            />
            <SelectControl
              label="Submenus"
              value={element.content.submenuStyle || "dropdown"}
              onChange={(value) => updateContent({ submenuStyle: value as "dropdown" | "mega" })}
              options={[
                { label: "Desplegable", value: "dropdown" },
                { label: "Mega menu", value: "mega" },
              ]}
            />
          </div>

          {element.content.submenuStyle === "mega" && (
            <SelectControl
              label="Columnas del mega menu"
              value={String(element.content.megaColumns || 3)}
              onChange={(value) => updateContent({ megaColumns: Number(value) })}
              options={[2, 3, 4, 5].map((value) => ({ label: String(value), value: String(value) }))}
            />
          )}

          <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
            <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
              Responsive
            </span>
            <SelectControl
              label="Comportamiento movil"
              value={element.content.mobileBehavior || "hamburger"}
              onChange={(value) => updateContent({ mobileBehavior: value as "hamburger" | "offcanvas" | "none" })}
              options={[
                { label: "Hamburguesa desplegable", value: "hamburger" },
                { label: "Menu off-canvas", value: "offcanvas" },
                { label: "Siempre visible", value: "none" },
              ]}
            />
            <div className="grid grid-cols-2 gap-2">
              <SelectControl
                label="Breakpoint"
                value={element.content.mobileBreakpoint || "768"}
                onChange={(value) => updateContent({ mobileBreakpoint: value })}
                options={[
                  { label: "480 px", value: "480" },
                  { label: "768 px", value: "768" },
                  { label: "1024 px", value: "1024" },
                ]}
              />
              <SelectControl
                label="Posicion off-canvas"
                value={element.content.offcanvasPosition || "right"}
                onChange={(value) => updateContent({ offcanvasPosition: value as "left" | "right" })}
                options={[
                  { label: "Derecha", value: "right" },
                  { label: "Izquierda", value: "left" },
                ]}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                Texto del boton
              </label>
              <input
                type="text"
                value={element.content.menuToggleLabel || "Menu"}
                onChange={(e) => updateContent({ menuToggleLabel: e.target.value })}
                className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>
          </div>
        </div>
      )}

      {element.type === ElementType.STAT_CARD && (
        <>
          <div className="space-y-1.5">
            <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
              Etiqueta
            </label>
            <input
              type="text"
              value={element.content.text || ""}
              onChange={(e) => updateContent({ text: e.target.value })}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              placeholder="Métrica"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1.5">
              <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                Valor
              </label>
              <input
                type="text"
                value={element.content.statValue || ""}
                onChange={(e) => updateContent({ statValue: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500"
                placeholder="100"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                Sufijo
              </label>
              <input
                type="text"
                value={element.content.statSuffix || ""}
                onChange={(e) =>
                  updateContent({ statSuffix: e.target.value })
                }
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                placeholder="%"
              />
            </div>
          </div>
        </>
      )}

      {(element.type === ElementType.POST_LIST || element.type === ElementType.LOOP_GRID) && (
        <QueryBuilderPanel
          element={element}
          updateContent={updateContent}
          updateStyle={updateStyle}
        />
      )}

      {element.type === ElementType.HTML_BLOCK && (
        <div className="space-y-1.5">
          <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
            Código HTML
          </label>
          <textarea
            value={element.content.html || ""}
            onChange={(e) => updateContent({ html: e.target.value })}
            rows={10}
            className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-emerald-400 font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500 resize-none"
            placeholder="<div>Tu HTML aquí</div>"
          />
        </div>
      )}

      {element.type === ElementType.FORM && (
        <FormBuilderPanel element={element} updateContent={updateContent} />
      )}

      {(element.type === ElementType.FORM || element.type === ElementType.NEWSLETTER) && (
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
          <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
            Integración de CRM / Email Marketing
          </span>
          <SelectControl
            label="Plataforma CRM"
            value={element.content.crmProvider || "none"}
            onChange={(v) => updateContent({ crmProvider: v as any })}
            options={[
              { label: "Ninguna (Solo Email / Webhook)", value: "none" },
              { label: "Mailchimp", value: "mailchimp" },
              { label: "ConvertKit", value: "convertkit" },
              { label: "ActiveCampaign", value: "activecampaign" },
              { label: "Brevo (Sendinblue)", value: "brevo" },
            ]}
          />
          {element.content.crmProvider === "mailchimp" && (
            <div className="space-y-1.5">
              <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                ID de Lista Mailchimp
              </label>
              <input
                type="text"
                value={element.content.mailchimpList || ""}
                onChange={(e) => updateContent({ mailchimpList: e.target.value })}
                className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 font-mono"
                placeholder="ej: a1b2c3d4"
              />
            </div>
          )}
          {element.content.crmProvider === "convertkit" && (
            <div className="space-y-1.5">
              <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                ID de Formulario ConvertKit
              </label>
              <input
                type="text"
                value={element.content.convertkitFormId || ""}
                onChange={(e) => updateContent({ convertkitFormId: e.target.value })}
                className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 font-mono"
                placeholder="ej: 1234567"
              />
            </div>
          )}
          {element.content.crmProvider === "activecampaign" && (
            <div className="space-y-1.5">
              <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                ID de Lista ActiveCampaign
              </label>
              <input
                type="text"
                value={element.content.activecampaignListId || ""}
                onChange={(e) => updateContent({ activecampaignListId: e.target.value })}
                className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 font-mono"
                placeholder="ej: 1"
              />
            </div>
          )}
          {element.content.crmProvider === "brevo" && (
            <div className="space-y-1.5">
              <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                ID de Lista Brevo (Sendinblue)
              </label>
              <input
                type="text"
                value={element.content.brevoListId || ""}
                onChange={(e) => updateContent({ brevoListId: e.target.value })}
                className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 font-mono"
                placeholder="ej: 2"
              />
            </div>
          )}
          <div className="space-y-1.5">
            <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
              URL de Webhook (Zapier / Make)
            </label>
            <input
              type="url"
              value={element.content.webhookUrl || ""}
              onChange={(e) => updateContent({ webhookUrl: e.target.value })}
              className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 font-mono"
              placeholder="https://hooks.zapier.com/..."
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
              Email Destino
            </label>
            <input
              type="email"
              value={element.content.emailTo || ""}
              onChange={(e) => updateContent({ emailTo: e.target.value })}
              className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700"
              placeholder="admin@misitio.com"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
              URL de Redirección
            </label>
            <input
              type="url"
              value={element.content.redirectUrl || ""}
              onChange={(e) => updateContent({ redirectUrl: e.target.value })}
              className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700"
              placeholder="/gracias"
            />
          </div>
        </div>
      )}

      {element.type === ElementType.WC_MINI_CART && (
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
          <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
            Ajustes del Carrito Flotante (Mini-Cart)
          </span>
          <SelectControl
            label="Icono del Carrito"
            value={element.content.cartIcon || "shopping-bag"}
            onChange={(v) => updateContent({ cartIcon: v as any })}
            options={[
              { label: "Bolsa de Compras", value: "shopping-bag" },
              { label: "Carrito de Compras", value: "shopping-cart" },
              { label: "Cesta", value: "basket" },
            ]}
          />
          <SelectControl
            label="Posición del Panel Off-Canvas"
            value={element.content.drawerPosition || "right"}
            onChange={(v) => updateContent({ drawerPosition: v as any })}
            options={[
              { label: "Derecha", value: "right" },
              { label: "Izquierda", value: "left" },
            ]}
          />
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-700">Mostrar Contador (Badge)</span>
            <input
              type="checkbox"
              checked={element.content.showBadge !== false}
              onChange={(e) => updateContent({ showBadge: e.target.checked })}
              className="accent-indigo-600 rounded cursor-pointer"
            />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-700">Mostrar Subtotal en Cabecera</span>
            <input
              type="checkbox"
              checked={element.content.showSubtotal !== false}
              onChange={(e) => updateContent({ showSubtotal: e.target.checked })}
              className="accent-indigo-600 rounded cursor-pointer"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
              Texto Botón "Ver Carrito"
            </label>
            <input
              type="text"
              value={element.content.cartButtonText || "Ver Carrito"}
              onChange={(e) => updateContent({ cartButtonText: e.target.value })}
              className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
              Texto Botón "Finalizar Compra"
            </label>
            <input
              type="text"
              value={element.content.checkoutButtonText || "Finalizar Compra"}
              onChange={(e) => updateContent({ checkoutButtonText: e.target.value })}
              className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700"
            />
          </div>
        </div>
      )}

      {element.type === ElementType.ADD_TO_CART && (
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
          <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
            Botón Carrito
          </span>
          <label className="text-xs font-medium text-slate-700 block">ID del producto</label>
          <input
            type="number"
            min={0}
            value={element.content.productId || ""}
            onChange={(e) => {
              const id = parseInt(e.target.value, 10);
              updateContent({ productId: Number.isFinite(id) && id > 0 ? id : undefined });
            }}
            placeholder="Vacío = producto actual"
            className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
          <p className="text-[10px] text-slate-400">Déjalo vacío en plantillas de producto para usar el producto que se está viendo.</p>
        </div>
      )}

      {element.type === ElementType.WC_MENU_CART && (
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
          <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
            Carrito del Menú
          </span>
          <SelectControl
            label="Icono"
            value={element.content.cartIcon || "shopping-cart"}
            onChange={(v) => updateContent({ cartIcon: v as any })}
            options={[
              { label: "Carrito de Compras", value: "shopping-cart" },
              { label: "Bolsa de Compras", value: "shopping-bag" },
              { label: "Cesta", value: "basket" },
            ]}
          />
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-700">Mostrar contador</span>
            <input type="checkbox" checked={element.content.menuCartShowCount !== false} onChange={(e) => updateContent({ menuCartShowCount: e.target.checked })} className="accent-indigo-600 rounded cursor-pointer" />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-700">Mostrar subtotal</span>
            <input type="checkbox" checked={element.content.menuCartShowSubtotal !== false} onChange={(e) => updateContent({ menuCartShowSubtotal: e.target.checked })} className="accent-indigo-600 rounded cursor-pointer" />
          </div>
        </div>
      )}

      {element.type === ElementType.WC_PRODUCT_CATEGORIES && (
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
          <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
            Categorías de Producto
          </span>
          <SelectControl
            label="Diseño"
            value={element.content.categoriesLayout || "grid"}
            onChange={(v) => updateContent({ categoriesLayout: v as any })}
            options={[
              { label: "Rejilla", value: "grid" },
              { label: "Lista", value: "list" },
            ]}
          />
          {element.content.categoriesLayout !== "list" && (
            <SelectControl
              label="Columnas"
              value={element.content.categoriesColumns || "3"}
              onChange={(v) => updateContent({ categoriesColumns: v as any })}
              options={[
                { label: "2 columnas", value: "2" },
                { label: "3 columnas", value: "3" },
                { label: "4 columnas", value: "4" },
              ]}
            />
          )}
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-700">Mostrar número de productos</span>
            <input type="checkbox" checked={element.content.categoriesShowCount !== false} onChange={(e) => updateContent({ categoriesShowCount: e.target.checked })} className="accent-indigo-600 rounded cursor-pointer" />
          </div>
        </div>
      )}

      {element.type === ElementType.WC_PURCHASE_SUMMARY && (
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
          <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
            Resumen de Compra
          </span>
          <SelectControl
            label="Contexto"
            value={element.content.summaryContext || "auto"}
            onChange={(v) => updateContent({ summaryContext: v as any })}
            options={[
              { label: "Automático según la página", value: "auto" },
              { label: "Totales del carrito", value: "cart" },
              { label: "Resumen del checkout", value: "checkout" },
            ]}
          />
        </div>
      )}

      {element.type === ElementType.WC_PRODUCT_STOCK && (
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-700">Mostrar cantidad disponible</span>
            <input type="checkbox" checked={element.content.stockShowQuantity !== false} onChange={(e) => updateContent({ stockShowQuantity: e.target.checked })} className="accent-indigo-600 rounded cursor-pointer" />
          </div>
        </div>
      )}

      {element.type === ElementType.SECTION && <SectionPanel style={element.style} updateStyle={updateStyle} />}
      {element.type === ElementType.CONTAINER && <ContainerPanel style={element.style} updateStyle={updateStyle} />}

      {element.type === ElementType.POPUP && (
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
          <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
            Comportamiento del Popup
          </span>
          <p className="text-[10px] text-slate-500 leading-relaxed">
            Configura cuando se abre (tiempo, scroll, intencion de salida) y con que frecuencia se muestra a cada visitante.
          </p>
          <button
            type="button"
            onClick={() => onConfigurePopup?.()}
            className="w-full bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold py-2 rounded-lg transition-colors cursor-pointer"
          >
            Configurar disparadores
          </button>
        </div>
      )}
    </div>
  );
}

const INSPECTOR_STATE_TABS: Array<{ id: ElementStateName; label: string }> = [
  { id: "normal", label: "Normal" },
  { id: "hover", label: "Hover" },
  { id: "active", label: "Active" },
  { id: "focus", label: "Focus" },
  { id: "visited", label: "Visited" },
  { id: "checked", label: "Checked" },
];

const INSPECTOR_STATE_HINTS: Partial<Record<ElementStateName, string>> = {
  focus:
    "Se aplica al enfocar el elemento o un control interno. Prueba con Tab o haciendo clic en el botón.",
  visited: "Se aplica a enlaces que el visitante ya ha abierto.",
  checked: "Se aplica cuando un checkbox o radio interno está marcado.",
};

function StyleTab({
  element,
  updateStyle,
  expandedSections,
  toggleSection,
  onManageVariables,
}: {
  element: PageElement;
  updateStyle: (p: Partial<PageElement["style"]>) => void;
  expandedSections: Record<string, boolean>;
  toggleSection: (key: string) => void;
  onManageVariables?: () => void;
}) {
  const [pseudoState, setPseudoState] =
    useState<ElementStateName>("normal");
  const setStatePreview = useUIStore((state) => state.setStatePreview);

  useEffect(() => {
    setPseudoState("normal");
  }, [element.id]);

  useEffect(() => {
    setStatePreview(element.id, pseudoState);
  }, [element.id, pseudoState, setStatePreview]);

  useEffect(
    () => () => {
      setStatePreview(null, "normal");
    },
    [setStatePreview],
  );

  const baseS = element.style;
  const s =
    pseudoState === "normal"
      ? baseS
      : ({
          ...baseS,
          ...((baseS[pseudoState] as Partial<ElementStyle>) || {}),
        } as PageElement["style"]);

  const handleUpdateStyle = (partial: Partial<PageElement["style"]>) => {
    if (pseudoState === "normal") {
      updateStyle(partial);
    } else {
      updateStyle({
        [pseudoState]: {
          ...((baseS[pseudoState] as Partial<ElementStyle>) || {}),
          ...partial,
        },
      } as Partial<PageElement["style"]>);
    }
  };

  return (
    <div className="space-y-1">
      <div className="mb-3 grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1">
        {INSPECTOR_STATE_TABS.map((state) => (
          <button
            key={state.id}
            type="button"
            onClick={() => setPseudoState(state.id)}
            className={`rounded px-1.5 py-1 text-[9px] font-bold uppercase ${
              pseudoState === state.id
                ? "bg-white text-indigo-600 shadow"
                : "text-slate-500 hover:text-slate-700"
            }`}
          >
            {state.label}
          </button>
        ))}
      </div>
      {INSPECTOR_STATE_HINTS[pseudoState] && (
        <p className="mb-3 rounded-lg border border-indigo-100 bg-indigo-50 px-2 py-1.5 text-[9px] leading-relaxed text-indigo-700">
          {INSPECTOR_STATE_HINTS[pseudoState]}
        </p>
      )}
      <div className="mb-3 rounded-lg border border-slate-200 bg-white p-2">
        <VariableApplier
          onChange={handleUpdateStyle}
          onManage={onManageVariables}
          label={pseudoState === "normal" ? "Variable global" : `Variable en ${pseudoState}`}
        />
      </div>
      <CollapsibleSection
        title="Tipografía"
        icon={<Type className="w-3.5 h-3.5" />}
        expanded={!!expandedSections.typography}
        onToggle={() => toggleSection("typography")}
      >
        <FontSelector
          label="Familia"
          value={s.fontFamily || "system-ui, -apple-system, sans-serif"}
          onChange={(v) => handleUpdateStyle({ fontFamily: v })}
        />
        <div className="grid grid-cols-2 gap-2 mt-3">
          <SelectControl
            label="Tamaño"
            value={s.fontSize || "16px"}
            onChange={(v) => handleUpdateStyle({ fontSize: v })}
            options={FONT_SIZES}
          />
          <SelectControl
            label="Peso"
            value={s.fontWeight || "400"}
            onChange={(v) => handleUpdateStyle({ fontWeight: v })}
            options={FONT_WEIGHTS}
          />
        </div>
        <SpacingControl
          label="Altura de línea"
          value={s.lineHeight || "1.5"}
          onChange={(v) => handleUpdateStyle({ lineHeight: v })}
          min={0.8}
          max={3}
          step={0.1}
          unit=""
        />
        <AlignmentControl
          label="Alineación"
          value={s.textAlign || "left"}
          onChange={(v) => handleUpdateStyle({ textAlign: v as any })}
        />
        <div className="grid grid-cols-2 gap-2 mt-3">
          <SelectControl
            label="Transformación"
            value={s.textTransform || "none"}
            onChange={(v) => handleUpdateStyle({ textTransform: v as any })}
            options={[
              { label: "Ninguna", value: "none" },
              { label: "Mayúsculas", value: "uppercase" },
              { label: "Minúsculas", value: "lowercase" },
              { label: "Capitalizar", value: "capitalize" },
            ]}
          />
          <SelectControl
            label="Decoración"
            value={s.textDecoration || "none"}
            onChange={(v) => handleUpdateStyle({ textDecoration: v as any })}
            options={[
              { label: "Ninguna", value: "none" },
              { label: "Subrayado", value: "underline" },
              { label: "Tachado", value: "line-through" },
            ]}
          />
        </div>
      </CollapsibleSection>

      <CollapsibleSection
        title="Colores"
        icon={<Palette className="w-3.5 h-3.5" />}
        expanded={!!expandedSections.colors}
        onToggle={() => toggleSection("colors")}
      >
        <ColorPicker
          label="Color de fondo"
          value={s.backgroundColor || "transparent"}
          onChange={(v) => handleUpdateStyle({ backgroundColor: v })}
        />
        <div className="mt-3">
          <ColorPicker
            label="Color de texto"
            value={s.textColor || "#1e293b"}
            onChange={(v) => handleUpdateStyle({ textColor: v })}
          />
        </div>
      </CollapsibleSection>

      <CollapsibleSection
        title="Espaciado"
        icon={<SlidersHorizontal className="w-3.5 h-3.5" />}
        expanded={!!expandedSections.spacing}
        onToggle={() => toggleSection("spacing")}
      >
        <div className="space-y-3">
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
            <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider block mb-2">
              Padding (Interior)
            </span>
            <div className="grid grid-cols-4 gap-1.5">
              {[
                { label: "↑", key: "paddingTop" },
                { label: "→", key: "paddingRight" },
                { label: "↓", key: "paddingBottom" },
                { label: "←", key: "paddingLeft" },
              ].map((p) => (
                <div key={p.key} className="text-center">
                  <span className="text-[8px] text-slate-400 block mb-0.5">
                    {p.label}
                  </span>
                  <input
                    type="text"
                    value={s[p.key as keyof typeof s] || "0px"}
                    onChange={(e) =>
                      handleUpdateStyle({
                        [p.key]: e.target.value,
                      })
                    }
                    className="w-full bg-white border border-slate-200 rounded px-1 py-1 text-[10px] font-mono text-slate-700 text-center focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
            <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider block mb-2">
              Margin (Exterior)
            </span>
            <div className="grid grid-cols-4 gap-1.5">
              {[
                { label: "↑", key: "marginTop" },
                { label: "→", key: "marginRight" },
                { label: "↓", key: "marginBottom" },
                { label: "←", key: "marginLeft" },
              ].map((p) => (
                <div key={p.key} className="text-center">
                  <span className="text-[8px] text-slate-400 block mb-0.5">
                    {p.label}
                  </span>
                  <input
                    type="text"
                    value={s[p.key as keyof typeof s] || "0px"}
                    onChange={(e) =>
                      handleUpdateStyle({
                        [p.key]: e.target.value,
                      })
                    }
                    className="w-full bg-white border border-slate-200 rounded px-1 py-1 text-[10px] font-mono text-slate-700 text-center focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      </CollapsibleSection>

      <CollapsibleSection
        title="Borde"
        icon={<div className="w-3.5 h-3.5 border-2 border-current rounded" />}
        expanded={!!expandedSections.border}
        onToggle={() => toggleSection("border")}
      >
        <div className="grid grid-cols-2 gap-2">
          <SpacingControl
            label="Radio"
            value={s.borderRadius || "0px"}
            onChange={(v) => handleUpdateStyle({ borderRadius: v })}
            presets={[
              { label: "0", value: "0px" },
              { label: "4", value: "4px" },
              { label: "8", value: "8px" },
              { label: "12", value: "12px" },
              { label: "16", value: "16px" },
              { label: "24", value: "24px" },
              { label: "50%", value: "50%" },
            ]}
          />
          <SpacingControl
            label="Grosor"
            value={s.borderWidth || "0px"}
            onChange={(v) => handleUpdateStyle({ borderWidth: v })}
            presets={[
              { label: "0", value: "0px" },
              { label: "1", value: "1px" },
              { label: "2", value: "2px" },
              { label: "4", value: "4px" },
            ]}
          />
        </div>
        <div className="mt-3">
          <SelectControl
            label="Estilo de borde"
            value={s.borderStyle || "none"}
            onChange={(v) => handleUpdateStyle({ borderStyle: v as any })}
            options={BORDER_STYLES}
          />
        </div>
        <div className="mt-3">
          <ColorPicker
            label="Color de borde"
            value={s.borderColor || "transparent"}
            onChange={(v) => handleUpdateStyle({ borderColor: v })}
          />
        </div>
      </CollapsibleSection>

      <CollapsibleSection
        title="Efectos"
        icon={<Sparkles className="w-3.5 h-3.5" />}
        expanded={!!expandedSections.effects}
        onToggle={() => toggleSection("effects")}
      >
        <SpacingControl
          label="Opacidad"
          value={s.opacity || "1"}
          onChange={(v) => handleUpdateStyle({ opacity: v })}
          min={0}
          max={1}
          step={0.05}
          unit=""
        />
        <div className="mt-3">
          <SelectControl
            label="Sombra"
            value={s.boxShadow || "none"}
            onChange={(v) => handleUpdateStyle({ boxShadow: v })}
            options={BOX_SHADOWS}
          />
        </div>
      </CollapsibleSection>

      <CollapsibleSection
        title="Tamaño"
        icon={<LayoutGrid className="w-3.5 h-3.5" />}
        expanded={!!expandedSections.layout}
        onToggle={() => toggleSection("layout")}
      >
        <div className="grid grid-cols-2 gap-2">
          <SpacingControl
            label="Ancho"
            value={s.width || ""}
            onChange={(v) => handleUpdateStyle({ width: v })}
          />
          <SpacingControl
            label="Alto"
            value={s.height || ""}
            onChange={(v) => handleUpdateStyle({ height: v })}
          />
        </div>
        <SpacingControl
          label="Ancho máximo"
          value={s.maxWidth || "100%"}
          onChange={(v) => handleUpdateStyle({ maxWidth: v })}
          presets={[
            { label: "100%", value: "100%" },
            { label: "xs", value: "320px" },
            { label: "sm", value: "384px" },
            { label: "md", value: "448px" },
            { label: "lg", value: "512px" },
            { label: "xl", value: "576px" },
            { label: "2xl", value: "672px" },
            { label: "3xl", value: "768px" },
            { label: "4xl", value: "896px" },
            { label: "5xl", value: "1024px" },
            { label: "6xl", value: "1152px" },
            { label: "7xl", value: "1280px" },
          ]}
        />
        <SpacingControl
          label="Altura mínima"
          value={s.minHeight || ""}
          onChange={(v) => handleUpdateStyle({ minHeight: v })}
        />
        <SpacingControl
          label="Gap"
          value={s.gap || "24px"}
          onChange={(v) => handleUpdateStyle({ gap: v })}
          presets={SPACING_PRESETS}
        />
      </CollapsibleSection>
    </div>
  );
}

function MotionNumberField({
  label,
  value,
  onChange,
  min,
  max,
  step,
  placeholder,
  suffix,
}: {
  label: string;
  value?: string;
  onChange: (value: string) => void;
  min?: number;
  max?: number;
  step?: number;
  placeholder?: string;
  suffix?: string;
}) {
  return (
    <div>
      <label className="mb-1 block text-[9px] font-bold uppercase tracking-wider text-slate-400">
        {label}
      </label>
      <div className="flex items-center gap-1">
        <input
          type="number"
          min={min}
          max={max}
          step={step}
          value={value ?? ""}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-mono text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
        />
        {suffix && (
          <span className="shrink-0 text-[8px] font-semibold uppercase text-slate-400">
            {suffix}
          </span>
        )}
      </div>
    </div>
  );
}

function AdvancedTab({
  element,
  updateStyle,
  onUpdateElement,
  onManageClasses,
  onEditComponent,
  onUnlinkComponent,
  onSyncGlobal,
  canEditCode = true,
}: {
  element: PageElement;
  updateStyle: (p: Partial<PageElement["style"]>) => void;
  onUpdateElement: (id: string, updated: Partial<PageElement>) => void;
  onManageClasses?: () => void;
  onEditComponent?: (componentId: string) => void;
  onUnlinkComponent?: (element: PageElement) => void;
  onSyncGlobal?: (globalId: string, element: PageElement) => Promise<boolean>;
  canEditCode?: boolean;
}) {
  const s = element.style;
  const [dynamicEnabled, setDynamicEnabled] = useState(
    !!element.dynamicBinding?.enabled
  );
  const classes = useClassesStore((state) => state.classes);
  const createClass = useClassesStore((state) => state.createClass);
  const components = useComponentsStore((state) => state.components);
  const globals = useGlobalsStore((state) => state.globals);
  const classesCanEdit =
    typeof window === "undefined" ||
    (window as any).velocita_wp_config?.global_classes_can_edit !== false;
  const assignedClasses = elementClassIds(s);
  const [newClassName, setNewClassName] = useState("");
  const [localName, setLocalName] = useState(s.localClass?.name || "");
  const [showLocalEditor, setShowLocalEditor] = useState(false);
  const [overrideEditorId, setOverrideEditorId] = useState<string | null>(null);
  const [globalStatus, setGlobalStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");

  const component = element.type === ElementType.COMPONENT
    ? components.find((item) => item.id === element.content.componentId)
    : undefined;
  const globalWidget = findGlobal(globals, element.globalId);
  const componentOverrides = element.content.componentOverrides || {};

  useEffect(() => {
    setLocalName(element.style.localClass?.name || "");
    setShowLocalEditor(false);
    setNewClassName("");
  }, [element.id]);

  const handleUpdateStyle = (updates: Partial<PageElement['style']>) => {
    // Advanced settings (HTML tag, ids, visibility, css, motion...) apply to
    // the element itself, never to a single responsive breakpoint.
    onUpdateElement(element.id, { style: { ...element.style, ...updates } });
  };

  const setAssignedClasses = (ids: string[]) => {
    handleUpdateStyle({ classes: Array.from(new Set(ids)) });
  };

  const addAssignedClass = (id: string) => {
    if (!id) return;
    setAssignedClasses([...assignedClasses, id]);
  };

  const createAndAssignClass = () => {
    const name = newClassName.trim();
    if (!name) return;
    const created = createClass(name);
    setAssignedClasses([...assignedClasses, created.id]);
    setNewClassName("");
  };

  const mergeStyles = (
    source: Record<string, unknown>,
    values: Record<string, unknown>,
  ): Record<string, unknown> => {
    const next = { ...source };
    for (const [key, value] of Object.entries(values)) {
      if (value === undefined || value === null || value === "") delete next[key];
      else next[key] = value;
    }
    return next;
  };

  const updateLocalClass = (
    state: ElementStateName,
    patch: Partial<ElementStyle>,
  ) => {
    const base = s.localClass;
    if (!base) return;
    const next =
      state === "normal"
        ? {
            ...base,
            styles: mergeStyles(
              base.styles as Record<string, unknown>,
              patch as Record<string, unknown>,
            ) as Partial<ElementStyle>,
          }
        : {
            ...base,
            [state]: mergeStyles(
              (base[state] || {}) as Record<string, unknown>,
              patch as Record<string, unknown>,
            ) as Partial<ElementStyle>,
          };
    handleUpdateStyle({ localClass: next });
  };

  const captureLocalStyles = () => {
    const base = s.localClass;
    if (!base) return;
    const localOverrideKeys = (s.localOverrides || []).filter((key) =>
      (CLASS_STYLE_KEYS as string[]).includes(key),
    );
    // Se captura el estilo efectivo actual: clases asignadas + sobrescrituras
    // locales. Si no hay nada, se copia el estilo visual del elemento.
    let captured = { ...getMergedClassStyles(s, classes) } as Record<string, unknown>;
    for (const key of localOverrideKeys) {
      const value = (s as unknown as Record<string, unknown>)[key];
      if (value !== undefined && value !== "") captured[key] = value;
    }
    if (Object.keys(captured).length === 0) {
      captured = {};
      for (const key of CLASS_STYLE_KEYS as string[]) {
        const value = (s as unknown as Record<string, unknown>)[key];
        if (value !== undefined && value !== "" && value !== "0px") captured[key] = value;
      }
    }
    handleUpdateStyle({
      localClass: { ...base, styles: captured as Partial<ElementStyle> },
      localOverrides: (s.localOverrides || []).filter((key) => !localOverrideKeys.includes(key)),
    });
  };

  const removeLocalOverride = (key: string) => {
    handleUpdateStyle({
      localOverrides: (s.localOverrides || []).filter((item) => item !== key),
    });
  };

  const setComponentOverride = (id: string, patch: Partial<{ text: string; subtext: string; label: string; style: Partial<ElementStyle> }>) => {
    const next = {
      ...componentOverrides,
      [id]: { ...(componentOverrides[id] || {}), ...patch },
    };
    onUpdateElement(element.id, {
      content: { ...element.content, componentOverrides: next },
    });
  };

  const resetComponentOverride = (id: string) => {
    const next = { ...componentOverrides };
    delete next[id];
    onUpdateElement(element.id, {
      content: { ...element.content, componentOverrides: next },
    });
  };

  const handleSyncGlobal = async () => {
    if (!element.globalId || !onSyncGlobal) return;
    setGlobalStatus("saving");
    const ok = await onSyncGlobal(element.globalId, element);
    setGlobalStatus(ok ? "saved" : "error");
    if (ok) setTimeout(() => setGlobalStatus("idle"), 2500);
  };

  // P1-08: atributos HTML personalizados (data-* y aria-*).
  const customAttributes = element.customAttributes || [];
  const updateCustomAttribute = (
    id: string,
    patch: Partial<{ name: string; value: string }>,
  ) => {
    onUpdateElement(element.id, {
      customAttributes: customAttributes.map((attribute) =>
        attribute.id === id ? { ...attribute, ...patch } : attribute,
      ),
    });
  };
  const addCustomAttribute = () => {
    onUpdateElement(element.id, {
      customAttributes: [
        ...customAttributes,
        { id: generateId(), name: "data-", value: "" },
      ],
    });
  };
  const removeCustomAttribute = (id: string) => {
    onUpdateElement(element.id, {
      customAttributes: customAttributes.filter((attribute) => attribute.id !== id),
    });
  };

  return (
    <div className="space-y-4">
      {globalWidget && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-emerald-800 font-bold uppercase tracking-wider">
              Widget global
            </span>
            <span className="text-[9px] text-emerald-600">{globalWidget.title}</span>
          </div>
          <p className="text-[9px] text-emerald-900/70">
            Las instancias comparten este contenido. Edita aqui y sincroniza para actualizar todas.
          </p>
          {(() => {
            const fields: Array<[string, string]> =
              element.type === ElementType.BUTTON
                ? [["label", "Texto"], ["linkUrl", "Enlace"]]
                : element.type === ElementType.IMAGE
                  ? [["url", "URL de imagen"], ["alt", "Texto alternativo"], ["linkUrl", "Enlace"]]
                  : element.type === ElementType.HTML_BLOCK
                    ? [["html", "HTML"]]
                    : element.type === ElementType.CTA
                      ? [["text", "Titulo"], ["subtext", "Descripcion"], ["label", "Boton"], ["linkUrl", "Enlace"]]
                      : [["text", "Texto"], ["subtext", "Subtexto"]];
            return fields.map(([key, fieldLabel]) => (
              <div key={key}>
                <label className="mb-1 block text-[8px] font-bold uppercase tracking-wider text-emerald-700">
                  {fieldLabel}
                </label>
                <input
                  value={String((element.content as Record<string, unknown>)[key] ?? "")}
                  onChange={(event) =>
                    onUpdateElement(element.id, {
                      content: { ...element.content, [key]: event.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-emerald-200 bg-white px-2 py-1.5 text-[11px] text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>
            ));
          })()}
          <button
            type="button"
            onClick={() => void handleSyncGlobal()}
            disabled={globalStatus === "saving"}
            className="w-full rounded-lg bg-emerald-600 px-3 py-1.5 text-[10px] font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            {globalStatus === "saving"
              ? "Sincronizando..."
              : globalStatus === "saved"
                ? "Global actualizado"
                : globalStatus === "error"
                  ? "Error al sincronizar"
                  : "Sincronizar widget global"}
          </button>
        </div>
      )}

      {component && (
        <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-xl space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-indigo-800 font-bold uppercase tracking-wider">
              Instancia de componente
            </span>
            <span className="max-w-[140px] truncate text-[9px] text-indigo-600" title={component.title}>
              {component.title}
            </span>
          </div>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => onEditComponent?.(component.id)}
              className="flex-1 rounded-lg bg-indigo-600 px-2 py-1.5 text-[9px] font-semibold text-white hover:bg-indigo-700"
            >
              Editar componente
            </button>
            <button
              type="button"
              onClick={() => onUnlinkComponent?.(element)}
              className="flex-1 rounded-lg border border-indigo-300 bg-white px-2 py-1.5 text-[9px] font-semibold text-indigo-700 hover:bg-indigo-100"
              title="Convierte la instancia en elementos independientes"
            >
              Desvincular
            </button>
          </div>

          <div className="space-y-1">
            <div className="text-[9px] font-bold uppercase tracking-wider text-indigo-700">
              Overrides de esta instancia
            </div>
            {collectOverrideTargets(component.elements).length === 0 && (
              <p className="text-[9px] text-indigo-900/60">
                El componente no tiene elementos de texto para sobrescribir.
              </p>
            )}
            {collectOverrideTargets(component.elements).map((target) => {
              const override = componentOverrides[target.id] || {};
              const textField: "text" | "label" = target.type === "button" ? "label" : "text";
              return (
                <div key={target.id} className="rounded-lg border border-indigo-200 bg-white p-2">
                  <div className="mb-1 flex items-center justify-between gap-1">
                    <span className="truncate text-[8px] uppercase tracking-wider text-slate-400">
                      {target.type} · {target.id}
                    </span>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          setOverrideEditorId(overrideEditorId === target.id ? null : target.id)
                        }
                        className="text-[8px] font-semibold text-indigo-600 hover:text-indigo-800"
                      >
                        Estilos
                      </button>
                      <button
                        type="button"
                        onClick={() => resetComponentOverride(target.id)}
                        className="text-[8px] font-semibold text-slate-400 hover:text-red-500"
                      >
                        Restablecer
                      </button>
                    </div>
                  </div>
                  <input
                    value={(override as Record<string, unknown>)[textField] as string ?? target.text}
                    onChange={(event) => setComponentOverride(target.id, { [textField]: event.target.value })}
                    className="w-full rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                  {overrideEditorId === target.id && (
                    <div className="mt-2 rounded-lg border border-slate-200 p-2">
                      <ClassStyleEditor
                        styles={override.style || {}}
                        hideStates
                        onChange={(_state, patch) =>
                          setComponentOverride(target.id, {
                            style: { ...(override.style || {}), ...patch },
                          })
                        }
                        onUnset={(_state, key) => {
                          const next = { ...(override.style || {}) };
                          delete next[key];
                          setComponentOverride(target.id, { style: next });
                        }}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <p className="text-[9px] text-indigo-900/60">
            Slots: {element.children?.length || 0} elemento(s) insertados. Con la instancia
            seleccionada, anade widgets desde la barra lateral para llenar el slot.
          </p>
        </div>
      )}

      <div className="space-y-1.5">
        <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
          Slot de componente
        </label>
        <input
          value={String(element.content.componentSlot || "")}
          onChange={(event) =>
            onUpdateElement(element.id, {
              content: {
                ...element.content,
                componentSlot: event.target.value || undefined,
              },
            })
          }
          placeholder="ej: contenido (solo al editar un componente)"
          className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
        />
      </div>

      <div className="space-y-1.5">
        <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
          Visibilidad
        </label>
        <select
          value={s.hiddenOn || "none"}
          onChange={(e) => handleUpdateStyle({ hiddenOn: e.target.value as any })}
          className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
        >
          <option value="none">Visible en todos los dispositivos</option>
          <option value="desktop">Ocultar en escritorio</option>
          <option value="tablet">Ocultar en tablet</option>
          <option value="mobile">Ocultar en movil</option>
          <option value="tablet-mobile">Ocultar en tablet y movil</option>
        </select>
      </div>

      <div className="p-3 bg-indigo-50/60 border border-indigo-100 rounded-xl space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[10px] text-indigo-700 font-bold uppercase tracking-wider flex items-center gap-1">
            <Boxes className="w-3 h-3" />
            Clases globales
          </span>
          {classesCanEdit && (
            <button
              type="button"
              onClick={onManageClasses}
              className="text-[9px] font-semibold text-indigo-600 hover:text-indigo-800"
            >
              Administrar
            </button>
          )}
        </div>

        {assignedClasses.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {assignedClasses.map((id) => {
              const cls = classes.find((item) => item.id === id);
              return (
                <span
                  key={id}
                  className="flex items-center gap-1 rounded-full border border-indigo-200 bg-white px-2 py-0.5 text-[9px] text-indigo-700"
                  title={classDomName(id)}
                >
                  <span className="max-w-[110px] truncate">{cls?.name || id}</span>
                  <button
                    type="button"
                    onClick={() => setAssignedClasses(assignedClasses.filter((item) => item !== id))}
                    className="text-indigo-400 hover:text-red-500"
                    title="Quitar clase"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                </span>
              );
            })}
          </div>
        ) : (
          <p className="text-[9px] text-slate-500">
            Sin clases. Asigna una para compartir estilos entre elementos.
          </p>
        )}

        <select
          value=""
          onChange={(e) => {
            addAssignedClass(e.target.value);
            e.currentTarget.value = "";
          }}
          className="w-full bg-white border border-indigo-200 rounded-lg px-2 py-1.5 text-[10px] text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer"
        >
          <option value="">Anadir clase...</option>
          {classes
            .filter((cls) => !assignedClasses.includes(cls.id))
            .map((cls) => (
              <option key={cls.id} value={cls.id}>{cls.name}</option>
            ))}
        </select>

        <div className="flex gap-1">
          <input
            value={newClassName}
            onChange={(e) => setNewClassName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") createAndAssignClass();
            }}
            placeholder={classesCanEdit ? "Nueva clase" : "Solo lectura"}
            disabled={!classesCanEdit}
            className="min-w-0 flex-1 bg-white border border-indigo-200 rounded-lg px-2 py-1.5 text-[10px] text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:opacity-50"
          />
          <button
            type="button"
            onClick={createAndAssignClass}
            disabled={!classesCanEdit}
            className="rounded-lg bg-indigo-600 p-1.5 text-white hover:bg-indigo-700 disabled:opacity-40"
            title="Crear y asignar clase"
          >
            <Plus className="w-3 h-3" />
          </button>
        </div>
      </div>

      <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[10px] text-slate-600 font-bold uppercase tracking-wider">
            Clase local
          </span>
          {s.localClass && (
            <span className="text-[9px] text-slate-400">
              Solo este elemento
            </span>
          )}
        </div>

        {s.localClass ? (
          <>
            <input
              value={s.localClass.name}
              onChange={(e) => {
                handleUpdateStyle({
                  localClass: { ...s.localClass!, name: e.target.value.slice(0, 60) },
                });
              }}
              className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-[10px] text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
            <div className="flex flex-wrap gap-1">
              <button
                type="button"
                onClick={() => setShowLocalEditor((value) => !value)}
                className="rounded border border-slate-200 bg-white px-2 py-1 text-[9px] font-semibold text-slate-600 hover:border-indigo-300 hover:text-indigo-700"
              >
                {showLocalEditor ? "Ocultar estilos" : "Editar estilos"}
              </button>
              <button
                type="button"
                onClick={captureLocalStyles}
                className="rounded border border-slate-200 bg-white px-2 py-1 text-[9px] font-semibold text-slate-600 hover:border-indigo-300 hover:text-indigo-700"
                title="Copia los estilos locales actuales a la clase local"
              >
                Capturar estilos
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowLocalEditor(false);
                  handleUpdateStyle({ localClass: undefined });
                }}
                className="rounded border border-slate-200 bg-white px-2 py-1 text-[9px] font-semibold text-slate-500 hover:border-red-200 hover:text-red-600"
              >
                Eliminar
              </button>
            </div>

            {showLocalEditor && (
              <div className="rounded-lg border border-slate-200 bg-white p-2">
                <ClassStyleEditor
                  styles={s.localClass.styles}
                  hover={s.localClass.hover}
                  active={s.localClass.active}
                  focus={s.localClass.focus}
                  visited={s.localClass.visited}
                  checked={s.localClass.checked}
                  onChange={updateLocalClass}
                  onUnset={(state, key) => updateLocalClass(state, { [key]: "" } as Partial<ElementStyle>)}
                />
              </div>
            )}
          </>
        ) : (
          <div className="flex gap-1">
            <input
              value={localName}
              onChange={(e) => setLocalName(e.target.value)}
              placeholder="Ej: boton-destacado"
              className="min-w-0 flex-1 bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-[10px] text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
            <button
              type="button"
              onClick={() => {
                const name = localName.trim();
                if (!name) return;
                handleUpdateStyle({
                  localClass: {
                    name,
                    styles: {},
                    hover: {},
                    active: {},
                    focus: {},
                    visited: {},
                    checked: {},
                  },
                });
                setShowLocalEditor(true);
              }}
              className="rounded-lg bg-slate-800 px-2 py-1.5 text-[9px] font-semibold text-white hover:bg-slate-900"
            >
              Crear
            </button>
          </div>
        )}

        {(s.localOverrides || []).filter((key) => (CLASS_STYLE_KEYS as string[]).includes(key)).length > 0 && (
          <div className="space-y-1 pt-1">
            <div className="text-[8px] font-bold uppercase tracking-wider text-slate-400">
              Sobrescrituras locales (ganan a las clases)
            </div>
            <div className="flex flex-wrap gap-1">
              {(s.localOverrides || [])
                .filter((key) => (CLASS_STYLE_KEYS as string[]).includes(key))
                .map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => removeLocalOverride(key)}
                    className="flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[8px] text-amber-700 hover:bg-white"
                    title="Quitar la sobrescritura y dejar que la clase controle esta propiedad"
                  >
                    <span>{key}</span>
                    <X className="w-2.5 h-2.5" />
                  </button>
                ))}
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1.5">
          <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
            Etiqueta HTML
          </label>
          <select
            value={s.htmlTag || "section"}
            onChange={(e) => handleUpdateStyle({ htmlTag: e.target.value })}
            className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          >
            {["section", "div", "main", "article", "header", "footer", "nav", "aside", "h1", "h2", "h3", "h4", "p", "span"].map((tag) => (
              <option key={tag} value={tag}>{tag}</option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
            CSS ID
          </label>
          <input
            type="text"
            value={s.cssId || ""}
            onChange={(e) => handleUpdateStyle({ cssId: e.target.value })}
            placeholder="mi-ancla"
            className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
          Clase CSS personalizada
        </label>
        <input
          type="text"
          value={s.customClass || ""}
          onChange={(e) => handleUpdateStyle({ customClass: e.target.value })}
          className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500"
          placeholder="mi-clase-extra"
        />
      </div>

      <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[10px] text-slate-600 font-bold uppercase tracking-wider">
            Atributos personalizados
          </span>
          <span className="text-[9px] text-slate-400">
            data-* / aria-*
          </span>
        </div>

        {customAttributes.length === 0 ? (
          <p className="text-[9px] leading-relaxed text-slate-500">
            Añade atributos de datos o accesibilidad. Se imprimen en el HTML del
            frontend y ayudan a integrar scripts, analítica o lectores de pantalla.
          </p>
        ) : (
          <div className="space-y-1.5">
            {customAttributes.map((attribute) => {
              const invalid =
                attribute.name.trim() !== "" &&
                !isValidCustomAttributeName(attribute.name);
              return (
                <div key={attribute.id} className="flex items-start gap-1">
                  <input
                    value={attribute.name}
                    onChange={(e) =>
                      updateCustomAttribute(attribute.id, { name: e.target.value })
                    }
                    placeholder="data-testid"
                    className={`min-w-0 flex-1 rounded-lg border bg-white px-2 py-1.5 text-[10px] font-mono text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500 ${
                      invalid ? "border-red-300" : "border-slate-200"
                    }`}
                  />
                  <input
                    value={attribute.value}
                    onChange={(e) =>
                      updateCustomAttribute(attribute.id, { value: e.target.value })
                    }
                    placeholder="valor"
                    className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[10px] text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                  <button
                    type="button"
                    onClick={() => removeCustomAttribute(attribute.id)}
                    className="mt-0.5 rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-500"
                    title="Quitar atributo"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        <button
          type="button"
          onClick={addCustomAttribute}
          className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[9px] font-semibold text-slate-600 hover:border-indigo-300 hover:text-indigo-700"
        >
          <Plus className="h-3 w-3" />
          Añadir atributo
        </button>
        {customAttributes.some(
          (attribute) =>
            attribute.name.trim() !== "" &&
            !isValidCustomAttributeName(attribute.name),
        ) && (
          <p className="text-[9px] font-medium text-red-600">
            Solo se aceptan nombres que empiecen por data- o aria-.
          </p>
        )}
      </div>

      {canEditCode && (
        <div className="space-y-1.5">
          <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
            CSS personalizado
          </label>
          <textarea
            value={s.customCss || ""}
            onChange={(e) => handleUpdateStyle({ customCss: e.target.value })}
            rows={5}
            className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-[11px] text-emerald-400 font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500 resize-none"
            placeholder="color: red; font-size: 20px;"
          />
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        <SelectControl
          label="Posición"
          value={s.position || "static"}
          onChange={(v) => handleUpdateStyle({ position: v as any })}
          options={POSITION_OPTIONS}
        />
        <SpacingControl
          label="Z-Index"
          value={s.zIndex || ""}
          onChange={(v) => handleUpdateStyle({ zIndex: v })}
          min={-100}
          max={9999}
        />
      </div>

      {/* Motion Effects & Scroll Animations */}
      <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
        <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block flex items-center gap-1">
          <Sparkles className="w-3 h-3 text-indigo-500" />
          Efectos de Movimiento
        </span>

        <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-2">
          <span className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
            Animación de entrada
          </span>
          <SelectControl
            label="Animación"
            value={s.animationType || "none"}
            onChange={(v) => handleUpdateStyle({ animationType: v as any })}
            options={[
              { label: "Ninguna", value: "none" },
              { label: "Aparecer (Fade In)", value: "fadeIn" },
              { label: "Deslizar Arriba (Slide Up)", value: "slideUp" },
              { label: "Deslizar Abajo (Slide Down)", value: "slideDown" },
              { label: "Deslizar Izquierda (Slide Left)", value: "slideLeft" },
              { label: "Deslizar Derecha (Slide Right)", value: "slideRight" },
              { label: "Zoom In", value: "zoomIn" },
              { label: "Zoom Out", value: "zoomOut" },
            ]}
          />
          {s.animationType && s.animationType !== "none" && (
            <>
              <div className="grid grid-cols-2 gap-2">
                <MotionNumberField
                  label="Duración"
                  value={parseInt(s.animationDuration || "800", 10).toString()}
                  onChange={(value) =>
                    handleUpdateStyle({
                      animationDuration: value === "" ? undefined : `${value}ms`,
                    })
                  }
                  min={100}
                  max={5000}
                  step={100}
                  suffix="ms"
                />
                <MotionNumberField
                  label="Retardo"
                  value={parseInt(s.animationDelay || "0", 10).toString()}
                  onChange={(value) =>
                    handleUpdateStyle({
                      animationDelay: value === "" ? undefined : `${value}ms`,
                    })
                  }
                  min={0}
                  max={5000}
                  step={100}
                  suffix="ms"
                />
              </div>
              <SelectControl
                label="Activación"
                value={s.animationTrigger || "load"}
                onChange={(v) => handleUpdateStyle({ animationTrigger: v as any })}
                options={[
                  { label: "Al cargar la página", value: "load" },
                  { label: "Al entrar en pantalla", value: "viewport" },
                ]}
              />
            </>
          )}
        </div>

        <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-2">
          <span className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
            Efectos de scroll
          </span>
          <p className="text-[8px] leading-relaxed text-slate-400">
            Los valores se interpolan según la posición del elemento en la
            ventana. Usa 0 para desactivar cada efecto.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <MotionNumberField
              label="Vertical"
              value={s.motionScrollVertical}
              onChange={(value) => handleUpdateStyle({ motionScrollVertical: value })}
              min={-400}
              max={400}
              step={10}
              placeholder="0"
              suffix="px"
            />
            <MotionNumberField
              label="Horizontal"
              value={s.motionScrollHorizontal}
              onChange={(value) => handleUpdateStyle({ motionScrollHorizontal: value })}
              min={-400}
              max={400}
              step={10}
              placeholder="0"
              suffix="px"
            />
            <MotionNumberField
              label="Rotación"
              value={s.motionScrollRotate}
              onChange={(value) => handleUpdateStyle({ motionScrollRotate: value })}
              min={-180}
              max={180}
              step={1}
              placeholder="0"
              suffix="deg"
            />
            <MotionNumberField
              label="Escala"
              value={s.motionScrollScale}
              onChange={(value) => handleUpdateStyle({ motionScrollScale: value })}
              min={0.2}
              max={3}
              step={0.05}
              placeholder="1"
              suffix="x"
            />
            <MotionNumberField
              label="Desenfoque"
              value={s.motionScrollBlur}
              onChange={(value) => handleUpdateStyle({ motionScrollBlur: value })}
              min={0}
              max={30}
              step={1}
              placeholder="0"
              suffix="px"
            />
            <MotionNumberField
              label="Transparencia"
              value={s.motionScrollOpacity}
              onChange={(value) => handleUpdateStyle({ motionScrollOpacity: value })}
              min={0}
              max={1}
              step={0.05}
              placeholder="1"
            />
          </div>
        </div>

        <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-2">
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={s.motionParallax === "1"}
              onChange={(event) =>
                handleUpdateStyle({
                  motionParallax: event.target.checked ? "1" : undefined,
                })
              }
              className="rounded accent-indigo-600"
            />
            <span className="text-[10px] font-semibold text-slate-700">
              Parallax
            </span>
          </label>
          {s.motionParallax === "1" && (
            <div className="grid grid-cols-2 gap-2">
              <MotionNumberField
                label="Intensidad"
                value={s.motionParallaxSpeed || "0.5"}
                onChange={(value) =>
                  handleUpdateStyle({ motionParallaxSpeed: value })
                }
                min={-2}
                max={2}
                step={0.05}
                suffix="x"
              />
              <SelectControl
                label="Eje"
                value={s.motionParallaxAxis || "y"}
                onChange={(v) =>
                  handleUpdateStyle({ motionParallaxAxis: v as "y" | "x" })
                }
                options={[
                  { label: "Vertical", value: "y" },
                  { label: "Horizontal", value: "x" },
                ]}
              />
            </div>
          )}
        </div>

        <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-2">
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={s.motionSticky === "1"}
              onChange={(event) =>
                handleUpdateStyle({
                  motionSticky: event.target.checked ? "1" : undefined,
                })
              }
              className="rounded accent-indigo-600"
            />
            <span className="text-[10px] font-semibold text-slate-700">
              Sticky
            </span>
          </label>
          {s.motionSticky === "1" && (
            <MotionNumberField
              label="Separación superior"
              value={s.motionStickyOffset || "0"}
              onChange={(value) => handleUpdateStyle({ motionStickyOffset: value })}
              min={0}
              max={600}
              step={1}
              suffix="px"
            />
          )}
        </div>

        <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-2">
          <span className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
            Efectos de ratón
          </span>
          <div className="grid grid-cols-2 gap-2">
            <MotionNumberField
              label="3D Tilt"
              value={s.motionMouseTilt}
              onChange={(value) => handleUpdateStyle({ motionMouseTilt: value })}
              min={0}
              max={45}
              step={1}
              placeholder="0"
              suffix="deg"
            />
            <MotionNumberField
              label="Mouse track"
              value={s.motionMouseTrack}
              onChange={(value) => handleUpdateStyle({ motionMouseTrack: value })}
              min={0}
              max={100}
              step={1}
              placeholder="0"
              suffix="px"
            />
          </div>
        </div>

        <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-2">
          <span className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
            Scroll snap
          </span>
          <SelectControl
            label="Tipo"
            value={s.motionScrollSnap || "none"}
            onChange={(v) =>
              handleUpdateStyle({
                motionScrollSnap: v as "none" | "container" | "item",
              })
            }
            options={[
              { label: "Ninguno", value: "none" },
              { label: "Contenedor de snap", value: "container" },
              { label: "Punto de anclaje", value: "item" },
            ]}
          />
          {s.motionScrollSnap && s.motionScrollSnap !== "none" && (
            <div className="grid grid-cols-2 gap-2">
              <SelectControl
                label="Eje"
                value={s.motionScrollSnapAxis || "y"}
                onChange={(v) =>
                  handleUpdateStyle({ motionScrollSnapAxis: v as "y" | "x" })
                }
                options={[
                  { label: "Vertical", value: "y" },
                  { label: "Horizontal", value: "x" },
                ]}
              />
              {s.motionScrollSnap === "item" && (
                <SelectControl
                  label="Alineación"
                  value={s.motionScrollSnapAlign || "start"}
                  onChange={(v) =>
                    handleUpdateStyle({
                      motionScrollSnapAlign: v as "start" | "center" | "end",
                    })
                  }
                  options={[
                    { label: "Inicio", value: "start" },
                    { label: "Centro", value: "center" },
                    { label: "Fin", value: "end" },
                  ]}
                />
              )}
            </div>
          )}
        </div>

        <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-indigo-100 bg-indigo-50 px-2 py-2">
          <input
            type="checkbox"
            checked={!!s.motionMobile}
            onChange={(event) =>
              handleUpdateStyle({ motionMobile: event.target.checked })
            }
            className="mt-0.5 rounded accent-indigo-600"
          />
          <span>
            <span className="block text-[10px] font-semibold text-indigo-800">
              Aplicar efectos en móvil
            </span>
            <span className="block text-[8px] leading-relaxed text-indigo-700/70">
              Por defecto scroll, parallax, sticky y ratón se desactivan en
              pantallas pequeñas para no romper el responsive.
            </span>
          </span>
        </label>
      </div>

      <SelectControl
        label="Overflow"
        value={s.overflow || "visible"}
        onChange={(v) => handleUpdateStyle({ overflow: v as any })}
        options={[
          { label: "Visible", value: "visible" },
          { label: "Oculto", value: "hidden" },
          { label: "Auto", value: "auto" },
          { label: "Scroll", value: "scroll" },
        ]}
      />

      <div className="border-t border-slate-200 pt-3 mt-3">
        <div className="flex items-center justify-between mb-2">
          <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">
            Binding Dinámico WP
          </label>
          <button
            onClick={() => {
              setDynamicEnabled(!dynamicEnabled);
              if (dynamicEnabled) {
                onUpdateElement(element.id, {
                  dynamicBinding: undefined,
                });
              } else {
                onUpdateElement(element.id, {
                  dynamicBinding: {
                    enabled: true,
                    fieldKey: "post_title",
                    fallbackValue: "",
                  },
                });
              }
            }}
            className={`relative w-9 h-5 rounded-full transition-colors cursor-pointer ${
              dynamicEnabled ? "bg-indigo-500" : "bg-slate-300"
            }`}
          >
            <div
              className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${
                dynamicEnabled ? "translate-x-4" : "translate-x-0.5"
              }`}
            />
          </button>
        </div>
        {dynamicEnabled && element.dynamicBinding && (
          <div className="space-y-2">
            <SelectControl
              label="Campo"
              value={element.dynamicBinding.fieldKey}
              onChange={(v) =>
                onUpdateElement(element.id, {
                  dynamicBinding: {
                    ...element.dynamicBinding!,
                    fieldKey: v as any,
                  },
                })
              }
              options={[
                { label: "Título del post", value: "post_title" },
                { label: "Autor", value: "post_author" },
                { label: "Fecha", value: "post_date" },
                { label: "Título del sitio", value: "site_title" },
                { label: "Meta personalizado", value: "custom_meta" },
                { label: "Woo · Nombre producto", value: "woo_title" },
                { label: "Woo · Precio", value: "woo_price" },
                { label: "Woo · SKU", value: "woo_sku" },
                { label: "Woo · Valoración", value: "woo_rating" },
                { label: "Woo · Stock", value: "woo_stock" },
                { label: "Woo · Cantidad stock", value: "woo_stock_qty" },
                { label: "Woo · Descripción corta", value: "woo_short_description" },
                { label: "Woo · Categorías", value: "woo_categories" },
              ]}
            />
            <div className="space-y-1.5">
              <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                Valor de respaldo
              </label>
              <input
                type="text"
                value={element.dynamicBinding.fallbackValue}
                onChange={(e) =>
                  onUpdateElement(element.id, {
                    dynamicBinding: {
                      ...element.dynamicBinding!,
                      fallbackValue: e.target.value,
                    },
                  })
                }
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function AIPanel({
  prompt,
  setPrompt,
  blockType,
  setBlockType,
  onGenerate,
  isGenerating,
  message,
}: {
  prompt: string;
  setPrompt: (v: string) => void;
  blockType: string;
  setBlockType: (v: string) => void;
  onGenerate: (prompt: string, type: string) => void;
  isGenerating: boolean;
  message?: string | null;
}) {
  const blockTypes = [
    { value: "hero", label: "Hero / Cabecera" },
    { value: "features", label: "Características" },
    { value: "testimonials", label: "Testimonios" },
    { value: "pricing", label: "Tabla de Precios" },
    { value: "faq", label: "Preguntas Frecuentes" },
    { value: "cta", label: "Call to Action" },
  ];

  return (
    <div className="flex-1 overflow-y-auto p-3 space-y-4">
      <div>
        <h3 className="text-xs font-bold text-slate-800 mb-2">
          Generador de Bloques IA
        </h3>
        <p className="text-[10px] text-slate-500 mb-3">
          Describe el bloque que necesitas y la IA lo creará automáticamente
          optimizado para WordPress.
        </p>

        <div className="space-y-2">
          <div className="space-y-1.5">
            <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
              Tipo de Bloque
            </label>
            <select
              value={blockType}
              onChange={(e) => setBlockType(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            >
              {blockTypes.map((bt) => (
                <option key={bt.value} value={bt.value}>
                  {bt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
              Descripción
            </label>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={5}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500 resize-none"
              placeholder="Un hero section con fondo degradado oscuro, título grande, subtítulo y botón de acción verde..."
            />
          </div>

          <button
            onClick={() => onGenerate(prompt, blockType)}
            disabled={isGenerating || !prompt.trim()}
            className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white font-bold py-2.5 rounded-xl text-xs transition-colors flex items-center justify-center space-x-2 cursor-pointer"
          >
            {isGenerating ? (
              <>
                <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <span>Generando...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                <span>Generar Bloque</span>
              </>
            )}
          </button>
          {message && (
            <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[10px] leading-relaxed text-amber-800">
              {message}
            </div>
          )}
        </div>
      </div>

      <div className="bg-slate-50 rounded-xl border border-slate-200 p-3">
        <h4 className="text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-2">
          Estándares de Calidad
        </h4>
        <div className="space-y-1.5">
          {[
            "Accesibilidad WCAG AAA",
            "Marcadores Gutenberg nativos",
            "DOM ultra-optimizado",
            "CSS inline mínimo",
          ].map((item) => (
            <div key={item} className="flex items-center space-x-2">
              <Zap className="w-3 h-3 text-emerald-500" />
              <span className="text-[10px] text-slate-600">{item}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function CollapsibleSection({
  title,
  icon,
  expanded,
  onToggle,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  expanded: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="border border-slate-200 rounded-xl overflow-hidden">
      <button
        onClick={onToggle}
        className="w-full flex items-center justify-between px-3 py-2.5 bg-slate-50 hover:bg-slate-100 transition-colors cursor-pointer"
      >
        <div className="flex items-center space-x-2">
          <span className="text-slate-500">{icon}</span>
          <span className="text-[11px] font-bold text-slate-700">{title}</span>
        </div>
        {expanded ? (
          <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
        ) : (
          <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
        )}
      </button>
      {expanded && (
        <div className="p-3 space-y-3 border-t border-slate-100">
          {children}
        </div>
      )}
    </div>
  );
}

function ImageUploadSection({ element, updateContent }: any) {
  const openMedia = useWpMedia((url) => updateContent({ url }));
  return (
    <>
      <div className="space-y-1.5">
        <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">Imagen</label>
        <div className="flex space-x-1">
          <input type="text" value={element.content.url || ""} onChange={(e) => updateContent({ url: e.target.value })} className="flex-1 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500" placeholder="URL o subir archivo..." />
          <button onClick={openMedia} className="px-3 bg-indigo-500 text-white text-xs font-medium rounded-lg hover:bg-indigo-600 cursor-pointer whitespace-nowrap">Subir</button>
        </div>
        {element.content.url && <div className="mt-2 rounded-lg overflow-hidden border border-slate-200"><img src={element.content.url} alt="" className="w-full h-32 object-cover" /></div>}
      </div>
      <div className="space-y-1.5"><label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">Alt</label><input type="text" value={element.content.alt || ""} onChange={(e) => updateContent({ alt: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500" placeholder="Descripcion" /></div>
    </>
  );
}

export default memo(Sidebar);
