import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { useModalA11y } from "./ui/useModalA11y";
import {
  Copy,
  Download,
  Eye,
  FolderOpen,
  Layers,
  Link2,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type { PageElement, SavedTemplate, TemplateKind } from "../types";
import { buildInlineStyle } from "../utils/styleBuilder";
import { notifyError } from "../utils/notify";
import {
  resolveTemplateElements,
  useTemplatesStore,
} from "../store/templatesStore";
import { __ } from "../i18n";
import { confirmDialog } from "../utils/dialogs";

export { useSavedTemplates } from "../hooks/useSavedTemplates";

function PreviewElement({ element, depth = 0 }: { element: PageElement; depth?: number }) {
  if (!element || depth > 5) return null;
  const style = buildInlineStyle(element.style || ({} as PageElement["style"]));
  const children = element.children?.map((child) => (
    <React.Fragment key={child.id}>
      <PreviewElement element={child} depth={depth + 1} />
    </React.Fragment>
  ));

  switch (element.type) {
    case "section":
    case "container":
      return (
        <div style={{ ...style, padding: style.padding || "8px", minHeight: "20px" }}>
          {children?.length ? children : <div style={{ height: "24px", background: "#f1f5f9", borderRadius: "4px" }} />}
        </div>
      );
    case "heading":
      return <div style={{ ...style, fontSize: (element.style?.fontSize as string) || "20px", fontWeight: 700 }}>{element.content.text || "Titulo"}</div>;
    case "paragraph":
      return <p style={{ ...style, margin: 0, fontSize: (element.style?.fontSize as string) || "13px" }}>{element.content.text || "Parrafo"}</p>;
    case "button":
      return (
        <span style={{ display: "inline-block", padding: "6px 12px", background: (element.style?.backgroundColor as string) || "#4f46e5", color: "#fff", borderRadius: "6px", fontSize: "11px" }}>
          {element.content.label || "Boton"}
        </span>
      );
    case "image":
    case "image_slider":
      return <img src={element.content.url || "https://images.unsplash.com/photo-1486312338219-ce68d2c6f44d?w=400"} alt="" style={{ width: "100%", maxHeight: "120px", objectFit: "cover", borderRadius: "6px" }} />;
    default:
      return (
        <div style={{ ...style, border: "1px dashed #e2e8f0", borderRadius: "4px", padding: "6px", fontSize: "9px", color: "#64748b", textOverflow: "ellipsis", overflow: "hidden", whiteSpace: "nowrap" }}>
          {element.content.text || element.content.label || element.type.replace(/_/g, " ")}
        </div>
      );
  }
}

function TemplatePreview({ template, large = false }: { template: SavedTemplate; large?: boolean }) {
  const elements = template.elements.slice(0, 6);
  if (template.elementsLoaded === false) {
    return (
      <div
        style={{
          background: "#f8fafc",
          border: "1px dashed #cbd5e1",
          borderRadius: large ? "12px" : "8px",
          padding: large ? "16px" : "6px",
          height: large ? "120px" : "110px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: "6px",
          color: "#94a3b8",
          fontSize: "10px",
          textAlign: "center",
        }}
      >
        <Layers aria-hidden="true" style={{ width: "18px", height: "18px" }} />
        {__("El contenido se carga al abrir o insertar.")}
        {typeof template.elementCount === "number" && (
          <span>{template.elementCount} bloque(s)</span>
        )}
      </div>
    );
  }
  return (
    <div
      style={{
        background: "#f8fafc",
        border: "1px solid #e2e8f0",
        borderRadius: large ? "12px" : "8px",
        padding: large ? "16px" : "6px",
        maxHeight: large ? "62vh" : "110px",
        overflow: "hidden",
        height: large ? undefined : "110px",
      }}
    >
      {elements.map((element) => (
        <React.Fragment key={element.id}>
          <PreviewElement element={element} />
        </React.Fragment>
      ))}
      {template.elements.length > 6 && (
        <div style={{ fontSize: "9px", color: "#94a3b8", marginTop: "4px" }}>
          +{template.elements.length - 6} bloque(s)
        </div>
      )}
    </div>
  );
}

const FIELD_CLASS = "vbe-field";
const LABEL_CLASS = "vbe-label";

const KIND_LABELS: Record<TemplateKind, string> = {
  page: "Página completa",
  section: "Sección",
  element: "Elemento",
};

export function SavedTemplatesPanel({
  onClose,
  onInsert,
  pageElements = [],
  selection = [],
  onInsertLinked,
  onEditTemplate,
  onExportKit,
  onImportKit,
  canExport = true,
}: {
  onClose: () => void;
  onInsert: (elements: PageElement[]) => void;
  pageElements?: PageElement[];
  selection?: PageElement[];
  onInsertLinked?: (template: SavedTemplate) => void;
  onEditTemplate?: (templateId: string) => void;
  onExportKit?: () => void;
  onImportKit?: (file: File) => void;
  canExport?: boolean;
}) {
  const templates = useTemplatesStore((state) => state.templates);
  const loaded = useTemplatesStore((state) => state.loaded);
  const loadTemplates = useTemplatesStore((state) => state.loadTemplates);
  const loadTemplateDetail = useTemplatesStore((state) => state.loadTemplateDetail);
  const saveTemplate = useTemplatesStore((state) => state.saveTemplate);
  const deleteTemplate = useTemplatesStore((state) => state.deleteTemplate);

  const [search, setSearch] = useState("");
  const [kindFilter, setKindFilter] = useState<"all" | TemplateKind>("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [preview, setPreview] = useState<SavedTemplate | null>(null);
  const fieldId = useId();
  const { dialogRef } = useModalA11y({ onClose, open: !preview });
  const { dialogRef: previewRef } = useModalA11y({ open: !!preview, onClose: () => setPreview(null) });
  const [saving, setSaving] = useState(false);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [saveKind, setSaveKind] = useState<TemplateKind>("section");
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [tags, setTags] = useState("");
  const [description, setDescription] = useState("");
  const importRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!loaded) void loadTemplates();
  }, [loaded, loadTemplates]);

  const ensureTemplateDetail = async (template: SavedTemplate): Promise<SavedTemplate | null> => {
    if (template.elementsLoaded !== false) return template;
    setLoadingId(template.id);
    try {
      return await loadTemplateDetail(template.id);
    } finally {
      setLoadingId(null);
    }
  };

  const categories = useMemo(
    () => Array.from(new Set(templates.map((template) => template.category || "").filter(Boolean))).sort(),
    [templates],
  );

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return templates.filter((template) => {
      if (kindFilter !== "all" && template.kind !== kindFilter) return false;
      if (categoryFilter !== "all" && (template.category || "") !== categoryFilter) return false;
      if (!term) return true;
      return (
        template.name.toLowerCase().includes(term) ||
        (template.description || "").toLowerCase().includes(term) ||
        (template.tags || []).join(" ").toLowerCase().includes(term)
      );
    });
  }, [templates, search, kindFilter, categoryFilter]);

  const saveElements = saveKind === "page" ? pageElements : selection;
  const canSave = saveElements.length > 0 && name.trim().length > 0;

  const handleSave = async () => {
    if (!canSave) return;
    setSaving(true);
    await saveTemplate({
      name: name.trim(),
      elements: saveElements,
      kind: saveKind,
      category,
      tags,
      description,
    });
    setSaving(false);
    setName("");
    setTags("");
    setDescription("");
  };

  const handleExportTemplate = async (template: SavedTemplate) => {
    const detailed = await ensureTemplateDetail(template);
    if (!detailed || detailed.elementsLoaded === false) {
      notifyError("No se pudo cargar la plantilla para exportarla.");
      return;
    }
    const blob = new Blob(
      [JSON.stringify({ format: "velocita-template", version: 1, template: detailed }, null, 2)],
      { type: "application/json" },
    );
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `velocita-${detailed.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const openPreview = async (template: SavedTemplate) => {
    const detailed = await ensureTemplateDetail(template);
    if (!detailed || detailed.elementsLoaded === false) {
      notifyError("No se pudo cargar la vista previa de la plantilla.");
      return;
    }
    setPreview(detailed);
  };

  const insertTemplateCopy = async (template: SavedTemplate) => {
    const detailed = await ensureTemplateDetail(template);
    if (!detailed || detailed.elementsLoaded === false) {
      notifyError("No se pudo cargar la plantilla para insertarla.");
      return;
    }
    onInsert(resolveTemplateElements(detailed));
    onClose();
  };

  const insertLinkedTemplate = async (template: SavedTemplate) => {
    const detailed = await ensureTemplateDetail(template);
    if (!detailed) {
      notifyError("No se pudo cargar la plantilla para enlazarla.");
      return;
    }
    onInsertLinked?.(detailed);
    onClose();
  };

  const editTemplate = async (template: SavedTemplate) => {
    const detailed = await ensureTemplateDetail(template);
    if (!detailed) {
      notifyError("No se pudo cargar la plantilla para editarla.");
      return;
    }
    onEditTemplate?.(detailed.id);
  };

  const handleImportTemplates = async (file: File | undefined) => {
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const incoming: any[] = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed.templates)
          ? parsed.templates
          : parsed.template
            ? [parsed.template]
            : [];
      for (const item of incoming) {
        const template = item.template || item;
        if (!template || !Array.isArray(template.elements)) continue;
        await saveTemplate({
          name: template.name || "Plantilla importada",
          elements: template.elements,
          kind: template.kind || "section",
          category: template.category || "",
          tags: template.tags || [],
          description: template.description || "",
        });
      }
    } catch {
      notifyError("No se pudo importar el archivo de plantillas.");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/50 p-4 pt-12"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="vbe-templates-title"
        tabIndex={-1}
        className="flex max-h-[84vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl outline-none"
      >
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-5 py-3">
          <div className="flex items-center space-x-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-100 text-indigo-600">
              <FolderOpen className="h-4 w-4" />
            </div>
            <div>
              <h2 id="vbe-templates-title" className="text-sm font-bold text-slate-800">{__("Biblioteca de plantillas")}</h2>
              <p className="text-[10px] vbe-text-muted">
                {__("Páginas, secciones y elementos. Inserta una copia o una plantilla enlazada.")}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button type="button" onClick={onExportKit} className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[10px] font-semibold text-slate-600 hover:bg-slate-50">
              <Download className="h-3 w-3" /> Kit
            </button>
            <button type="button" onClick={() => importRef.current?.click()} className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[10px] font-semibold text-slate-600 hover:bg-slate-50">
              <Upload className="h-3 w-3" /> Importar
            </button>
            <input
              ref={importRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void handleImportTemplates(file);
                event.target.value = "";
              }}
            />
            <button type="button" onClick={onClose} className="vbe-iconbtn" aria-label={__("Cerrar")} title={__("Cerrar")}>
              <X aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[300px_1fr]">
          <div className="flex flex-col border-r border-slate-100">
            <div className="space-y-2 border-b border-slate-100 p-3">
              <div className="text-[10px] font-bold uppercase tracking-wider vbe-text-muted">{__("Guardar como plantilla")}</div>
              <div className="grid grid-cols-2 gap-1.5">
                <div>
                  <label htmlFor={`${fieldId}-save-kind`} className={LABEL_CLASS}>{__("Tipo")}</label>
                  <select id={`${fieldId}-save-kind`} value={saveKind} onChange={(event) => setSaveKind(event.target.value as TemplateKind)} className={FIELD_CLASS}>
                    <option value="section">{__("Sección")}</option>
                    <option value="element">{__("Elemento")}</option>
                    <option value="page">{__("Página completa")}</option>
                  </select>
                </div>
                <div>
                  <label htmlFor={`${fieldId}-save-category`} className={LABEL_CLASS}>{__("Categoría")}</label>
                  <input id={`${fieldId}-save-category`} value={category} onChange={(event) => setCategory(event.target.value)} className={FIELD_CLASS} placeholder={__("Hero, CTA...")} />
                </div>
              </div>
              <div>
                <label htmlFor={`${fieldId}-save-name`} className={LABEL_CLASS}>{__("Nombre")}</label>
                <input id={`${fieldId}-save-name`} value={name} onChange={(event) => setName(event.target.value)} className={FIELD_CLASS} placeholder={__("Nombre de la plantilla")} />
              </div>
              <div>
                <label htmlFor={`${fieldId}-save-tags`} className={LABEL_CLASS}>{__("Etiquetas (coma)")}</label>
                <input id={`${fieldId}-save-tags`} value={tags} onChange={(event) => setTags(event.target.value)} className={FIELD_CLASS} placeholder={__("hero, oscuro, landing")} />
              </div>
              <div>
                <label htmlFor={`${fieldId}-save-description`} className={LABEL_CLASS}>{__("Descripción")}</label>
                <textarea id={`${fieldId}-save-description`} value={description} onChange={(event) => setDescription(event.target.value)} rows={2} className={`${FIELD_CLASS} resize-none`} />
              </div>
              <p className="vbe-help">
                {saveKind === "page"
                  ? `${pageElements.length} bloque(s) de la página actual.`
                  : `${selection.length} elemento(s) seleccionado(s) en el canvas.`}
              </p>
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={!canSave || saving}
                className="vbe-btn vbe-btn-primary w-full"
              >
                <Plus className="h-3 w-3" />
                {saving ? "Guardando..." : "Guardar plantilla"}
              </button>
            </div>

            <div className="space-y-1.5 p-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-slate-400" />
                <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={__("Buscar...")} className={`${FIELD_CLASS} pl-7`} />
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <select value={kindFilter} onChange={(event) => setKindFilter(event.target.value as typeof kindFilter)} className={FIELD_CLASS}>
                  <option value="all">{__("Todos los tipos")}</option>
                  <option value="page">{__("Páginas")}</option>
                  <option value="section">{__("Secciones")}</option>
                  <option value="element">{__("Elementos")}</option>
                </select>
                <select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)} className={FIELD_CLASS}>
                  <option value="all">{__("Todas")}</option>
                  {categories.map((item) => <option key={item} value={item}>{item}</option>)}
                </select>
              </div>
              <p className="vbe-help">{filtered.length} de {templates.length} plantilla(s)</p>
              {loadingId && (
                <p role="status" className="vbe-help">{__("Cargando plantilla...")}</p>
              )}
            </div>
          </div>

          <div className="min-h-0 overflow-y-auto p-4">
            {filtered.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center py-16 text-center text-[11px] vbe-text-muted">
                <Layers className="mb-2 h-8 w-8 text-slate-300" />
                {__("No hay plantillas con estos filtros.")}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {filtered.map((template) => (
                  <div key={template.id} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                    <button type="button" onClick={() => void openPreview(template)} className="block w-full text-left">
                      <TemplatePreview template={template} />
                    </button>
                    <div className="space-y-1.5 p-2.5">
                      <div className="flex items-start justify-between gap-1">
                        <div className="min-w-0">
                          <div className="truncate text-[12px] font-semibold text-slate-800">{template.name}</div>
                          <div className="vbe-help">
                            {KIND_LABELS[template.kind || "section"]}
                            {template.category ? ` · ${template.category}` : ""}
                          </div>
                        </div>
                        <button type="button" onClick={() => void openPreview(template)} className="vbe-iconbtn vbe-iconbtn-sm" title={__("Vista previa")} aria-label={__("Vista previa")}>
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      {template.tags?.length ? (
                        <div className="flex flex-wrap gap-1">
                          {template.tags.map((tag) => (
                            <span key={tag} className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[8px] vbe-text-muted">#{tag}</span>
                          ))}
                        </div>
                      ) : null}
                      <div className="flex flex-wrap items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void insertTemplateCopy(template)}
                          disabled={loadingId === template.id}
                          className="vbe-btn vbe-btn-xs vbe-btn-primary"
                        >
                          <Copy className="h-3 w-3" /> {loadingId === template.id ? __("Cargando...") : "Insertar"}
                        </button>
                        <button
                          type="button"
                          onClick={() => void insertLinkedTemplate(template)}
                          disabled={loadingId === template.id}
                          className="vbe-btn vbe-btn-xs"
                          title={__("Insertar plantilla enlazada")}
                        >
                          <Link2 className="h-3 w-3" /> Enlazar
                        </button>
                        <button type="button" onClick={() => void editTemplate(template)} disabled={loadingId === template.id} className="rounded-lg border border-slate-200 p-1 vbe-text-muted hover:border-indigo-300 hover:text-indigo-600" title={__("Editar original")}>
                          <Pencil className="h-3 w-3" />
                        </button>
                        {canExport && (
                          <button type="button" onClick={() => void handleExportTemplate(template)} disabled={loadingId === template.id} className="rounded-lg border border-slate-200 p-1 vbe-text-muted hover:border-indigo-300 hover:text-indigo-600" title={__("Exportar JSON")}>
                            <Download className="h-3 w-3" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            void confirmDialog({
                              title: __("Eliminar plantilla"),
                              message: `${__("¿Eliminar la plantilla")} "${template.name}"?`,
                              confirmLabel: __("Eliminar"),
                              danger: true,
                            }).then((confirmed) => {
                              if (confirmed) void deleteTemplate(template.id);
                            });
                          }}
                          className="rounded-lg border border-slate-200 p-1 text-slate-400 hover:border-red-200 hover:text-red-500"
                          title={__("Eliminar")}
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-5 py-2.5">
          <div className="flex items-center gap-1">
            {onExportKit && (
              <button type="button" onClick={onExportKit} className="text-[10px] font-semibold text-indigo-600 hover:text-indigo-800">
                {__("Exportar kit completo")}
              </button>
            )}
            {onImportKit && (
              <label className="cursor-pointer text-[10px] font-semibold vbe-text-muted hover:text-slate-700">
                {__("Importar kit")}
                <input
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) onImportKit(file);
                    event.target.value = "";
                  }}
                />
              </label>
            )}
          </div>
          <button type="button" onClick={onClose} className="rounded-lg bg-slate-900 px-4 py-1.5 text-[11px] font-semibold text-white hover:bg-slate-800">
            {__("Listo")}
          </button>
        </div>
      </div>

      {preview && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/60 p-4" onClick={(event) => { if (event.target === event.currentTarget) setPreview(null); }}>
          <div
            ref={previewRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="vbe-template-preview-title"
            tabIndex={-1}
            className="flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl outline-none"
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5">
              <div>
                <div id="vbe-template-preview-title" className="text-[12px] font-bold text-slate-800">{preview.name}</div>
                <div className="vbe-help">{KIND_LABELS[preview.kind || "section"]} · {preview.elements.length} bloque(s)</div>
              </div>
              <button type="button" onClick={() => setPreview(null)} className="vbe-iconbtn" aria-label={__("Cerrar")} title={__("Cerrar")}>
                <X aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>
            <div className="overflow-y-auto p-4">
              <TemplatePreview template={preview} large />
            </div>
            <div className="flex items-center justify-end gap-1 border-t border-slate-100 bg-slate-50 px-4 py-2">
              <button
                type="button"
                onClick={() => {
                  onInsert(resolveTemplateElements(preview));
                  setPreview(null);
                  onClose();
                }}
                className="vbe-btn vbe-btn-xs vbe-btn-primary"
              >
                {__("Insertar copia")}
              </button>
              <button
                type="button"
                onClick={() => {
                  onInsertLinked?.(preview);
                  setPreview(null);
                  onClose();
                }}
                className="vbe-btn vbe-btn-xs"
              >
                {__("Insertar enlazada")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
