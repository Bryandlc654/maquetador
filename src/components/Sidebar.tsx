import React, { useState, useCallback, memo, useEffect } from "react";
import ContainerLayoutPanel from "./inspector/ContainerLayoutPanel";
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
} from "lucide-react";
import { ElementType, PageElement } from "../types";
import { generateId, defaultStyles } from "../data";
import { getDefaultStyle } from "../utils/styleBuilder";
import ColorPicker from "./inspector/ColorPicker";
import SpacingControl from "./inspector/SpacingControl";
import FontSelector from "./inspector/FontSelector";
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

interface SidebarProps {
  onAddElement: (type: ElementType) => void;
  activeElement: PageElement | null;
  onUpdateElement: (id: string, updated: Partial<PageElement>) => void;
  onDeleteElement: (id: string) => void;
  onMoveElement: (id: string, direction: "up" | "down") => void;
  onGenerateAIBlock: (prompt: string, type: string) => void;
  isGeneratingAI: boolean;
  onImportTemplate: (name: string) => void;
}

type InspectorTab = "content" | "style" | "advanced";
type SidebarMode = "widgets" | "inspector" | "ai";

function Sidebar({
  onAddElement,
  activeElement,
  onUpdateElement,
  onDeleteElement,
  onMoveElement,
  onGenerateAIBlock,
  isGeneratingAI,
  onImportTemplate,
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

  const toggleSection = (key: string) =>
    setExpandedSections((prev) => ({ ...prev, [key]: !prev[key] }));

  const updateStyle = useCallback(
    (partial: Partial<PageElement["style"]>) => {
      if (!activeElement) return;
      const dev = (window as any).__velocita_device;
      if (dev && dev !== "desktop") {
        const currentResponsive = activeElement.style.responsive || {};
        const deviceOverrides = currentResponsive[dev] || {};
        onUpdateElement(activeElement.id, {
          style: { ...activeElement.style, responsive: { ...currentResponsive, [dev]: { ...deviceOverrides, ...partial } } },
        });
      } else {
        onUpdateElement(activeElement.id, {
          style: { ...activeElement.style, ...partial },
        });
      }
    },
    [activeElement, onUpdateElement]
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

  // Only switch to inspector when element is first selected, not on every render
  useEffect(() => { if (activeElement) setSidebarMode("inspector"); }, [activeElement?.id]);

  return (
    <div className="w-80 bg-white border-r border-slate-200 flex flex-col h-full overflow-hidden">
      <SidebarHeader
        mode={sidebarMode}
        setMode={setSidebarMode}
        hasActive={!!activeElement}
      />

      {sidebarMode === "widgets" && (
        <WidgetsPanel
          onAddElement={onAddElement}
          showTemplates={showTemplates}
          setShowTemplates={setShowTemplates}
          onImportTemplate={onImportTemplate}
        />
      )}

      {sidebarMode === "inspector" && activeElement && (
        <InspectorPanel
          element={activeElement}
          inspectorTab={inspectorTab}
          setInspectorTab={setInspectorTab}
          expandedSections={expandedSections}
          toggleSection={toggleSection}
          updateStyle={updateStyle}
          updateContent={updateContent}
          onUpdateElement={onUpdateElement}
          onDeleteElement={onDeleteElement}
          onMoveElement={onMoveElement}
        />
      )}

      {sidebarMode === "ai" && (
        <AIPanel
          prompt={aiPrompt}
          setPrompt={setAiPrompt}
          blockType={aiBlockType}
          setBlockType={setAiBlockType}
          onGenerate={onGenerateAIBlock}
          isGenerating={isGeneratingAI}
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
  showTemplates,
  setShowTemplates,
  onImportTemplate,
}: {
  onAddElement: (type: ElementType) => void;
  showTemplates: boolean;
  setShowTemplates: (v: boolean) => void;
  onImportTemplate: (name: string) => void;
}) {
  const widgetGroups = [
    { title: "Estructura", items: [{ type: ElementType.SECTION, label: "Seccion", desc: "Contenedor flexible", icon: LayoutGrid },{ type: ElementType.CONTAINER, label: "Container", desc: "Flex/Grid puro", icon: LayoutGrid },{ type: ElementType.CAROUSEL, label: "Carrusel", desc: "Slider", icon: LayoutTemplate },{ type: ElementType.DIVIDER, label: "Separador", desc: "Linea", icon: Layers },{ type: ElementType.SPACER, label: "Espaciador", desc: "Espacio", icon: Layers },{ type: ElementType.MENU_ANCHOR, label: "Anchor", desc: "Ancla", icon: Hash }] },
    { title: "Texto", items: [{ type: ElementType.HEADING, label: "Encabezado", desc: "H1-H6", icon: Type },{ type: ElementType.PARAGRAPH, label: "Parrafo", desc: "Texto", icon: Type },{ type: ElementType.ICON_BOX, label: "Icono+Texto", desc: "Icono", icon: Layers },{ type: ElementType.ACCORDION, label: "Acordeon", desc: "FAQ", icon: ChevronDown },{ type: ElementType.TABS, label: "Pestanas", desc: "Tabs", icon: Layers },{ type: ElementType.CTA, label: "CTA", desc: "Accion", icon: Link2 },{ type: ElementType.BLOCKQUOTE, label: "Cita", desc: "Quote", icon: Type }] },
    { title: "Medios", items: [{ type: ElementType.BUTTON, label: "Boton", desc: "Link", icon: Link2 },{ type: ElementType.IMAGE, label: "Imagen", desc: "Foto", icon: ImageIcon },{ type: ElementType.IMAGE_SLIDER, label: "Slider", desc: "Slider img", icon: Layers },{ type: ElementType.VIDEO, label: "Video", desc: "Video", icon: Code },{ type: ElementType.AUDIO, label: "Audio", desc: "Audio", icon: Code },{ type: ElementType.GALLERY, label: "Galeria", desc: "Grid", icon: ImageIcon },{ type: ElementType.SITE_LOGO, label: "Logo", desc: "Logo", icon: ImageIcon },{ type: ElementType.FLIP_BOX, label: "Flip Box", desc: "3D", icon: Layers }] },
    { title: "Dinamicos", items: [{ type: ElementType.STAT_CARD, label: "Estadistica", desc: "Metrica", icon: BarChart3 },{ type: ElementType.COUNTER, label: "Contador", desc: "Numero", icon: Hash },{ type: ElementType.PROGRESS_BAR, label: "Progreso", desc: "%", icon: BarChart3 },{ type: ElementType.STAR_RATING, label: "Rating", desc: "Estrellas", icon: BarChart3 },{ type: ElementType.COUNTDOWN, label: "Countdown", desc: "Cuenta atras", icon: BarChart3 },{ type: ElementType.TESTIMONIAL, label: "Testimonio", desc: "Cita", icon: Type },{ type: ElementType.PRICE_TABLE, label: "Precios", desc: "Plan", icon: Hash },{ type: ElementType.TEAM_MEMBER, label: "Equipo", desc: "Persona", icon: Type },{ type: ElementType.POST_LIST, label: "Blog", desc: "Posts", icon: List },{ type: ElementType.LOOP_GRID, label: "Loop Grid", desc: "Rejilla dinamica", icon: LayoutGrid },{ type: ElementType.HTML_BLOCK, label: "HTML", desc: "Codigo", icon: Code }] },
    { title: "Utilidades", items: [{ type: ElementType.ALERT, label: "Alerta", desc: "Aviso", icon: Type },{ type: ElementType.SOCIAL_ICONS, label: "Redes", desc: "Social", icon: Link2 },{ type: ElementType.SHARING_BUTTONS, label: "Compartir", desc: "Share", icon: Link2 },{ type: ElementType.GOOGLE_MAPS, label: "Maps", desc: "Mapa", icon: ExternalLink }] },
    { title: "Formularios", items: [{ type: ElementType.FORM, label: "Formulario", desc: "Form", icon: Type },{ type: ElementType.LOGIN, label: "Login", desc: "Acceso", icon: Type },{ type: ElementType.NEWSLETTER, label: "Newsletter", desc: "Email", icon: Type },{ type: ElementType.SEARCH, label: "Busqueda", desc: "Search", icon: Type },{ type: ElementType.TABLE_WIDGET, label: "Tabla", desc: "Datos", icon: List }] },
    { title: "Navegacion", items: [{ type: ElementType.BREADCRUMBS, label: "Breadcrumbs", desc: "Ruta", icon: Type },{ type: ElementType.SCROLL_TOP, label: "ScrollTop", desc: "Arriba", icon: Type },{ type: ElementType.WHATSAPP, label: "WhatsApp", desc: "Chat", icon: Link2 }] },
    { title: "WooCommerce", items: [
      { type: ElementType.PRODUCT_GRID, label: "Productos", desc: "WC Grid", icon: LayoutGrid },
      { type: ElementType.WC_PRODUCT_TITLE, label: "Título Producto", desc: "Title", icon: Type },
      { type: ElementType.WC_PRODUCT_PRICE, label: "Precio Producto", desc: "Price", icon: Tag },
      { type: ElementType.WC_PRODUCT_RATING, label: "Rating Producto", desc: "Rating", icon: Star },
      { type: ElementType.WC_PRODUCT_DESCRIPTION, label: "Descripción WC", desc: "Desc", icon: Type },
      { type: ElementType.WC_PRODUCT_GALLERY, label: "Galería Producto", desc: "Gallery", icon: ImageIcon },
      { type: ElementType.WC_PRODUCT_ADD_TO_CART, label: "Form Add to Cart", desc: "Formulario", icon: ShoppingCart },
      { type: ElementType.ADD_TO_CART, label: "Botón Carrito", desc: "Simple", icon: ShoppingCart },
      { type: ElementType.WC_PRODUCT_META, label: "Meta Producto", desc: "SKU/Cat", icon: Tag },
      { type: ElementType.WC_PRODUCT_TABS, label: "Pestañas WC", desc: "Tabs", icon: Layers },
      { type: ElementType.WC_RELATED_PRODUCTS, label: "Relacionados", desc: "Related", icon: ShoppingBag },
      { type: ElementType.WC_BREADCRUMBS, label: "Breadcrumbs WC", desc: "Ruta", icon: Type },
      { type: ElementType.WC_CART_PAGE, label: "Página Carrito", desc: "Cart Page", icon: ShoppingCart },
      { type: ElementType.WC_CHECKOUT_PAGE, label: "Página Checkout", desc: "Pago Page", icon: CreditCard },
      { type: ElementType.WC_MINI_CART, label: "Carrito Flotante", desc: "Mini-Cart Drawer", icon: ShoppingBag },
    ] },
    { title: "Popups", items: [{ type: ElementType.POPUP, label: "Popup", desc: "Modal", icon: Layers }] },
  ];

  const templates = [
    { id: "saas", label: "SaaS Landing", icon: "🚀" },
    { id: "agency", label: "Agencia Creativa", icon: "🎨" },
    { id: "minimalist", label: "Minimalista", icon: "✨" },
  ];

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="p-3">
        {widgetGroups.map((group) => (
          <div key={group.title} className="mb-4">
            <h3 className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mb-2 px-1">
              {group.title}
            </h3>
            <div className="grid grid-cols-2 gap-1.5">
              {group.items.map((w) => {
                const Icon = w.icon;
                return (
                  <button
                    key={w.type}
                    draggable
                    onDragStart={(e) => { e.dataTransfer.setData("text/plain", w.type); e.dataTransfer.effectAllowed = "all"; const d = document.createElement("div"); d.textContent = w.label; d.style.cssText = "padding:4px 12px;background:#1e293b;color:#fff;font-size:11px;border-radius:4px;font-family:sans-serif;position:fixed;top:-100px"; document.body.appendChild(d); e.dataTransfer.setDragImage(d, 24, 10); setTimeout(() => d.remove(), 0); }}
                    onClick={() => onAddElement(w.type)}
                    className="flex flex-col items-center justify-center p-3 bg-slate-50 border border-slate-200 rounded-xl hover:border-indigo-300 hover:bg-indigo-50 transition-all group cursor-grab active:cursor-grabbing"
                  >
                    <Icon className="w-5 h-5 text-slate-400 group-hover:text-indigo-500 mb-1.5 transition-colors" />
                    <span className="text-[10px] font-bold text-slate-600 group-hover:text-indigo-700">
                      {w.label}
                    </span>
                    <span className="text-[8px] text-slate-400 mt-0.5 hidden">
                      {w.desc}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}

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
  inspectorTab,
  setInspectorTab,
  expandedSections,
  toggleSection,
  updateStyle,
  updateContent,
  onUpdateElement,
  onDeleteElement,
  onMoveElement,
}: {
  element: PageElement;
  inspectorTab: InspectorTab;
  setInspectorTab: (t: InspectorTab) => void;
  expandedSections: Record<string, boolean>;
  toggleSection: (key: string) => void;
  updateStyle: (partial: Partial<PageElement["style"]>) => void;
  updateContent: (partial: Partial<PageElement["content"]>) => void;
  onUpdateElement: (id: string, updated: Partial<PageElement>) => void;
  onDeleteElement: (id: string) => void;
  onMoveElement: (id: string, direction: "up" | "down") => void;
}) {
  const s = element.style;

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
              onClick={() => onMoveElement(element.id, "up")}
              className="p-1 rounded hover:bg-slate-200 text-slate-500 cursor-pointer"
              title="Mover arriba"
            >
              <ArrowUp className="w-3 h-3" />
            </button>
            <button
              onClick={() => onMoveElement(element.id, "down")}
              className="p-1 rounded hover:bg-slate-200 text-slate-500 cursor-pointer"
              title="Mover abajo"
            >
              <ArrowDown className="w-3 h-3" />
            </button>
            <button
              onClick={() => {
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
              onClick={() => onDeleteElement(element.id)}
              className="p-1 rounded hover:bg-red-100 text-red-500 cursor-pointer"
              title="Eliminar"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        </div>
        <div className="flex px-3">
          {(["content", "style", "advanced"] as InspectorTab[]).map((tab) => (
            <button
              key={tab}
              onClick={() => setInspectorTab(tab)}
              className={`flex-1 py-2 text-[10px] font-bold uppercase tracking-wider transition-colors border-b-2 cursor-pointer ${
                inspectorTab === tab
                  ? "text-indigo-600 border-indigo-600"
                  : "text-slate-400 border-transparent hover:text-slate-600"
              }`}
            >
              {tab === "content"
                ? "Contenido"
                : tab === "style"
                  ? "Estilo"
                  : "Avanzado"}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {inspectorTab === "content" && (
          <ContentTab element={element} updateContent={updateContent} updateStyle={updateStyle} />
        )}
        {inspectorTab === "style" && (
          <StyleTab
            element={element}
            updateStyle={updateStyle}
            expandedSections={expandedSections}
            toggleSection={toggleSection}
          />
        )}
        {inspectorTab === "advanced" && (
          <AdvancedTab
            element={element}
            updateStyle={updateStyle}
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
}: {
  element: PageElement;
  updateContent: (p: Partial<PageElement["content"]>) => void;
  updateStyle: (p: Partial<PageElement["style"]>) => void;
}) {
  return (
    <div className="space-y-3">
      {(element.type === ElementType.HEADING ||
        element.type === ElementType.PARAGRAPH) && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
              Texto
            </label>
            <DynamicTagPicker
              onSelectTag={(tag) =>
                updateContent({ text: (element.content.text || "") + tag })
              }
            />
          </div>
          <textarea
            value={element.content.text || ""}
            onChange={(e) => updateContent({ text: e.target.value })}
            rows={3}
            className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500 resize-none"
            placeholder="Escribe tu texto o elige una etiqueta dinámica..."
          />
        </div>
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
              updateContent({ linkUrl: element.content.linkUrl })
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

      {element.type === ElementType.SECTION && <ContainerLayoutPanel style={element.style} updateStyle={updateStyle} />}
      {element.type === ElementType.CONTAINER && <ContainerLayoutPanel style={element.style} updateStyle={updateStyle} />}
    </div>
  );
}

function StyleTab({
  element,
  updateStyle,
  expandedSections,
  toggleSection,
}: {
  element: PageElement;
  updateStyle: (p: Partial<PageElement["style"]>) => void;
  expandedSections: Record<string, boolean>;
  toggleSection: (key: string) => void;
}) {
  const s = element.style;

  return (
    <div className="space-y-1">
      <CollapsibleSection
        title="Tipografía"
        icon={<Type className="w-3.5 h-3.5" />}
        expanded={!!expandedSections.typography}
        onToggle={() => toggleSection("typography")}
      >
        <FontSelector
          label="Familia"
          value={s.fontFamily || "system-ui, -apple-system, sans-serif"}
          onChange={(v) => updateStyle({ fontFamily: v })}
        />
        <div className="grid grid-cols-2 gap-2 mt-3">
          <SelectControl
            label="Tamaño"
            value={s.fontSize || "16px"}
            onChange={(v) => updateStyle({ fontSize: v })}
            options={FONT_SIZES}
          />
          <SelectControl
            label="Peso"
            value={s.fontWeight || "400"}
            onChange={(v) => updateStyle({ fontWeight: v })}
            options={FONT_WEIGHTS}
          />
        </div>
        <SpacingControl
          label="Altura de línea"
          value={s.lineHeight || "1.5"}
          onChange={(v) => updateStyle({ lineHeight: v })}
          min={0.8}
          max={3}
          step={0.1}
          unit=""
        />
        <AlignmentControl
          label="Alineación"
          value={s.textAlign || "left"}
          onChange={(v) => updateStyle({ textAlign: v as any })}
        />
        <div className="grid grid-cols-2 gap-2 mt-3">
          <SelectControl
            label="Transformación"
            value={s.textTransform || "none"}
            onChange={(v) => updateStyle({ textTransform: v as any })}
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
            onChange={(v) => updateStyle({ textDecoration: v as any })}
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
          onChange={(v) => updateStyle({ backgroundColor: v })}
        />
        <div className="mt-3">
          <ColorPicker
            label="Color de texto"
            value={s.textColor || "#1e293b"}
            onChange={(v) => updateStyle({ textColor: v })}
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
                      updateStyle({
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
                      updateStyle({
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
            onChange={(v) => updateStyle({ borderRadius: v })}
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
            onChange={(v) => updateStyle({ borderWidth: v })}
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
            onChange={(v) => updateStyle({ borderStyle: v as any })}
            options={BORDER_STYLES}
          />
        </div>
        <div className="mt-3">
          <ColorPicker
            label="Color de borde"
            value={s.borderColor || "transparent"}
            onChange={(v) => updateStyle({ borderColor: v })}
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
          onChange={(v) => updateStyle({ opacity: v })}
          min={0}
          max={1}
          step={0.05}
          unit=""
        />
        <div className="mt-3">
          <SelectControl
            label="Sombra"
            value={s.boxShadow || "none"}
            onChange={(v) => updateStyle({ boxShadow: v })}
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
            onChange={(v) => updateStyle({ width: v })}
          />
          <SpacingControl
            label="Alto"
            value={s.height || ""}
            onChange={(v) => updateStyle({ height: v })}
          />
        </div>
        <SpacingControl
          label="Ancho máximo"
          value={s.maxWidth || "100%"}
          onChange={(v) => updateStyle({ maxWidth: v })}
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
          onChange={(v) => updateStyle({ minHeight: v })}
        />
        <SpacingControl
          label="Gap"
          value={s.gap || "24px"}
          onChange={(v) => updateStyle({ gap: v })}
          presets={SPACING_PRESETS}
        />
      </CollapsibleSection>
    </div>
  );
}

function AdvancedTab({
  element,
  updateStyle,
  onUpdateElement,
}: {
  element: PageElement;
  updateStyle: (p: Partial<PageElement["style"]>) => void;
  onUpdateElement: (id: string, updated: Partial<PageElement>) => void;
}) {
  const s = element.style;
  const [dynamicEnabled, setDynamicEnabled] = useState(
    !!element.dynamicBinding?.enabled
  );

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
          Clase CSS personalizada
        </label>
        <input
          type="text"
          value={s.customClass || ""}
          onChange={(e) => updateStyle({ customClass: e.target.value })}
          className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500"
          placeholder="mi-clase-extra"
        />
      </div>

      <div className="space-y-1.5">
        <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
          CSS personalizado
        </label>
        <textarea
          value={s.customCss || ""}
          onChange={(e) => updateStyle({ customCss: e.target.value })}
          rows={5}
          className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-[11px] text-emerald-400 font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500 resize-none"
          placeholder="color: red; font-size: 20px;"
        />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <SelectControl
          label="Posición"
          value={s.position || "static"}
          onChange={(v) => updateStyle({ position: v as any })}
          options={POSITION_OPTIONS}
        />
        <SpacingControl
          label="Z-Index"
          value={s.zIndex || ""}
          onChange={(v) => updateStyle({ zIndex: v })}
          min={-100}
          max={9999}
        />
      </div>

      {/* Motion Effects & Scroll Animations */}
      <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
        <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block flex items-center gap-1">
          <Sparkles className="w-3 h-3 text-indigo-500" />
          Efectos de Movimiento y Animación
        </span>
        <SelectControl
          label="Animación de Entrada"
          value={s.animationType || "none"}
          onChange={(v) => updateStyle({ animationType: v as any })}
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
              <div>
                <label className="text-[9px] text-slate-400 font-bold uppercase tracking-wider block mb-1">
                  Duración (ms)
                </label>
                <input
                  type="number"
                  min={100}
                  max={5000}
                  step={100}
                  value={parseInt(s.animationDuration || "800", 10)}
                  onChange={(e) => updateStyle({ animationDuration: e.target.value + "ms" })}
                  className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1 text-xs font-mono"
                />
              </div>
              <div>
                <label className="text-[9px] text-slate-400 font-bold uppercase tracking-wider block mb-1">
                  Retardo / Delay (ms)
                </label>
                <input
                  type="number"
                  min={0}
                  max={5000}
                  step={100}
                  value={parseInt(s.animationDelay || "0", 10)}
                  onChange={(e) => updateStyle({ animationDelay: e.target.value + "ms" })}
                  className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1 text-xs font-mono"
                />
              </div>
            </div>
            <SelectControl
              label="Activación (Trigger)"
              value={s.animationTrigger || "load"}
              onChange={(v) => updateStyle({ animationTrigger: v as any })}
              options={[
                { label: "Al Cargar la Página", value: "load" },
                { label: "Al Hacer Scroll (Viewport Enter)", value: "viewport" },
              ]}
            />
          </>
        )}
      </div>

      <SelectControl
        label="Overflow"
        value={s.overflow || "visible"}
        onChange={(v) => updateStyle({ overflow: v as any })}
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
}: {
  prompt: string;
  setPrompt: (v: string) => void;
  blockType: string;
  setBlockType: (v: string) => void;
  onGenerate: (prompt: string, type: string) => void;
  isGenerating: boolean;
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
