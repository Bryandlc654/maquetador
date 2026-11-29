import React, { useEffect, useRef, useState } from "react";
import { Gauge, LayoutTemplate, ListTree, Undo2, Redo2, Monitor, Tablet, Smartphone, Palette, Boxes, Braces, Layers, FolderOpen, RefreshCw, History, FileJson, Settings, Files, Sparkles, Search, ChevronDown, Globe, MoreHorizontal, ExternalLink, Download, Code2, Package } from "lucide-react";
import { EditorThemeToggle } from "./EditorThemeToggle";
import { __ } from "../i18n";
import type { AutoSaveState } from "../store/uiStore";

interface HeaderProps {
  onSavePage: () => Promise<void>;
  isSaving: boolean;
  isTemplate?: boolean;
  templateType?: string;
  templateLabel?: string;
  onToggleStructure?: () => void;
  showStructure?: boolean;
  canUndo?: boolean;
  canRedo?: boolean;
  onUndo?: () => void;
  onRedo?: () => void;
  device?: "desktop" | "tablet" | "mobile";
  onDeviceChange?: (d: "desktop" | "tablet" | "mobile") => void;
  onToggleDesign?: () => void;
  showDesign?: boolean;
  onToggleClasses?: () => void;
  showClasses?: boolean;
  onToggleVariables?: () => void;
  showVariables?: boolean;
  onToggleComponents?: () => void;
  showComponents?: boolean;
  onToggleSiteSettings?: () => void;
  showSiteSettings?: boolean;
  previewContext?: "post" | "page" | "product" | "archive" | "search" | "404";
  onPreviewContextChange?: (context: "post" | "page" | "product" | "archive" | "search" | "404") => void;
  onToggleTemplates?: () => void;
  showTemplates?: boolean;
  onToggleConditions?: () => void;
  showConditions?: boolean;
  autoSaveState?: AutoSaveState;
  autoSaveAt?: number | null;
  isDirty?: boolean;
  onRegenerateCSS?: () => void;
  onRestore?: () => void;
  onImportJson?: () => void;
  onExportHTML?: () => void;
  onExportJSON?: () => void;
  onTogglePageSettings?: () => void;
  showPageSettings?: boolean;
  onTogglePages?: () => void;
  showPages?: boolean;
  pageTitle?: string;
  pageStatus?: "publish" | "draft" | "private" | "pending";
  previewUrl?: string;
  isNewPage?: boolean;
  isPopupPage?: boolean;
  onConfigurePopup?: () => void;
  onOpenFinder?: () => void;
  onOpenElementManager?: () => void;
  onToggleDesignKit?: () => void;
  showDesignKit?: boolean;
}

const TEMPLATE_COLORS: Record<string, string> = {
  header: "bg-indigo-100 text-indigo-700",
  footer: "bg-indigo-100 text-indigo-700",
  single: "bg-emerald-100 text-emerald-700",
  archive: "bg-amber-100 text-amber-700",
  "404": "bg-red-100 text-red-700",
};

function HeaderMenu({
  label,
  icon: Icon,
  active,
  children,
}: {
  label: string;
  icon: React.ElementType;
  active?: boolean;
  children: (close: () => void) => React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleClick = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className={`flex items-center space-x-1 px-2 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
          active || open
            ? "bg-indigo-100 text-indigo-700"
            : "text-slate-500 hover:text-slate-700 hover:bg-slate-50"
        }`}
      >
        <Icon className="w-3.5 h-3.5" />
        <span>{label}</span>
        <ChevronDown className={`w-3 h-3 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="absolute left-0 top-full z-50 mt-1 w-56 overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5 shadow-2xl">
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

function HeaderMenuItem({
  icon: Icon,
  label,
  description,
  onClick,
  danger,
}: {
  icon: React.ElementType;
  label: string;
  description?: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-start gap-2 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-slate-50 ${
        danger ? "text-amber-700" : "text-slate-700"
      }`}
    >
      <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
      <span className="min-w-0">
        <span className="block text-[11px] font-semibold">{label}</span>
        {description && (
          <span className="mt-0.5 block text-[9px] leading-relaxed text-slate-400">
            {description}
          </span>
        )}
      </span>
    </button>
  );
}

export default function Header({ onSavePage, isSaving, isTemplate, templateType, templateLabel, onToggleStructure, showStructure, canUndo, canRedo, onUndo, onRedo, device, onDeviceChange, onToggleDesign, showDesign, onToggleClasses, showClasses, onToggleVariables, showVariables, onToggleComponents, showComponents, onToggleSiteSettings, showSiteSettings, previewContext, onPreviewContextChange, onToggleTemplates, showTemplates, onToggleConditions, showConditions, autoSaveState, autoSaveAt, isDirty, onRegenerateCSS, onRestore, onImportJson, onExportHTML, onExportJSON, onTogglePageSettings, showPageSettings, onTogglePages, showPages, pageTitle, pageStatus, previewUrl, isNewPage, isPopupPage, onConfigurePopup, onOpenFinder, onOpenElementManager, onToggleDesignKit, showDesignKit }: HeaderProps) {
  const autoSaveLabel = autoSaveState === "saving"
    ? __("Guardando…")
    : autoSaveState === "saved"
      ? __("Guardado")
      : autoSaveState === "error"
        ? __("Error al guardar")
        : "";
  const autoSaveTitle = autoSaveState === "error"
    ? __("No se pudo guardar en el servidor. Los cambios siguen en el editor y en la copia local.")
    : autoSaveState === "saved"
      ? autoSaveAt
        ? `${__("Todos los cambios están guardados.")} ${new Date(autoSaveAt).toLocaleTimeString()}`
        : __("Todos los cambios están guardados.")
      : autoSaveState === "saving"
        ? isDirty
          ? __("Guardando los cambios pendientes…")
          : __("Guardando…")
        : "";
  const autoSaveClass = autoSaveState === "error"
    ? "font-medium text-red-600"
    : autoSaveState === "saved"
      ? "text-green-600"
      : "text-slate-400";
  return (
    <header className="bg-white border-b border-slate-100 h-12 flex items-center justify-between px-3 shrink-0 relative z-10" id="velocita-header">
      <div className="flex items-center space-x-3">
        <div className="bg-slate-900 h-7 w-7 rounded flex items-center justify-center text-white">
          <Gauge className="w-3.5 h-3.5" strokeWidth={2.5} />
        </div>
        <div className="h-3 w-px bg-slate-200"></div>
        <span className="font-bold text-sm text-slate-800">{__("Velocita")}</span>
        {isTemplate && templateType && (
          <>
            <div className="h-3 w-px bg-slate-200"></div>
            <span className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider ${TEMPLATE_COLORS[templateType] || "bg-slate-100 text-slate-600"}`}>
              <LayoutTemplate className="w-3 h-3" />
              <span>{templateLabel || templateType}</span>
            </span>
          </>
        )}
        {onTogglePages && (
          <button
            onClick={onTogglePages}
            className={`flex items-center space-x-1 rounded px-2 py-1 text-xs font-medium transition-colors cursor-pointer ${showPages ? "bg-slate-900 text-white" : "text-slate-500 hover:bg-slate-50 hover:text-slate-700"}`}
            title={__("Gestionar paginas")}
          >
            <Files className="w-3.5 h-3.5" />
            <span>{__("Paginas")}</span>
          </button>
        )}
        {onTogglePageSettings && (
          <>
            <div className="h-3 w-px bg-slate-200"></div>
            <button
              onClick={onTogglePageSettings}
              className={`flex items-center space-x-1.5 px-2 py-1 rounded text-xs font-medium transition-colors cursor-pointer max-w-[220px] ${showPageSettings ? "bg-indigo-100 text-indigo-700" : "text-slate-500 hover:text-slate-700 hover:bg-slate-50"}`}
              title={pageStatus === "draft" ? "Ajustes de pagina — borrador" : "Ajustes de pagina"}
            >
              <Settings className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{pageTitle || "Pagina"}</span>
              {isNewPage && (
                <span className="shrink-0 rounded bg-indigo-100 px-1 py-0.5 text-[8px] font-bold uppercase tracking-wider text-indigo-700">
                  {__("Nueva")}
                </span>
              )}
              {!isNewPage && pageStatus && pageStatus !== "publish" && (
                <span className="shrink-0 rounded bg-amber-100 px-1 py-0.5 text-[8px] font-bold uppercase tracking-wider text-amber-700">
                  {pageStatus === "draft" ? "Borrador" : pageStatus === "private" ? "Privada" : "Pendiente"}
                </span>
              )}
            </button>
          </>
        )}
        {isPopupPage && onConfigurePopup && (
          <>
            <div className="h-3 w-px bg-slate-200"></div>
            <button
              onClick={onConfigurePopup}
              className="flex items-center space-x-1 rounded px-2 py-1 text-xs font-medium text-amber-700 bg-amber-50 hover:bg-amber-100 transition-colors cursor-pointer"
              title={__("Configurar disparadores y targeting del popup")}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{__("Popup")}</span>
            </button>
          </>
        )}
        {onOpenFinder && (
          <button
            type="button"
            onClick={onOpenFinder}
            className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-500 transition-colors hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
            title={__("Buscador global (Ctrl/Cmd + K)")}
          >
            <Search className="w-3.5 h-3.5" />
            <span className="hidden md:inline">{__("Buscar")}</span>
            <kbd className="hidden rounded border border-slate-200 bg-white px-1 text-[9px] text-slate-400 lg:inline">Ctrl K</kbd>
          </button>
        )}
        <div className="flex items-center space-x-1 ml-1">
          <div className="flex items-center border border-slate-200 rounded overflow-hidden">
            {(["desktop", "tablet", "mobile"] as const).map((d) => {
              const Icon = d === "desktop" ? Monitor : d === "tablet" ? Tablet : Smartphone;
              return (
                <button key={d} onClick={() => onDeviceChange?.(d)}
                  className={`p-1.5 transition-colors cursor-pointer ${device === d ? "bg-slate-100 text-slate-800" : "text-slate-400 hover:text-slate-600 hover:bg-slate-50"}`}
                  title={d === "desktop" ? "Escritorio" : d === "tablet" ? "Tablet" : "Movil"}>
                  <Icon className="w-3.5 h-3.5" />
                </button>
              );
            })}
          </div>
        </div>
        {onPreviewContextChange && (
          <select
            value={previewContext || "post"}
            onChange={(event) => onPreviewContextChange(event.target.value as any)}
            className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-1 text-[10px] font-medium text-slate-600 cursor-pointer"
            title={__("Previsualizar plantilla por tipo de contenido")}
          >
            <option value="post">{__("Vista: Entrada")}</option>
            <option value="page">{__("Vista: Página")}</option>
            <option value="product">{__("Vista: Producto")}</option>
            <option value="archive">{__("Vista: Archivo")}</option>
            <option value="search">{__("Vista: Búsqueda")}</option>
            <option value="404">{__("Vista: 404")}</option>
          </select>
        )}
        <div className="flex items-center space-x-1">
          <button onClick={onUndo} disabled={!canUndo} className={`p-1.5 rounded transition-colors cursor-pointer ${canUndo ? "text-slate-500 hover:text-slate-700 hover:bg-slate-50" : "text-slate-200 cursor-not-allowed"}`} title={__("Deshacer (Ctrl+Z)")}><Undo2 className="w-3.5 h-3.5" /></button>
          <button onClick={onRedo} disabled={!canRedo} className={`p-1.5 rounded transition-colors cursor-pointer ${canRedo ? "text-slate-500 hover:text-slate-700 hover:bg-slate-50" : "text-slate-200 cursor-not-allowed"}`} title={__("Rehacer (Ctrl+Y)")}><Redo2 className="w-3.5 h-3.5" /></button>
        </div>
        <div className="h-3 w-px bg-slate-200"></div>
        <button onClick={onToggleStructure} className={`flex items-center space-x-1 px-2 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${showStructure ? "bg-indigo-100 text-indigo-700" : "text-slate-500 hover:text-slate-700 hover:bg-slate-50"}`}>
          <ListTree className="w-3.5 h-3.5" />
          <span>{__("Estructura")}</span>
        </button>

        {(onToggleDesign || onToggleClasses || onToggleVariables || onToggleComponents || onToggleSiteSettings || onToggleTemplates || onToggleConditions || onToggleDesignKit) && (
          <HeaderMenu
            label={__("Global")}
            icon={Globe}
            active={
              !!showDesign ||
              !!showClasses ||
              !!showVariables ||
              !!showComponents ||
              !!showSiteSettings ||
              !!showTemplates ||
              !!showConditions ||
              !!showDesignKit
            }
          >
            {(close) => (
              <>
                {onToggleDesign && (
                  <HeaderMenuItem
                    icon={Palette}
                    label={__("Diseño global")}
                    description={__("Theme Style, tipografía y tokens")}
                    onClick={() => { onToggleDesign(); close(); }}
                  />
                )}
                {onToggleClasses && (
                  <HeaderMenuItem
                    icon={Boxes}
                    label={__("Clases globales")}
                    description={__("Estilos reutilizables entre elementos")}
                    onClick={() => { onToggleClasses(); close(); }}
                  />
                )}
                {onToggleVariables && (
                  <HeaderMenuItem
                    icon={Braces}
                    label={__("Variables globales")}
                    description={__("Tokens CSS --vb-*")}
                    onClick={() => { onToggleVariables(); close(); }}
                  />
                )}
                {onToggleDesignKit && (
                  <HeaderMenuItem
                    icon={Package}
                    label={__("Design kit")}
                    description={__("Exportar o importar tokens, clases y variables")}
                    onClick={() => { onToggleDesignKit(); close(); }}
                  />
                )}
                {onToggleComponents && (
                  <HeaderMenuItem
                    icon={Layers}
                    label={__("Componentes")}
                    description={__("Widgets globales y componentes")}
                    onClick={() => { onToggleComponents(); close(); }}
                  />
                )}
                {(onToggleSiteSettings || onToggleTemplates || onToggleConditions) && (
                  <div className="my-1 h-px bg-slate-100" />
                )}
                {onToggleSiteSettings && (
                  <HeaderMenuItem
                    icon={Settings}
                    label={__("Ajustes del sitio")}
                    description={__("Identidad, código, transiciones y mantenimiento")}
                    onClick={() => { onToggleSiteSettings(); close(); }}
                  />
                )}
                {onToggleTemplates && (
                  <HeaderMenuItem
                    icon={FolderOpen}
                    label={__("Plantillas y kits")}
                    description={__("Biblioteca de plantillas guardadas")}
                    onClick={() => { onToggleTemplates(); close(); }}
                  />
                )}
                {onToggleConditions && (
                  <HeaderMenuItem
                    icon={LayoutTemplate}
                    label={__("Condiciones")}
                    description={__("Dónde se muestra esta plantilla")}
                    onClick={() => { onToggleConditions(); close(); }}
                  />
                )}
              </>
            )}
          </HeaderMenu>
        )}
      </div>

      <div className="flex items-center space-x-2">
        <span
          role="status"
          aria-live="polite"
          aria-atomic="true"
          title={autoSaveTitle || undefined}
          className={autoSaveLabel ? `text-[10px] ${autoSaveClass}` : "sr-only"}
        >
          {autoSaveLabel}
        </span>
        {previewUrl && (
          <a
            href={previewUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 transition-colors hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
            title={__("Ver página publicada")}
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{__("Ver")}</span>
          </a>
        )}

        <HeaderMenu label={__("Más")} icon={MoreHorizontal}>
          {(close) => (
            <>
              {onOpenElementManager && (
                <HeaderMenuItem
                  icon={Boxes}
                  label={__("Gestor de elementos")}
                  description={__("Activar u ocultar widgets por sitio y rol")}
                  onClick={() => { onOpenElementManager(); close(); }}
                />
              )}
              {(onRegenerateCSS || onRestore || onImportJson || onExportHTML || onExportJSON) && (
                <>
                {onRegenerateCSS && (
                  <HeaderMenuItem
                    icon={RefreshCw}
                    label={__("Regenerar CSS")}
                    description={__("Reconstruir el CSS de la página")}
                    onClick={() => { onRegenerateCSS(); close(); }}
                  />
                )}
                {onExportHTML && (
                  <HeaderMenuItem
                    icon={Code2}
                    label={__("Exportar HTML")}
                    description={__("Descargar el HTML generado")}
                    onClick={() => { onExportHTML(); close(); }}
                  />
                )}
                {onExportJSON && (
                  <HeaderMenuItem
                    icon={FileJson}
                    label={__("Exportar JSON")}
                    description={__("Descargar la estructura de la página")}
                    onClick={() => { onExportJSON(); close(); }}
                  />
                )}
                {(onRestore || onImportJson) && <div className="my-1 h-px bg-slate-100" />}
                {onImportJson && (
                  <HeaderMenuItem
                    icon={Download}
                    label={__("Importar JSON / Kit")}
                    description={__("Importar página, plantilla o kit")}
                    onClick={() => { onImportJson(); close(); }}
                  />
                )}
                {onRestore && (
                  <HeaderMenuItem
                    icon={History}
                    label={__("Restaurar backup")}
                    description={__("Volver a una copia o revisión anterior")}
                    danger
                    onClick={() => { onRestore(); close(); }}
                  />
                )}
                </>
              )}
              <div className="my-1 h-px bg-slate-100" />
              <div className="px-2.5 py-2">
                <EditorThemeToggle showLabel />
              </div>
            </>
          )}
        </HeaderMenu>

        <button
          onClick={onSavePage}
          disabled={isSaving}
          className={`font-medium px-3 py-1 rounded text-xs transition-all cursor-pointer ${
            isSaving 
              ? "bg-slate-100 text-slate-400 cursor-not-allowed" 
              : "bg-slate-900 hover:bg-slate-800 text-white"
          }`}
        >
          {isSaving ? "Publicando..." : isNewPage || pageStatus === "draft" ? "Publicar" : "Actualizar"}
        </button>
      </div>
    </header>
  );
}