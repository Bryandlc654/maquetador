import React, { useId } from "react";
import { ArrowDown, ArrowUp, BarChart3, ChevronDown, ChevronRight, Code, Copy, CreditCard, ExternalLink, Hash, Image as ImageIcon, Layers, LayoutGrid, LayoutTemplate, Link2, List, Menu as MenuIcon, Palette, Plus, ShoppingBag, ShoppingCart, SlidersHorizontal, Sparkles, Star, Tag, Trash2, Type, Wand2, Zap } from "lucide-react";
import { ElementType, PageElement } from "../../types";
import { useWpMedia } from "../../hooks/useWpMedia";
import { __ } from "../../i18n";

// Map de strings a componentes para los iconos del registry
export const IconMap: Record<string, React.ElementType> = {
  Plus, Trash2, ArrowUp, ArrowDown, Copy, Layers, Type, Palette, SlidersHorizontal,
  Wand2, ChevronDown, ChevronRight, Sparkles, Zap, ExternalLink, Code, Link2,
  Image: ImageIcon, Hash, BarChart3, List, LayoutGrid, LayoutTemplate,
  ShoppingBag, ShoppingCart, CreditCard, Tag, Star, Menu: MenuIcon
};

export type InspectorTab = "content" | "style" | "advanced" | "interactions";
export type SidebarMode = "widgets" | "inspector" | "ai";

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
export const GENERIC_CONTENT_FIELDS: Partial<Record<string, ContentFieldDef[]>> = {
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

export function MotionNumberField({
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
  const fieldId = useId();
  return (
    <div>
      <label htmlFor={fieldId} className="mb-1 block text-[9px] font-bold uppercase tracking-wider text-slate-600">
        {label}
      </label>
      <div className="flex items-center gap-1">
        <input
          id={fieldId}
          type="number"
          min={min}
          max={max}
          step={step}
          inputMode="decimal"
          value={value ?? ""}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-mono text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
        />
        {suffix && (
          <span aria-hidden="true" className="shrink-0 text-[8px] font-semibold uppercase text-slate-600">
            {suffix}
          </span>
        )}
      </div>
    </div>
  );
}

export function CollapsibleSection({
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
  const panelId = useId();
  return (
    <div className="border border-slate-200 rounded-xl overflow-hidden">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        aria-controls={expanded ? panelId : undefined}
        className="w-full flex items-center justify-between px-3 py-2.5 bg-slate-50 hover:bg-slate-100 transition-colors cursor-pointer"
      >
        <div className="flex items-center space-x-2">
          <span aria-hidden="true" className="text-slate-500">{icon}</span>
          <span className="text-[11px] font-bold text-slate-700">{title}</span>
        </div>
        {expanded ? (
          <ChevronDown aria-hidden="true" className="w-3.5 h-3.5 text-slate-500" />
        ) : (
          <ChevronRight aria-hidden="true" className="w-3.5 h-3.5 text-slate-500" />
        )}
      </button>
      {expanded && (
        <div id={panelId} className="p-3 space-y-3 border-t border-slate-100">
          {children}
        </div>
      )}
    </div>
  );
}

export function ImageUploadSection({ element, updateContent }: any) {
  const openMedia = useWpMedia((url) => updateContent({ url }));
  const imageId = `vb-image-${element.id}-url`;
  const altId = `vb-image-${element.id}-alt`;
  return (
    <>
      <div className="space-y-1.5">
        <label htmlFor={imageId} className="text-[10px] text-slate-600 font-bold uppercase tracking-wider block">{__("Imagen")}</label>
        <div className="flex space-x-1">
          <input id={imageId} type="text" value={element.content.url || ""} onChange={(e) => updateContent({ url: e.target.value })} className="flex-1 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500" placeholder={__("URL o subir archivo...")} />
          <button type="button" onClick={openMedia} className="px-3 bg-indigo-500 text-white text-xs font-medium rounded-lg hover:bg-indigo-600 cursor-pointer whitespace-nowrap">{__("Subir")}</button>
        </div>
        {element.content.url && <div className="mt-2 rounded-lg overflow-hidden border border-slate-200"><img src={element.content.url} alt="" className="w-full h-32 object-cover" /></div>}
      </div>
      <div className="space-y-1.5"><label htmlFor={altId} className="text-[10px] text-slate-600 font-bold uppercase tracking-wider block">{__("Alt")}</label><input id={altId} type="text" value={element.content.alt || ""} onChange={(e) => updateContent({ alt: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500" placeholder={__("Descripcion")} /></div>
    </>
  );
}
