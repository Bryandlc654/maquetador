import React, { useEffect, useRef, useState } from "react";
import { Gauge, LayoutTemplate, ListTree, Undo2, Redo2, Monitor, Tablet, Smartphone, Palette, Boxes, Braces, Layers, FolderOpen, RefreshCw, History, FileJson, Settings, Files, Sparkles, Search, ChevronDown, Globe, MoreHorizontal, ExternalLink, Download, Code2, Package, BookOpen } from "lucide-react";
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
  onOpenMarketplace?: () => void;
}

const TEMPLATE_COLORS: Record<string, string> = {
  header: "vbe-badge-accent",
  footer: "vbe-badge-accent",
  single: "vbe-badge-success",
  archive: "vbe-badge-warning",
  "404": "vbe-badge-danger",
};

function HeaderMenu({
  label,
  icon: Icon,
  active,
  align = "left",
  children,
}: {
  label: string;
  icon: React.ElementType;
  active?: boolean;
  align?: "left" | "right";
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
        aria-expanded={open}
        aria-haspopup="true"
        className={`vbe-btn vbe-btn-sm vbe-btn-ghost ${active || open ? "is-active" : ""}`}
      >
        <Icon className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{label}</span>
        <ChevronDown aria-hidden="true" className={`w-3 h-3 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className={`vbe-menu ${align === "right" ? "vbe-menu-right" : ""}`}>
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
      className={`vbe-menu-item ${danger ? "is-danger" : ""}`}
    >
      <Icon aria-hidden="true" />
      <span className="min-w-0">
        <span className="vbe-menu-item-label">{label}</span>
        {description && (
          <span className="vbe-menu-item-desc">
            {description}
          </span>
        )}
      </span>
    </button>
  );
}

export default function Header({ onSavePage, isSaving, isTemplate, templateType, templateLabel, onToggleStructure, showStructure, canUndo, canRedo, onUndo, onRedo, device, onDeviceChange, onToggleDesign, showDesign, onToggleClasses, showClasses, onToggleVariables, showVariables, onToggleComponents, showComponents, onToggleSiteSettings, showSiteSettings, previewContext, onPreviewContextChange, onToggleTemplates, showTemplates, onToggleConditions, showConditions, autoSaveState, autoSaveAt, isDirty, onRegenerateCSS, onRestore, onImportJson, onExportHTML, onExportJSON, onTogglePageSettings, showPageSettings, onTogglePages, showPages, pageTitle, pageStatus, previewUrl, isNewPage, isPopupPage, onConfigurePopup, onOpenFinder, onOpenElementManager, onToggleDesignKit, showDesignKit, onOpenMarketplace }: HeaderProps) {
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
  const autoSaveTone = autoSaveState === "error"
    ? "is-error"
    : autoSaveState === "saved"
      ? "is-saved"
      : autoSaveState === "saving"
        ? "is-saving"
        : "";
  return (
    <header className="vbe-header" id="velocita-header">
      <div className="vbe-header-group">
        <div className="vbe-logo">
          <Gauge className="w-4 h-4" strokeWidth={2.5} aria-hidden="true" />
        </div>
        <div className="vbe-divider-v" aria-hidden="true"></div>
        <h1 className="vbe-brand">{__("Velocity")}</h1>
        {isTemplate && templateType && (
          <>
            <div className="vbe-divider-v" aria-hidden="true"></div>
            <span className={`vbe-badge ${TEMPLATE_COLORS[templateType] || ""}`}>
              <LayoutTemplate aria-hidden="true" className="w-3 h-3" />
              <span>{templateLabel || templateType}</span>
            </span>
          </>
        )}
        {onTogglePages && (
          <button
            onClick={onTogglePages}
            className={`vbe-btn vbe-btn-sm vbe-btn-ghost ${showPages ? "is-active" : ""}`}
            title={__("Gestionar paginas")}
            aria-label={__("Gestionar paginas")}
          >
            <Files aria-hidden="true" className="w-3.5 h-3.5" />
            <span className="vbe-label-secondary">{__("Paginas")}</span>
          </button>
        )}
        {onTogglePageSettings && (
          <>
            <div className="vbe-divider-v" aria-hidden="true"></div>
            <button
              onClick={onTogglePageSettings}
              className={`vbe-btn vbe-btn-sm vbe-btn-ghost max-w-[220px] vbe-page-settings-btn ${showPageSettings ? "is-active" : ""}`}
              title={pageStatus === "draft" ? "Ajustes de pagina — borrador" : "Ajustes de pagina"}
            >
              <Settings aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{pageTitle || "Pagina"}</span>
              {isNewPage && (
                <span className="vbe-badge vbe-badge-accent">
                  {__("Nueva")}
                </span>
              )}
              {!isNewPage && pageStatus && pageStatus !== "publish" && (
                <span className="vbe-badge vbe-badge-warning">
                  {pageStatus === "draft" ? "Borrador" : pageStatus === "private" ? "Privada" : "Pendiente"}
                </span>
              )}
            </button>
          </>
        )}
        {isPopupPage && onConfigurePopup && (
          <>
            <div className="vbe-divider-v" aria-hidden="true"></div>
            <button
              onClick={onConfigurePopup}
              className="vbe-btn vbe-btn-sm vbe-btn-warning"
              title={__("Configurar disparadores y targeting del popup")}
            >
              <Sparkles aria-hidden="true" className="w-3.5 h-3.5" />
              <span>{__("Popup")}</span>
            </button>
          </>
        )}
        {onOpenFinder && (
          <button
            type="button"
            onClick={onOpenFinder}
            className="vbe-btn vbe-btn-sm vbe-btn-secondary"
            title={__("Buscador global (Ctrl/Cmd + K)")}
          >
            <Search aria-hidden="true" className="w-3.5 h-3.5" />
            <span className="hidden md:inline">{__("Buscar")}</span>
            <kbd className="vbe-kbd hidden lg:inline">Ctrl K</kbd>
          </button>
        )}
        <div className="vbe-segment">
          {(["desktop", "tablet", "mobile"] as const).map((d) => {
            const Icon = d === "desktop" ? Monitor : d === "tablet" ? Tablet : Smartphone;
            const label = d === "desktop" ? "Escritorio" : d === "tablet" ? "Tablet" : "Movil";
            return (
              <button key={d} onClick={() => onDeviceChange?.(d)}
                aria-pressed={device === d}
                aria-label={__(label)}
                className={`vbe-segment-btn ${device === d ? "is-active" : ""}`}
                title={__(label)}>
                <Icon aria-hidden="true" className="w-3.5 h-3.5" />
              </button>
            );
          })}
        </div>
        {onPreviewContextChange && (
          <select
            value={previewContext || "post"}
            onChange={(event) => onPreviewContextChange(event.target.value as any)}
            className="vbe-field vbe-field-compact vbe-preview-context"
            title={__("Previsualizar plantilla por tipo de contenido")}
            aria-label={__("Previsualizar plantilla por tipo de contenido")}
          >
            <option value="post">{__("Vista: Entrada")}</option>
            <option value="page">{__("Vista: Página")}</option>
            <option value="product">{__("Vista: Producto")}</option>
            <option value="archive">{__("Vista: Archivo")}</option>
            <option value="search">{__("Vista: Búsqueda")}</option>
            <option value="404">{__("Vista: 404")}</option>
          </select>
        )}
        <div className="flex items-center gap-0.5">
          <button onClick={onUndo} disabled={!canUndo} className="vbe-iconbtn" aria-label={__("Deshacer")} title={__("Deshacer (Ctrl+Z)")}><Undo2 aria-hidden="true" className="w-3.5 h-3.5" /></button>
          <button onClick={onRedo} disabled={!canRedo} className="vbe-iconbtn" aria-label={__("Rehacer")} title={__("Rehacer (Ctrl+Y)")}><Redo2 aria-hidden="true" className="w-3.5 h-3.5" /></button>
        </div>
        <div className="vbe-divider-v" aria-hidden="true"></div>
        <button onClick={onToggleStructure} className={`vbe-btn vbe-btn-sm vbe-btn-ghost ${showStructure ? "is-active" : ""}`} aria-label={__("Estructura")} title={__("Estructura")}>
          <ListTree aria-hidden="true" className="w-3.5 h-3.5" />
          <span className="vbe-label-secondary">{__("Estructura")}</span>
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
                  <div className="vbe-menu-sep" />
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
                {onOpenMarketplace && (
                  <HeaderMenuItem
                    icon={BookOpen}
                    label={__("Biblioteca de secciones")}
                    description={__("Secciones listas para insertar en esta pagina")}
                    onClick={() => { onOpenMarketplace(); close(); }}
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

      <div className="vbe-header-group vbe-header-group--end">
        <span
          role="status"
          aria-live="polite"
          aria-atomic="true"
          title={autoSaveTitle || undefined}
          className={autoSaveLabel ? `vbe-status ${autoSaveTone}` : "sr-only"}
        >
          {autoSaveLabel && <span className="vbe-status-dot" aria-hidden="true" />}
          {autoSaveLabel}
        </span>
        {previewUrl && (
          <a
            href={previewUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="vbe-btn vbe-btn-sm vbe-btn-secondary"
            title={__("Ver página publicada")}
          >
            <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{__("Ver")}</span>
          </a>
        )}

        <HeaderMenu label={__("Más")} icon={MoreHorizontal} align="right">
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
                {(onRestore || onImportJson) && <div className="vbe-menu-sep" />}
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
              <div className="vbe-menu-sep" />
              <div className="vbe-menu-row">
                <EditorThemeToggle showLabel />
              </div>
            </>
          )}
        </HeaderMenu>

        <button
          onClick={onSavePage}
          disabled={isSaving}
          className="vbe-btn vbe-btn-primary"
        >
          {isSaving ? "Publicando..." : isNewPage || pageStatus === "draft" ? "Publicar" : "Actualizar"}
        </button>
      </div>
    </header>
  );
}