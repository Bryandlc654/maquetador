import React, { useEffect, useMemo, useState } from "react";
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
} from "lucide-react";
import { Page } from "../types";
import { useWpMedia } from "../hooks/useWpMedia";
import { __ } from "../i18n";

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
  const canEditCode =
    typeof window === "undefined" ||
    (window as any).velocita_wp_config?.pages_can_edit_code !== false;

  useEffect(() => {
    setSlug(page.slug || "");
    setTitle(page.title || "");
  }, [page.id, page.slug, page.title]);

  const openMedia = useWpMedia((url, _alt, id) => {
    onChange({ featuredImageUrl: url, featuredImageId: id || 0 });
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
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/50 p-4 pt-16"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-5 py-3">
          <div className="flex items-center space-x-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-100 text-indigo-600">
              <FileText className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-800">{__("Ajustes de pagina")}</h2>
              <p className="text-[10px] text-slate-500">{__("Titulo, URL, estado y presentacion")}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-600"
            title={__("Cerrar")}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[70vh] space-y-5 overflow-y-auto p-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                {__("Titulo")}
              </label>
              <input
                value={title}
                onChange={(e) => commitTitle(e.target.value)}
                placeholder={__("Titulo de la pagina")}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                {__("Estado")}
              </label>
              <select
                value={page.status || "draft"}
                onChange={(e) => onChange({ status: e.target.value as Page["status"] })}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              >
                <option value="draft">{__("Borrador")}</option>
                <option value="publish">{__("Publicada")}</option>
                <option value="private">{__("Privada")}</option>
                <option value="pending">{__("Pendiente")}</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
              {__("Slug / URL")}
            </label>
            <div className="flex items-center overflow-hidden rounded-lg border border-slate-200 bg-slate-50 focus-within:ring-1 focus-within:ring-indigo-500">
              <span className="flex items-center border-r border-slate-200 px-3 py-2 text-[11px] text-slate-400">
                <Globe className="mr-1 h-3 w-3" />
                /
              </span>
              <input
                value={slug}
                onChange={(e) => commitSlug(e.target.value)}
                placeholder="mi-pagina"
                className="w-full bg-transparent px-3 py-2 font-mono text-xs text-slate-700 focus:outline-none"
              />
            </div>
            <p className="text-[10px] text-slate-400">
              {__("Se guarda al publicar. Si cambias el slug de una pagina publicada, su URL cambia.")}
            </p>
          </div>

          <div className="space-y-2">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
              {__("Layout")}
            </label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {LAYOUTS.map((layout) => {
                const Icon = layout.icon;
                const active = selectedLayout === layout.id;
                return (
                  <button
                    key={layout.id}
                    type="button"
                    onClick={() => onChange({ layout: layout.id })}
                    className={`rounded-xl border p-3 text-left transition-colors ${
                      active
                        ? "border-indigo-400 bg-indigo-50 text-indigo-700"
                        : "border-slate-200 bg-white text-slate-600 hover:border-indigo-200 hover:bg-slate-50"
                    }`}
                  >
                    <Icon className="mb-2 h-4 w-4" />
                    <div className="text-[11px] font-bold">{layout.label}</div>
                    <div className="mt-1 text-[9px] leading-relaxed opacity-70">{layout.description}</div>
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
                className="mt-0.5 rounded accent-indigo-600"
              />
              <span>
                <span className="block text-xs font-semibold text-slate-700">{__("Ocultar titulo del tema")}</span>
                <span className="block text-[10px] text-slate-500">
                  {__("No afecta a los encabezados que anadas dentro del builder.")}
                </span>
              </span>
            </label>
          </div>

          <div className="space-y-3 rounded-xl border border-slate-200 p-3">
            <div>
              <h3 className="text-[11px] font-bold text-slate-800">{__("Código de esta página")}</h3>
              <p className="mt-1 text-[10px] leading-relaxed text-slate-500">
                Se aplica solo a esta página en el frontend. Solo los usuarios con permiso
                para editar esta página pueden guardarlo. No incluyas las etiquetas
                &lt;style&gt; ni &lt;script&gt;.
                {!canEditCode && " No tienes permiso para editar este código."}
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                {__("CSS de la página")}
              </label>
              <textarea
                value={page.customCss || ""}
                onChange={(e) => onChange({ customCss: e.target.value })}
                disabled={!canEditCode}
                rows={5}
                spellCheck={false}
                placeholder={".mi-seccion { background: #0f172a; }"}
                className="w-full resize-y rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-[11px] font-mono text-emerald-300 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  JavaScript en &lt;head&gt;
                </label>
                <textarea
                  value={page.customJsHead || ""}
                  onChange={(e) => onChange({ customJsHead: e.target.value })}
                  disabled={!canEditCode}
                  rows={5}
                  spellCheck={false}
                  placeholder={"window.miPagina = true;"}
                  className="w-full resize-y rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-[11px] font-mono text-amber-200 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  JavaScript antes de &lt;/body&gt;
                </label>
                <textarea
                  value={page.customJsBody || ""}
                  onChange={(e) => onChange({ customJsBody: e.target.value })}
                  disabled={!canEditCode}
                  rows={5}
                  spellCheck={false}
                  placeholder={"document.querySelector('.mi-seccion');"}
                  className="w-full resize-y rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-[11px] font-mono text-amber-200 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
              {__("Plantilla de pagina")}
            </label>
            <select
              value={page.pageTemplate || "default"}
              onChange={(e) => onChange({ pageTemplate: e.target.value })}
              disabled={selectedLayout !== "default"}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {templateEntries.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            <p className="text-[10px] text-slate-400">
              {selectedLayout === "default"
                ? "Se aplica la plantilla del tema al publicar."
                : "El layout Canvas o Ancho completo tiene prioridad sobre la plantilla del tema."}
            </p>
          </div>

          <div className="space-y-2">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
              {__("Imagen destacada")}
            </label>
            {page.featuredImageUrl ? (
              <div className="flex items-center space-x-3 rounded-xl border border-slate-200 bg-slate-50 p-2">
                <img
                  src={page.featuredImageUrl}
                  alt=""
                  className="h-16 w-24 rounded-lg border border-slate-200 object-cover"
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[10px] text-slate-500">{page.featuredImageUrl}</div>
                  <div className="mt-1 flex items-center space-x-1 text-[10px] text-emerald-600">
                    <Check className="h-3 w-3" />
                    <span>{__("Imagen asignada")}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onChange({ featuredImageId: 0, featuredImageUrl: "" })}
                  className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-500"
                  title={__("Quitar imagen")}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={openMedia}
                className="flex w-full items-center justify-center space-x-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-4 text-xs font-medium text-slate-500 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-600"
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
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-5 py-3">
          <span className="text-[10px] text-slate-400">
            {__("Los cambios se persisten al pulsar Publicar / Actualizar.")}
          </span>
          <button
            onClick={onClose}
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            {__("Aplicar")}
          </button>
        </div>
      </div>
    </div>
  );
}
