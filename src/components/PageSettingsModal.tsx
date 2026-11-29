import React, { useEffect, useId, useMemo, useState } from "react";
import {
  X,
  FileText,
  Globe,
  Image as ImageIcon,
  LayoutTemplate,
  Maximize2,
  Monitor,
  Trash2,
  Upload,
  Check,
  Search,
} from "lucide-react";
import type { Page } from "../state/pages";
import type { AbExperiment } from "../types";
import { useWpMedia } from "../hooks/useWpMedia";
import { __ } from "../i18n";
import { useModalA11y } from "./ui/useModalA11y";

interface PageSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  page: Page;
  pageTemplates?: Record<string, string>;
  onChange: (updates: Partial<Page>) => void;
}

const LAYOUTS: Array<{
  id: NonNullable<Page["layout"]>;
  label: string;
  description: string;
  icon: React.ElementType;
}> = [
  {
    id: "default",
    label: "Predeterminada",
    description: "Usa el tema y la plantilla de pagina asignada.",
    icon: LayoutTemplate,
  },
  {
    id: "canvas",
    label: "Canvas",
    description: "Pagina en blanco, sin cabecera ni pie del tema.",
    icon: Maximize2,
  },
  {
    id: "full_width",
    label: "Ancho completo",
    description: "Mantiene cabecera/pie y libera el ancho del contenido.",
    icon: Monitor,
  },
];

export function PageSettingsModal({
  isOpen,
  onClose,
  page,
  pageTemplates = {},
  onChange,
}: PageSettingsModalProps) {
  const [slug, setSlug] = useState(page.slug || "");
  const [title, setTitle] = useState(page.title || "");
  const [abStats, setAbStats] = useState<{
    a: { impressions: number; conversions: number };
    b: { impressions: number; conversions: number };
  } | null>(null);
  const fieldId = useId();
  const { dialogRef } = useModalA11y({ onClose });
  const canEditCode =
    typeof window === "undefined" ||
    (window as any).velocita_wp_config?.pages_can_edit_code !== false;

  useEffect(() => {
    setSlug(page.slug || "");
    setTitle(page.title || "");
  }, [page.id, page.slug, page.title]);

  const abExperiment: AbExperiment = {
    enabled: false,
    variant_id: 0,
    split: 50,
    goal_url: "",
    ...(page.abExperiment || {}),
  };

  const updateAb = (patch: Partial<AbExperiment>) =>
    onChange({ abExperiment: { ...abExperiment, ...patch } });

  const variantOptions = useMemo(() => {
    const config = typeof window !== "undefined" ? (window as any).velocita_wp_config : undefined;
    const saved = Array.isArray(config?.saved_pages) ? config.saved_pages : [];
    return saved
      .filter(
        (item: any) =>
          String(item?.id) !== String(page.id) &&
          (item?.type || "page") === "page" &&
          item?.status === "publish" &&
          /^\d+$/.test(String(item?.id))
      )
      .map((item: any) => ({
        id: String(item.id),
        title: String(item.title || `#${item.id}`),
      }));
  }, [page.id]);

  useEffect(() => {
    if (!isOpen) return;
    setAbStats(null);

    if (page.type && page.type !== "page") return;

    const config = typeof window !== "undefined" ? (window as any).velocita_wp_config : undefined;
    if (!config?.ajax_url || !config?.nonce || !/^\d+$/.test(String(page.id))) {
      return;
    }

    let cancelled = false;
    const body = new FormData();
    body.append("action", "velocita_ab_stats");
    body.append("nonce", config.nonce);
    body.append("post_id", String(page.id));

    fetch(config.ajax_url, { method: "POST", body })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (!cancelled && data?.success) {
          setAbStats(data.data?.stats || null);
        }
      })
      .catch(() => {
        if (!cancelled) setAbStats(null);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, page.id, page.type]);

  const hasAbStats = !!abStats && (
    abStats.a.impressions > 0 ||
    abStats.a.conversions > 0 ||
    abStats.b.impressions > 0 ||
    abStats.b.conversions > 0
  );

  const openMedia = useWpMedia((url, _alt, id) => {
    onChange({ featuredImageUrl: url, featuredImageId: id || 0 });
  });

  const openSeoMedia = useWpMedia((url) => {
    onChange({ seoImageUrl: url });
  });

  const templateEntries = useMemo(() => {
    const entries = Object.entries(pageTemplates);
    const hasDefault = entries.some(([value]) => value === "default");
    const list = hasDefault ? [...entries] : [["default", "Predeterminada del tema"], ...entries];
    if (page.pageTemplate && !list.some(([value]) => value === page.pageTemplate)) {
      list.push([page.pageTemplate, page.pageTemplate]);
    }
    return list;
  }, [pageTemplates, page.pageTemplate]);

  const selectedLayout = page.layout || "default";

  const siteTitle = typeof window !== "undefined"
    ? (window as any).velocita_wp_config?.site_title || ""
    : "";
  const seoTitleValue = page.seoTitle || "";
  const seoDescriptionValue = page.seoDescription || "";
  const seoImageValue = page.seoImageUrl || "";
  const previewTitle = seoTitleValue || page.title || __("Titulo de la pagina");
  const previewDescription = seoDescriptionValue || __("Anade una descripcion para los resultados de busqueda.");
  const previewUrl = page.seoCanonical || page.permalink || (page.slug ? `/${page.slug}` : "");
  const displayUrl = previewUrl.replace(/^https?:\/\//, "");
  const titleCount = seoTitleValue.length;
  const descriptionCount = seoDescriptionValue.length;

  if (!isOpen) return null;

  const commitTitle = (value: string) => {
    setTitle(value);
    onChange({ title: value });
  };

  const commitSlug = (value: string) => {
    const normalized = value
      .toLowerCase()
      .replace(/[^a-z0-9\-_/]+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "");
    setSlug(normalized);
    onChange({ slug: normalized });
  };

  return (
    <div
      className="vbe-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="vbe-page-settings-title"
        tabIndex={-1}
        className="vbe-modal max-w-2xl outline-none"
      >
        <div className="vbe-modal-header">
          <div className="flex items-center gap-2.5">
            <div className="vbe-modal-icon">
              <FileText aria-hidden="true" className="h-4 w-4" />
            </div>
            <div>
              <h2 id="vbe-page-settings-title" className="vbe-modal-title">{__("Ajustes de pagina")}</h2>
              <p className="vbe-modal-sub">{__("Titulo, URL, estado y presentacion")}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="vbe-iconbtn ms-auto"
            title={__("Cerrar")}
            aria-label={__("Cerrar")}
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>

        <div className="vbe-modal-body space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor={`${fieldId}-title`} className="vbe-label">
                {__("Titulo")}
              </label>
              <input
                id={`${fieldId}-title`}
                value={title}
                onChange={(e) => commitTitle(e.target.value)}
                placeholder={__("Titulo de la pagina")}
                className="vbe-field"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor={`${fieldId}-status`} className="vbe-label">
                {__("Estado")}
              </label>
              <select
                id={`${fieldId}-status`}
                value={page.status || "draft"}
                onChange={(e) => onChange({ status: e.target.value as Page["status"] })}
                className="vbe-field"
              >
                <option value="draft">{__("Borrador")}</option>
                <option value="publish">{__("Publicada")}</option>
                <option value="private">{__("Privada")}</option>
                <option value="pending">{__("Pendiente")}</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor={`${fieldId}-slug`} className="vbe-label">
              {__("Slug / URL")}
            </label>
            <div className="vbe-border-field flex items-center overflow-hidden rounded-lg border border-slate-200 bg-slate-50 focus-within:ring-1 focus-within:ring-indigo-500">
              <span aria-hidden="true" className="flex items-center border-e border-slate-200 px-3 py-2 text-[11px] vbe-text-muted">
                <Globe className="me-1 h-3 w-3" />
                /
              </span>
              <input
                id={`${fieldId}-slug`}
                value={slug}
                onChange={(e) => commitSlug(e.target.value)}
                placeholder="mi-pagina"
                aria-describedby={`${fieldId}-slug-help`}
                className="w-full bg-transparent px-3 py-2 font-mono text-xs text-slate-700 focus:outline-none"
              />
            </div>
            <p id={`${fieldId}-slug-help`} className="vbe-help">
              {__("Se guarda al publicar. Si cambias el slug de una pagina publicada, su URL cambia.")}
            </p>
          </div>

          <div className="space-y-2" role="group" aria-labelledby={`${fieldId}-layout`}>
            <span id={`${fieldId}-layout`} className="vbe-label">
              {__("Layout")}
            </span>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {LAYOUTS.map((layout) => {
                const Icon = layout.icon;
                const active = selectedLayout === layout.id;
                return (
                  <button
                    key={layout.id}
                    type="button"
                    onClick={() => onChange({ layout: layout.id })}
                    className={`rounded-xl border p-3 text-start transition-colors ${
                      active
                        ? "border-indigo-400 bg-indigo-50 text-indigo-700"
                        : "border-slate-200 bg-white text-slate-600 hover:border-indigo-200 hover:bg-slate-50"
                    }`}
                  >
                    <Icon className="mb-2 h-4 w-4" />
                    <div className="text-[11px] font-bold">{layout.label}</div>
                    <div className="mt-1 text-[10px] leading-relaxed vbe-text-muted">{layout.description}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <label className="flex cursor-pointer items-start space-x-2">
              <input
                type="checkbox"
                checked={!!page.hideTitle}
                onChange={(e) => onChange({ hideTitle: e.target.checked })}
                aria-describedby={`${fieldId}-hide-title-help`}
                className="mt-0.5 rounded accent-indigo-600"
              />
              <span>
                <span className="block text-xs font-semibold text-slate-700">{__("Ocultar titulo del tema")}</span>
                <span id={`${fieldId}-hide-title-help`} className="vbe-help block">
                  {__("No afecta a los encabezados que anadas dentro del builder.")}
                </span>
              </span>
            </label>
          </div>

          <div className="space-y-3 rounded-xl border border-slate-200 p-3">
            <div>
              <h3 className="text-[11px] font-bold text-slate-800">{__("Código de esta página")}</h3>
              <p id={`${fieldId}-code-help`} className="vbe-help mt-1">
                Se aplica solo a esta página en el frontend. Solo los usuarios con permiso
                para editar esta página pueden guardarlo. No incluyas las etiquetas
                &lt;style&gt; ni &lt;script&gt;.
                {!canEditCode && " No tienes permiso para editar este código."}
              </p>
            </div>

            <div className="space-y-1.5">
              <label htmlFor={`${fieldId}-css`} className="vbe-label">
                {__("CSS de la página")}
              </label>
              <textarea
                id={`${fieldId}-css`}
                value={page.customCss || ""}
                onChange={(e) => onChange({ customCss: e.target.value })}
                disabled={!canEditCode}
                aria-describedby={`${fieldId}-code-help`}
                rows={5}
                spellCheck={false}
                placeholder={".mi-seccion { background: #0f172a; }"}
                className="w-full resize-y rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-[11px] font-mono text-emerald-300 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor={`${fieldId}-js-head`} className="vbe-label">
                  JavaScript en &lt;head&gt;
                </label>
                <textarea
                  id={`${fieldId}-js-head`}
                  value={page.customJsHead || ""}
                  onChange={(e) => onChange({ customJsHead: e.target.value })}
                  disabled={!canEditCode}
                  aria-describedby={`${fieldId}-code-help`}
                  rows={5}
                  spellCheck={false}
                  placeholder={"window.miPagina = true;"}
                  className="w-full resize-y rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-[11px] font-mono text-amber-200 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor={`${fieldId}-js-body`} className="vbe-label">
                  JavaScript antes de &lt;/body&gt;
                </label>
                <textarea
                  id={`${fieldId}-js-body`}
                  value={page.customJsBody || ""}
                  onChange={(e) => onChange({ customJsBody: e.target.value })}
                  disabled={!canEditCode}
                  aria-describedby={`${fieldId}-code-help`}
                  rows={5}
                  spellCheck={false}
                  placeholder={"document.querySelector('.mi-seccion');"}
                  className="w-full resize-y rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-[11px] font-mono text-amber-200 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor={`${fieldId}-template`} className="vbe-label">
              {__("Plantilla de pagina")}
            </label>
            <select
              id={`${fieldId}-template`}
              value={page.pageTemplate || "default"}
              onChange={(e) => onChange({ pageTemplate: e.target.value })}
              disabled={selectedLayout !== "default"}
              aria-describedby={`${fieldId}-template-help`}
              className="vbe-field"
            >
              {templateEntries.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            <p id={`${fieldId}-template-help`} className="vbe-help">
              {selectedLayout === "default"
                ? "Se aplica la plantilla del tema al publicar."
                : "El layout Canvas o Ancho completo tiene prioridad sobre la plantilla del tema."}
            </p>
          </div>

          <div className="space-y-2" role="group" aria-labelledby={`${fieldId}-featured`}>
            <span id={`${fieldId}-featured`} className="vbe-label">
              {__("Imagen destacada")}
            </span>
            {page.featuredImageUrl ? (
              <div className="flex items-center space-x-3 rounded-xl border border-slate-200 bg-slate-50 p-2">
                <img
                  src={page.featuredImageUrl}
                  alt=""
                  className="h-16 w-24 rounded-lg border border-slate-200 object-cover"
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[10px] vbe-text-muted">{page.featuredImageUrl}</div>
                  <div className="mt-1 flex items-center space-x-1 text-[10px] text-emerald-600">
                    <Check className="h-3 w-3" />
                    <span>{__("Imagen asignada")}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onChange({ featuredImageId: 0, featuredImageUrl: "" })}
                  className="vbe-iconbtn vbe-iconbtn-sm is-danger"
                  title={__("Quitar imagen")}
                  aria-label={__("Quitar imagen")}
                >
                  <Trash2 aria-hidden="true" className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={openMedia}
                className="flex w-full items-center justify-center space-x-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-4 text-xs font-medium vbe-text-muted hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-600"
              >
                <ImageIcon className="h-4 w-4" />
                <Upload className="h-3.5 w-3.5" />
                <span>{__("Seleccionar imagen destacada")}</span>
              </button>
            )}
            {page.featuredImageUrl && (
              <button
                type="button"
                onClick={openMedia}
                className="text-[10px] font-semibold text-indigo-600 hover:text-indigo-700"
              >
                {__("Cambiar imagen")}
              </button>
            )}
          </div>

          <div className="space-y-4 rounded-xl border border-slate-200 p-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-[11px] font-bold text-slate-800">{__("SEO de la pagina")}</h3>
                <p className="mt-1 text-[10px] leading-relaxed vbe-text-muted">
                  {__("Controla como aparece esta pagina en buscadores y al compartirla. Se guarda con la pagina; necesitas permiso para editarla.")}
                </p>
              </div>
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                <Search className="h-4 w-4" />
              </span>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-3" role="group" aria-label={__("Vista previa en buscador")}>
              <div className="flex items-center gap-1 text-[10px] vbe-text-muted">
                <Search className="h-3 w-3 shrink-0" />
                <span className="truncate">{siteTitle || __("Vista previa en buscador")}</span>
              </div>
              <div className="mt-1 truncate font-mono text-[10px] text-emerald-700">
                {displayUrl || __("URL de la pagina")}
              </div>
              <div className="mt-1 truncate text-sm font-medium text-[#1a0dab]">{previewTitle}</div>
              <p className="mt-1 line-clamp-2 text-[10px] leading-relaxed vbe-text-muted">{previewDescription}</p>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="vb-seo-title"
                  className="vbe-label"
                >
                  {__("Titulo SEO")}
                </label>
                <span
                  id="vb-seo-title-count"
                  aria-live="polite"
                  className={`text-[10px] ${titleCount > 60 ? "font-semibold text-amber-600" : "vbe-text-muted"}`}
                >
                  {titleCount}/60
                </span>
              </div>
              <input
                id="vb-seo-title"
                value={seoTitleValue}
                onChange={(e) => onChange({ seoTitle: e.target.value })}
                maxLength={200}
                placeholder={page.title || __("Titulo para buscadores")}
                aria-describedby="vb-seo-title-help vb-seo-title-count"
                className="vbe-field"
              />
              <p id="vb-seo-title-help" className="vbe-help">
                {__("Recomendado hasta 60 caracteres. Si lo dejas vacio se usa el titulo de la pagina.")}
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="vb-seo-description"
                  className="vbe-label"
                >
                  {__("Meta descripcion")}
                </label>
                <span
                  id="vb-seo-description-count"
                  aria-live="polite"
                  className={`text-[10px] ${descriptionCount > 160 ? "font-semibold text-amber-600" : "vbe-text-muted"}`}
                >
                  {descriptionCount}/160
                </span>
              </div>
              <textarea
                id="vb-seo-description"
                value={seoDescriptionValue}
                onChange={(e) => onChange({ seoDescription: e.target.value })}
                rows={3}
                maxLength={500}
                placeholder={__("Resumen que se mostrara en Google y redes sociales.")}
                aria-describedby="vb-seo-description-help vb-seo-description-count"
                className="vbe-field"
              />
              <p id="vb-seo-description-help" className="vbe-help">
                {__("Recomendado hasta 160 caracteres. No incluyas HTML; el servidor lo elimina.")}
              </p>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="vb-seo-canonical"
                className="vbe-label"
              >
                {__("URL canonica")}
              </label>
              <input
                id="vb-seo-canonical"
                value={page.seoCanonical || ""}
                onChange={(e) => onChange({ seoCanonical: e.target.value })}
                maxLength={2048}
                spellCheck={false}
                placeholder={page.permalink || "https://ejemplo.com/pagina"}
                aria-describedby="vb-seo-canonical-help"
                className="vbe-field font-mono"
              />
              <p id="vb-seo-canonical-help" className="vbe-help">
                {__("Debe ser del dominio de este sitio o una ruta como /precios. Si lo dejas vacio se usa la URL de la pagina.")}
              </p>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="vbe-label">
                  {__("Imagen para compartir (Open Graph)")}
                </span>
                {seoImageValue && (
                  <button
                    type="button"
                    onClick={openSeoMedia}
                    className="text-[10px] font-semibold text-indigo-600 hover:text-indigo-700"
                  >
                    {__("Cambiar imagen")}
                  </button>
                )}
              </div>
              {seoImageValue ? (
                <div className="flex items-center space-x-3 rounded-xl border border-slate-200 bg-slate-50 p-2">
                  <img
                    src={seoImageValue}
                    alt={__("Vista previa de la imagen para compartir")}
                    className="h-16 w-24 rounded-lg border border-slate-200 object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[10px] vbe-text-muted">{seoImageValue}</div>
                    <div className="mt-1 flex items-center space-x-1 text-[10px] text-emerald-600">
                      <Check className="h-3 w-3" />
                      <span>{__("Imagen asignada")}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onChange({ seoImageUrl: "" })}
                    className="vbe-iconbtn vbe-iconbtn-sm is-danger"
                    title={__("Quitar imagen para compartir")}
                    aria-label={__("Quitar imagen para compartir")}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={openSeoMedia}
                  className="vbe-dropzone"
                >
                  <ImageIcon className="h-4 w-4" />
                  <Upload className="h-3.5 w-3.5" />
                  <span>{__("Seleccionar imagen para compartir")}</span>
                </button>
              )}
              <p className="vbe-help">
                {__("Recomendado 1200 x 630 px. Se usa en Open Graph y Twitter cuando no hay un plugin SEO que lo gestione.")}
              </p>
            </div>

            <div className="vbe-card p-3">
              <label htmlFor="vb-seo-noindex" className="flex cursor-pointer items-start space-x-2">
                <input
                  id="vb-seo-noindex"
                  type="checkbox"
                  checked={!!page.seoNoindex}
                  onChange={(e) => onChange({ seoNoindex: e.target.checked })}
                  aria-describedby="vb-seo-noindex-help"
                  className="mt-0.5 rounded accent-indigo-600"
                />
                <span>
                  <span className="block text-xs font-semibold text-slate-700">
                    {__("No indexar esta pagina")}
                  </span>
                  <span id="vb-seo-noindex-help" className="block text-[10px] vbe-text-muted">
                    {__("Los buscadores no la mostraran en resultados. La pagina sigue accesible por su URL.")}
                  </span>
                </span>
              </label>
            </div>
          </div>

          {(!page.type || page.type === "page") && (
          <div className="space-y-3 rounded-xl border border-slate-200 p-3">
            <div>
              <h3 className="text-[11px] font-bold text-slate-800">{__("Experimento A/B")}</h3>
              <p className="mt-1 text-[10px] leading-relaxed vbe-text-muted">
                {__("Opt-in por pagina. La pagina actual es el control A; la variante B debe ser otra pagina publicada. Los editores ven siempre A.")}
              </p>
            </div>

            <label htmlFor={`${fieldId}-ab-enabled`} className="flex cursor-pointer items-start space-x-2">
              <input
                id={`${fieldId}-ab-enabled`}
                type="checkbox"
                checked={abExperiment.enabled}
                onChange={(e) => updateAb({ enabled: e.target.checked })}
                aria-describedby={`${fieldId}-ab-help`}
                className="mt-0.5 rounded accent-indigo-600"
              />
              <span>
                <span className="block text-xs font-semibold text-slate-700">{__("Activar experimento A/B")}</span>
                <span id={`${fieldId}-ab-help`} className="block text-[10px] vbe-text-muted">
                  {__("Si lo desactivas no se asignan cookies ni se redirige. Sin experimento la pagina no cambia.")}
                </span>
              </span>
            </label>

            <div className="space-y-1.5">
              <label htmlFor={`${fieldId}-ab-variant`} className="vbe-label">
                {__("Pagina variante (B)")}
              </label>
              <select
                id={`${fieldId}-ab-variant`}
                value={String(abExperiment.variant_id || "")}
                onChange={(e) => updateAb({ variant_id: parseInt(e.target.value, 10) || 0 })}
                disabled={!abExperiment.enabled}
                aria-describedby={`${fieldId}-ab-variant-help`}
                className="vbe-field"
              >
                <option value="">{__("Selecciona una pagina publicada")}</option>
                {variantOptions.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.title}
                  </option>
                ))}
              </select>
              <p id={`${fieldId}-ab-variant-help`} className="vbe-help">
                {__("Solo aparecen paginas publicadas que puedes editar. El servidor rechaza cualquier otra.")}
              </p>
              {abExperiment.enabled && !abExperiment.variant_id && (
                <p className="text-[10px] font-semibold text-amber-600">
                  {__("Selecciona una variante publicada para activar el reparto.")}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor={`${fieldId}-ab-split`} className="vbe-label">
                  {__("Trafico a B (%)")}
                </label>
                <input
                  id={`${fieldId}-ab-split`}
                  type="number"
                  min={1}
                  max={99}
                  value={abExperiment.split}
                  onChange={(e) => {
                    const next = parseInt(e.target.value, 10);
                    updateAb({ split: Number.isFinite(next) ? Math.min(99, Math.max(1, next)) : 50 });
                  }}
                  disabled={!abExperiment.enabled}
                  aria-describedby={`${fieldId}-ab-split-help`}
                  className="vbe-field"
                />
                <p id={`${fieldId}-ab-split-help`} className="vbe-help">
                  {__("Porcentaje de visitas nuevas que ven B. El resto ve A.")}
                </p>
              </div>

              <div className="space-y-1.5">
                <label htmlFor={`${fieldId}-ab-goal`} className="vbe-label">
                  {__("URL objetivo")}
                </label>
                <input
                  id={`${fieldId}-ab-goal`}
                  type="url"
                  value={abExperiment.goal_url}
                  onChange={(e) => updateAb({ goal_url: e.target.value })}
                  disabled={!abExperiment.enabled}
                  maxLength={2048}
                  spellCheck={false}
                  placeholder={page.permalink || "https://ejemplo.com/gracias"}
                  aria-describedby={`${fieldId}-ab-goal-help`}
                  className="vbe-field font-mono"
                />
                <p id={`${fieldId}-ab-goal-help`} className="vbe-help">
                  {__("Ruta como /gracias o URL del mismo dominio. Al visitarla se cuenta una conversion por cookie.")}
                </p>
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-2" role="group" aria-label={__("Metricas del experimento")}>
              <table className="w-full text-[11px]">
                <caption className="pb-1 text-start text-[10px] font-bold uppercase tracking-wider vbe-text-muted">
                  {__("Metricas")}
                </caption>
                <thead>
                  <tr className="text-[10px] uppercase tracking-wider vbe-text-muted">
                    <th scope="col" className="py-1 text-start font-semibold">{__("Version")}</th>
                    <th scope="col" className="py-1 text-end font-semibold">{__("Impresiones")}</th>
                    <th scope="col" className="py-1 text-end font-semibold">{__("Conversiones")}</th>
                  </tr>
                </thead>
                <tbody className="text-slate-700">
                  <tr>
                    <th scope="row" className="py-1 text-start font-semibold">{__("A (control)")}</th>
                    <td className="py-1 text-end tabular-nums">{abStats ? abStats.a.impressions : "—"}</td>
                    <td className="py-1 text-end tabular-nums">{abStats ? abStats.a.conversions : "—"}</td>
                  </tr>
                  <tr>
                    <th scope="row" className="py-1 text-start font-semibold">{__("B (variante)")}</th>
                    <td className="py-1 text-end tabular-nums">{abStats ? abStats.b.impressions : "—"}</td>
                    <td className="py-1 text-end tabular-nums">{abStats ? abStats.b.conversions : "—"}</td>
                  </tr>
                </tbody>
              </table>
              {!hasAbStats && (
                <p className="mt-2 text-[10px] vbe-text-muted">
                  {__("Sin datos todavía. Las metricas aparecen con las primeras visitas.")}
                </p>
              )}
            </div>

            <p className="vbe-help">
              {__("Usa cookies vb_ab_* de 30 dias (SameSite=Lax). Si el consentimiento de cookies esta activo y no se acepto analitica, se sirve A sin asignar cookie.")}
            </p>
          </div>
          )}
        </div>

        <div className="vbe-modal-footer">
          <span className="vbe-help">
            {__("Los cambios se persisten al pulsar Publicar / Actualizar.")}
          </span>
          <button
            onClick={onClose}
            className="vbe-btn vbe-btn-primary"
          >
            {__("Aplicar")}
          </button>
        </div>
      </div>
    </div>
  );
}
