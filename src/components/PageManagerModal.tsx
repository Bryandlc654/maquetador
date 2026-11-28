import React, { useEffect, useMemo, useState } from "react";
import {
  Check,
  Copy,
  FileText,
  Files,
  LayoutGrid,
  LayoutTemplate,
  Newspaper,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { Page, PageStatus } from "../types";
import { __ } from "../i18n";

interface PageManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  pages: Page[];
  activePageId: string;
  onSelect: (pageId: string) => void;
  onCreate: (data: { title: string; slug: string; status: PageStatus; type?: string }) => Promise<void> | void;
  onDuplicate: (pageId: string) => Promise<void> | void;
  onTrash: (pageId: string) => Promise<void> | void;
}

type Filter = "all" | "page" | "post" | "velocita_layout" | "velocita_loop_item" | "velocita_popup";

const TYPE_LABELS: Record<string, string> = {
  page: "Página",
  post: "Entrada",
  velocita_layout: "Plantilla",
  velocita_template: "Plantilla guardada",
  velocita_loop_item: "Loop Item",
  velocita_popup: "Popup",
};

const STATUS_LABELS: Record<string, string> = {
  publish: "Publicada",
  draft: "Borrador",
  private: "Privada",
  pending: "Pendiente",
};

const STATUS_STYLES: Record<string, string> = {
  publish: "bg-emerald-100 text-emerald-700",
  draft: "bg-amber-100 text-amber-700",
  private: "bg-slate-200 text-slate-700",
  pending: "bg-sky-100 text-sky-700",
};

function typeIcon(type?: string) {
  if (type === "post") return Newspaper;
  if (type === "velocita_layout") return LayoutTemplate;
  if (type === "velocita_loop_item") return LayoutGrid;
  if (type === "velocita_popup") return Sparkles;
  return FileText;
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function PageManagerModal({
  isOpen,
  onClose,
  pages,
  activePageId,
  onSelect,
  onCreate,
  onDuplicate,
  onTrash,
}: PageManagerModalProps) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [status, setStatus] = useState<PageStatus>("draft");
  const [createType, setCreateType] = useState<"page" | "velocita_popup">("page");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isOpen) {
      setSearch("");
      setShowCreate(false);
      setTitle("");
      setSlug("");
      setStatus("draft");
      setError("");
      setBusyId(null);
      setCreating(false);
      setCreateType("page");
    }
  }, [isOpen]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return pages.filter((page) => {
      if (filter !== "all" && page.type !== filter) return false;
      if (!query) return true;
      return (
        (page.title || "").toLowerCase().includes(query) ||
        (page.slug || "").toLowerCase().includes(query)
      );
    });
  }, [pages, filter, search]);

  if (!isOpen) return null;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalTitle = title.trim() || "Nueva pagina";
    const finalSlug = slug.trim() || slugify(finalTitle) || `pagina-${Date.now()}`;
    setCreating(true);
    setError("");
    try {
      await onCreate({ title: finalTitle, slug: finalSlug, status, type: createType });
      setTitle("");
      setSlug("");
      setStatus("draft");
      setCreateType("page");
      setShowCreate(false);
    } catch (err: any) {
      setError(err?.message || "No se pudo crear la pagina.");
    } finally {
      setCreating(false);
    }
  };

  const handleDuplicate = async (page: Page) => {
    setBusyId(page.id);
    setError("");
    try {
      await onDuplicate(page.id);
    } catch (err: any) {
      setError(err?.message || "No se pudo duplicar la pagina.");
    } finally {
      setBusyId(null);
    }
  };

  const handleTrash = async (page: Page) => {
    if (pages.length <= 1) {
      setError("No puedes enviar a la papelera la ultima pagina del editor.");
      return;
    }
    if (!window.confirm(`Enviar "${page.title || page.slug || "esta pagina"}" a la papelera?`)) {
      return;
    }
    setBusyId(page.id);
    setError("");
    try {
      await onTrash(page.id);
    } catch (err: any) {
      setError(err?.message || "No se pudo enviar la pagina a la papelera.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/50 p-4 pt-16"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[78vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-5 py-3">
          <div className="flex items-center space-x-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-100 text-indigo-600">
              <Files className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-800">{__("Paginas")}</h2>
              <p className="text-[10px] text-slate-500">
                {pages.length} elementos editables
              </p>
            </div>
          </div>
          <div className="flex items-center space-x-1">
            <button
              onClick={() => setShowCreate((v) => !v)}
              className="flex items-center space-x-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-indigo-700"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{__("Nueva pagina")}</span>
            </button>
            <button
              onClick={onClose}
              className="rounded p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-600"
              title={__("Cerrar")}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {showCreate && (
          <form onSubmit={handleCreate} className="border-b border-slate-100 bg-indigo-50/40 p-4">
            <div className="mb-2 flex items-center gap-2">
              <span className="text-[9px] font-bold uppercase tracking-wider text-slate-500">{__("Crear")}</span>
              <button
                type="button"
                onClick={() => setCreateType("page")}
                className={`rounded-md px-2.5 py-1 text-[10px] font-semibold ${createType === "page" ? "bg-slate-900 text-white" : "bg-white text-slate-500 border border-slate-200"}`}
              >
                {__("Página")}
              </button>
              <button
                type="button"
                onClick={() => setCreateType("velocita_popup")}
                className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-[10px] font-semibold ${createType === "velocita_popup" ? "bg-amber-500 text-white" : "bg-white text-slate-500 border border-slate-200"}`}
              >
                <Sparkles className="h-3 w-3" /> Popup
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1.2fr_1.2fr_140px]">
              <div className="space-y-1">
                <label className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
                  {__("Titulo")}
                </label>
                <input
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (!slug) setSlug(slugify(e.target.value));
                  }}
                  placeholder={__("Nueva pagina")}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
                  {__("Slug")}
                </label>
                <input
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  placeholder="nueva-pagina"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
                  {__("Estado")}
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as PageStatus)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                >
                  <option value="draft">{__("Borrador")}</option>
                  <option value="publish">{__("Publicada")}</option>
                </select>
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between">
              <span className="text-[10px] text-slate-500">
                {__("La pagina se crea en el editor. Pulsa Publicar/Actualizar para guardarla en WordPress.")}
              </span>
              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="rounded-lg px-3 py-1.5 text-[11px] font-medium text-slate-600 hover:bg-slate-200"
                >
                  {__("Cancelar")}
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="rounded-lg bg-slate-900 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {creating ? "Creando..." : "Crear pagina"}
                </button>
              </div>
            </div>
          </form>
        )}

        <div className="border-b border-slate-100 px-4 py-2">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={__("Buscar por titulo o slug...")}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>
            <div className="flex items-center space-x-1">
              {([
                ["all", "Todas"],
                ["page", "Paginas"],
                ["post", "Entradas"],
                ["velocita_layout", "Plantillas"],
                ["velocita_loop_item", "Loop Items"],
                ["velocita_popup", "Popups"],
              ] as Array<[Filter, string]>).map(([value, label]) => (
                <button
                  key={value}
                  onClick={() => setFilter(value)}
                  className={`rounded-md px-2 py-1 text-[10px] font-semibold ${
                    filter === value
                      ? "bg-slate-900 text-white"
                      : "bg-slate-100 text-slate-500 hover:bg-slate-200"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          {error && (
            <div className="mt-2 rounded-md border border-red-200 bg-red-50 px-2 py-1 text-[10px] text-red-700">
              {error}
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">
              {__("No hay resultados para este filtro.")}
            </div>
          ) : (
            filtered.map((page) => {
              const Icon = typeIcon(page.type);
              const active = page.id === activePageId;
              const busy = busyId === page.id;
              return (
                <div
                  key={page.id}
                  onClick={() => onSelect(page.id)}
                  className={`mb-1 flex cursor-pointer items-center rounded-xl border px-3 py-2 transition-colors ${
                    active
                      ? "border-indigo-300 bg-indigo-50"
                      : "border-transparent hover:border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <div className={`mr-2 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${active ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-500"}`}>
                    {active ? <Check className="h-3.5 w-3.5" /> : <Icon className="h-3.5 w-3.5" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center space-x-2">
                      <span className="truncate text-xs font-semibold text-slate-700">
                        {page.title || "(sin titulo)"}
                      </span>
                      <span className={`shrink-0 rounded px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wider ${STATUS_STYLES[page.status] || "bg-slate-100 text-slate-500"}`}>
                        {STATUS_LABELS[page.status] || page.status}
                      </span>
                      {active && (
                        <span className="shrink-0 rounded bg-indigo-600 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wider text-white">
                          {__("Activa")}
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 flex items-center space-x-2 text-[10px] text-slate-400">
                      <span className="font-mono">/{page.slug || ""}</span>
                      <span>&bull;</span>
                      <span>{TYPE_LABELS[page.type || "page"] || page.type}</span>
                      {page.template_type && (
                        <>
                          <span>&bull;</span>
                          <span>{page.template_type}</span>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="ml-2 flex shrink-0 items-center space-x-1">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDuplicate(page);
                      }}
                      disabled={busy}
                      className="rounded p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700 disabled:opacity-40"
                      title={__("Duplicar pagina")}
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleTrash(page);
                      }}
                      disabled={busy || pages.length <= 1}
                      className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-500 disabled:cursor-not-allowed disabled:opacity-30"
                      title={pages.length <= 1 ? "No puedes borrar la ultima pagina" : "Enviar a papelera"}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-4 py-2 text-[10px] text-slate-400">
          <span>{filtered.length} de {pages.length} elementos</span>
          <button onClick={onClose} className="rounded px-3 py-1 font-semibold text-slate-600 hover:bg-slate-200">
            {__("Cerrar")}
          </button>
        </div>
      </div>
    </div>
  );
}
