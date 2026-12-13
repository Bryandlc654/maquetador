import { useCallback, useEffect } from "react";
import { generateWPBlockMarkup } from "../../data";
import { useTemplatesStore } from "../../store/templatesStore";
import { useThemeStore } from "../../store/themeStore";
import { useClassesStore } from "../../store/classesStore";
import { useComponentsStore } from "../../store/componentsStore";
import { useVariablesStore } from "../../store/variablesStore";
import { usePagesStore } from "../../store/pagesStore";
import { useUIStore } from "../../store/uiStore";
import type { PagesState } from "../../state/pages";
import type { Page, PageElement, PageStatus } from "../../types";import { syncEditorPageUrl } from "../../utils/editorUrl";
import { normalizeImportedElements } from "../../utils/elementTree";
import { convertHtmlToVelocity } from "../../utils/htmlToVelocity";
import { flushEditorBackup, readEditorBackup } from "../../utils/editorBackup";
import { registerPublishedPage, removeStoredElements, stableStringify } from "../../utils/autosave";
import { notify, notifyError, notifyWarning } from "../../utils/notify";
import { promptDialog } from "../../utils/dialogs";
import { prepareImportedElements } from "../../components/editor/elementDefaults";
import { __ } from "../../i18n";
import type {
  EditorDispatch,
  PagesDispatch,
  PushHistory,
  SetElementsForActivePage,
} from "./types";

export interface UsePagePersistenceOptions {
  pagesState: PagesState;
  pagesDispatch: PagesDispatch;
  editorDispatch: EditorDispatch;
  activeElements: PageElement[];
  activePageId: string;
  canImport: boolean;
  canExport: boolean;
  pushHistory: PushHistory;
  setElementsForActivePage: SetElementsForActivePage;
  markAsSaved: (savedElementsSnapshot?: string) => void;
  cancelAutosave: (pageId?: string) => void;
  persistPages: () => void;
  isEditingLinkedEntity: () => boolean;
  saveActiveLinkedEntity: () => Promise<boolean>;
}

const ALLOWED_SAVED_STATUSES = ["publish", "draft", "private", "pending"];

/**
 * Guardado/publicación en WordPress, copia local, import/export y regeneración
 * de CSS. Todo el flujo de persistencia del editor vive aquí.
 */
export function usePagePersistence({
  pagesState,
  pagesDispatch,
  editorDispatch,
  activeElements,
  activePageId,
  canImport,
  canExport,
  pushHistory,
  setElementsForActivePage,
  markAsSaved,
  cancelAutosave,
  persistPages,
  isEditingLinkedEntity,
  saveActiveLinkedEntity,
}: UsePagePersistenceOptions) {
  // Copia local: al cerrar o desmontar el editor, vuelca el debounce pendiente
  // para no perder la última edición.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleBeforeUnload = () => flushEditorBackup();
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      flushEditorBackup();
    };
  }, []);

  // --- Save / Publish ---
  const handleSavePage = useCallback(async () => {
    if (isEditingLinkedEntity()) {
      await saveActiveLinkedEntity();
      return;
    }
    const activePage = pagesState.pages.find((p) => p.id === pagesState.activePageId);
    if (!activePage) return;
    // El summary no tiene elements: no publicar una pagina vacia mientras carga.
    if (activePage.loaded === false) {
      editorDispatch({ type: "SET_SAVE_STATUS", status: "La página no está cargada. Reintenta antes de publicar." });
      setTimeout(() => editorDispatch({ type: "SET_SAVE_STATUS", status: null }), 3000);
      return;
    }

    const wpConfig = (window as any).velocita_wp_config;
    // Standalone/demo mode: there is no WordPress endpoint to publish to.
    if (!wpConfig || !wpConfig.ajax_url) {
      persistPages();
      markAsSaved();
      editorDispatch({ type: "SET_SAVE_STATUS", status: "Cambios guardados localmente (modo demo)" });
      setTimeout(() => editorDispatch({ type: "SET_SAVE_STATUS", status: null }), 4000);
      return;
    }

    editorDispatch({ type: "SET_SAVING", saving: true });
    editorDispatch({ type: "SET_SAVE_STATUS", status: null });
    useUIStore.getState().setAutoSaveState("saving");

    const localPageId = activePage.id;
    const isNewPage = localPageId.startsWith("page-") || localPageId === "default-home";
    // Snapshot de lo que se envia: si el usuario edita durante la peticion no
    // se limpia `isDirty` por error.
    const elementsSnapshot = stableStringify(activePage.elements);
    // Evita que un autosave pendiente escriba a la vez que el guardado manual.
    cancelAutosave(localPageId);

    const pageGutenbergMarkup = generateWPBlockMarkup(activePage.elements);
    const formData = new FormData();
    formData.append("action", "velocita_save_page");
    formData.append("nonce", wpConfig.nonce);
    formData.append("post_id", isNewPage ? "" : localPageId);
    formData.append("post_type", activePage.type || "page");
    // Control de concurrencia optimista: el backend devuelve 409 si la pagina
    // cambio en otra sesion desde la marca que tenemos.
    if (!isNewPage && activePage.modified) {
      formData.append("expected_modified", activePage.modified);
    }
    formData.append("title", activePage.title);
    formData.append("slug", activePage.slug);
    formData.append("elements", JSON.stringify(activePage.elements));
    formData.append("gutenberg_markup", pageGutenbergMarkup);
    // El botón muestra "Publicar" para páginas en borrador/nuevas. Guardar con
    // el estado local mantendría el borrador y rompería la expectativa del
    // usuario, así que "Publicar" fuerza el estado publish.
    const statusToSave = activePage.status === "draft" ? "publish" : activePage.status;
    formData.append("status", statusToSave);
    formData.append("page_layout", activePage.layout || "default");
    formData.append("hide_title", activePage.hideTitle ? "1" : "0");
    formData.append("page_template", activePage.pageTemplate || "default");
    formData.append("featured_image_id", String(activePage.featuredImageId || 0));
    formData.append("page_custom_css", activePage.customCss || "");
    formData.append("page_custom_js_head", activePage.customJsHead || "");
    formData.append("page_custom_js_body", activePage.customJsBody || "");
    // Etapa 3: SEO por pagina (mismo nonce/capability que el resto del guardado).
    formData.append("seo_title", activePage.seoTitle || "");
    formData.append("seo_description", activePage.seoDescription || "");
    formData.append("seo_canonical", activePage.seoCanonical || "");
    formData.append("seo_image_url", activePage.seoImageUrl || "");
    formData.append("seo_noindex", activePage.seoNoindex ? "1" : "0");
    // P2-08: solo las paginas con detalle cargado envian el experimento; un
    // summary sin abExperiment no toca el meta existente.
    if (activePage.abExperiment !== undefined) {
      formData.append("ab_experiment", JSON.stringify(activePage.abExperiment));
    }
    if (activePage.type === "velocita_popup") {
      formData.append("popup_triggers", JSON.stringify(activePage.popup_triggers || {}));
      formData.append("popup_enabled", activePage.popup_enabled === false ? "0" : "1");
    }

    // Aviso no bloqueante y sin tocar `isDirty`: el trabajo sigue en memoria.
    const reportConflict = () => {
      useUIStore.getState().setAutoSaveState("error", Date.now());
      editorDispatch({
        type: "SET_SAVE_STATUS",
        status: "La página cambió en otra sesión. Recarga antes de guardar.",
      });
      notifyWarning(
        "La página se modificó en otra sesión. No se sobrescribió nada: recarga el editor antes de volver a guardar.",
        10000,
      );
      window.setTimeout(() => editorDispatch({ type: "SET_SAVE_STATUS", status: null }), 9000);
    };

    try {
      const res = await fetch(wpConfig.ajax_url, { method: "POST", body: formData });
      if (res.status === 409) {
        reportConflict();
        return;
      }
      if (!res.ok) throw new Error(`El servidor respondio ${res.status}`);
      const data = await res.json();
      if (
        data?.code === "velocita_conflict" ||
        data?.data?.code === "velocita_conflict"
      ) {
        reportConflict();
        return;
      }
      if (!data?.success || !data.data?.post_id) {
        throw new Error(data?.data?.message || "Error al guardar la pagina");
      }
      // El backend devuelve la nueva marca de modificacion; las respuestas
      // antiguas no la incluyen y conservan la que ya teniamos.
      const serverModified = data?.data?.modified ?? data?.modified;
      // La copia local solo se elimina cuando WordPress confirmo el guardado.
      if (isNewPage) registerPublishedPage(localPageId, data.data.post_id);
      removeStoredElements(localPageId);
      pagesDispatch({
        type: "UPDATE_PAGE",
        pageId: localPageId,
        updates: {
          id: data.data.post_id,
          permalink: data.data.permalink,
          title: data.data.title || activePage.title,
          slug: data.data.slug || activePage.slug,
          status: ALLOWED_SAVED_STATUSES.includes(data.data.status)
            ? data.data.status
            : activePage.status,
          type: data.data.type || activePage.type,
          ...(typeof serverModified === "string" && serverModified
            ? { modified: serverModified }
            : {}),
        },
      });
      pagesDispatch({ type: "SET_ACTIVE_PAGE", pageId: data.data.post_id });
      syncEditorPageUrl(data.data.post_id);
      // El id cambio de local a post id: reescribe pages-state sin la copia.
      persistPages();
      editorDispatch({ type: "SET_SAVE_STATUS", status: "Pagina publicada con exito!" });
      markAsSaved(elementsSnapshot);
      setTimeout(() => editorDispatch({ type: "SET_SAVE_STATUS", status: null }), 5000);
    } catch (err: any) {
      console.error(err);
      useUIStore.getState().setAutoSaveState("error", Date.now());
      notifyError("Error al publicar en WordPress: " + (err?.message || "Error desconocido"));
    } finally {
      editorDispatch({ type: "SET_SAVING", saving: false });
    }
  }, [pagesState, pagesDispatch, editorDispatch, markAsSaved, cancelAutosave, persistPages, isEditingLinkedEntity, saveActiveLinkedEntity]);

  const handleRegenerateCSS = useCallback(async () => {
    const wpConfig = (window as any).velocita_wp_config;
    if (!wpConfig) {
      editorDispatch({ type: "SET_SAVE_STATUS", status: "Regenerar CSS solo esta disponible dentro de WordPress" });
      setTimeout(() => editorDispatch({ type: "SET_SAVE_STATUS", status: null }), 4000);
      return;
    }
    const formData = new FormData();
    formData.append("action", "velocita_regenerate_css");
    formData.append("nonce", wpConfig.nonce);
    try {
      const res = await fetch(wpConfig.ajax_url, { method: "POST", body: formData });
      const data = await res.json();
      if (!data.success) {
        notifyError(data?.data?.message || "No se pudo regenerar el CSS.");
        return;
      }
      const job = data.data.job;
      if (!job || job.status === "done") {
        notify("CSS regenerado.", "success");
        return;
      }

      notify("Regeneración de CSS en cola. Puedes seguir editando.", "info");
      let attempts = 0;
      const poll = async () => {
        attempts += 1;
        try {
          const statusData = new FormData();
          statusData.append("action", "velocita_regenerate_css_status");
          statusData.append("nonce", wpConfig.nonce);
          const statusRes = await fetch(wpConfig.ajax_url, { method: "POST", body: statusData });
          const statusJson = await statusRes.json();
          const current = statusJson?.data?.job;
          if (!statusJson.success || !current) return;
          if (current.status === "done") {
            notify(`CSS regenerado: ${current.regenerated || 0} de ${current.total || 0} páginas.`, "success");
            return;
          }
          if (current.status === "error") {
            notifyError("La regeneración de CSS se detuvo. Revisa el registro del servidor.");
            return;
          }
          if (attempts < 300) window.setTimeout(() => void poll(), 1500);
        } catch {
          if (attempts < 300) window.setTimeout(() => void poll(), 3000);
        }
      };
      window.setTimeout(() => void poll(), 1200);
    } catch { notifyError("Error al regenerar CSS."); }
  }, [editorDispatch]);

  const handleRestoreBackup = useCallback(() => {
    if (!canImport) return;
    try {
      // Incluye la última edición aún en debounce antes de leer.
      flushEditorBackup();
      const elements = readEditorBackup(activePageId);
      if (!elements) {
        notifyWarning(__("No hay backup guardado para esta página."));
        return;
      }
      pushHistory(activeElements);
      setElementsForActivePage(elements);
      notify(`${__("Backup restaurado con")} ${elements.length} ${__("elementos.")}`, "success");
    } catch { notifyError(__("Error al restaurar el backup.")); }
  }, [activeElements, pushHistory, setElementsForActivePage, canImport, activePageId]);

  const handleImportJson = useCallback(async () => {
    if (!canImport) return;
    const raw = await promptDialog({
      title: __("Importar JSON o HTML"),
      message: __("Pega el JSON de Velocity Builder o HTML directo."),
      label: __("Contenido"),
      confirmLabel: __("Importar"),
      required: true,
    });
    if (!raw) return;
    try {
      let elements: unknown[];
      if (raw.trim().startsWith("<")) {
        elements = convertHtmlToVelocity(raw);
        if (!elements.length) { notifyWarning(__("No se encontraron elementos HTML válidos.")); return; }
      } else {
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) { notifyWarning(__("El JSON debe ser un array de elementos.")); return; }
        elements = parsed;
      }
      const cleaned = prepareImportedElements(elements);
      pushHistory(activeElements);
      setElementsForActivePage(cleaned);
      // Force ensure first element is selected so user sees the structure
      if (cleaned.length > 0) editorDispatch({ type: "SELECT_ELEMENT", element: cleaned[0] });
    } catch { notifyError(__("Formato inválido. Pega JSON o HTML.")); }
  }, [activeElements, pushHistory, setElementsForActivePage, canImport, editorDispatch]);

  const handleExportJSON = useCallback(async () => {
    if (!canExport) return;
    const { PageSerializer } = await import("../../core/serializer/PageSerializer");
    const json = PageSerializer.toJSON(activeElements);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "velocita-page.json";
    a.click();
    URL.revokeObjectURL(url);
  }, [activeElements, canExport]);

  const handleExportHTML = useCallback(async () => {
    if (!canExport) return;
    const { PageSerializer } = await import("../../core/serializer/PageSerializer");
    const html = PageSerializer.toHTML(activeElements);
    const blob = new Blob([html], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "velocita-page.html";
    a.click();
    URL.revokeObjectURL(url);
  }, [activeElements, canExport]);

  const handleExportKit = useCallback(async () => {
    if (!canExport) return;
    // Las plantillas llegan como summaries; exportar exige el arbol completo.
    const templates = await useTemplatesStore.getState().loadAllTemplateDetails();
    if (templates.some((template) => template.elementsLoaded === false)) {
      notifyError("No se pudieron cargar todas las plantillas para exportar el kit.");
      return;
    }
    const kit = {
      format: "velocita-kit",
      version: 1,
      exportedAt: new Date().toISOString(),
      site: typeof window !== "undefined" ? (window as any).velocita_wp_config?.site_title || "Velocity" : "Velocity",
      designSystem: useThemeStore.getState().design,
      classes: useClassesStore.getState().classes,
      variables: useVariablesStore.getState().variables,
      components: useComponentsStore.getState().components,
      templates,
      pages: pagesState.pages
        .filter((page) => !page.id.startsWith("component-") && !page.id.startsWith("template-"))
        .map((page) => ({
          title: page.title,
          slug: page.slug,
          status: page.status,
          layout: page.layout || "default",
          hideTitle: !!page.hideTitle,
          pageTemplate: page.pageTemplate || "default",
          elements: page.elements,
        })),
    };
    const blob = new Blob([JSON.stringify(kit, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `velocita-kit-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }, [pagesState.pages, canExport]);

  const handleImportKit = useCallback(async (file: File) => {
    if (!canImport) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (!parsed || parsed.format !== "velocita-kit") {
        notifyWarning("El archivo no es un kit de Velocity valido.");
        return;
      }
      const wp = (window as any).velocita_wp_config;
      if (wp?.ajax_url) {
        const formData = new FormData();
        formData.append("action", "velocita_import_kit");
        formData.append("nonce", wp.nonce);
        formData.append("kit", JSON.stringify(parsed));
        const response = await fetch(wp.ajax_url, { method: "POST", body: formData });
        const data = await response.json();
        if (!data?.success) {
          notifyError(data?.data?.message || "No se pudo importar el kit.");
          return;
        }
        if (data.data.design_system) useThemeStore.getState().replaceDesignSystem(data.data.design_system);
        if (Array.isArray(data.data.classes)) useClassesStore.getState().replaceClasses(data.data.classes);
        if (Array.isArray(data.data.variables)) useVariablesStore.getState().replaceVariables(data.data.variables);
        if (Array.isArray(data.data.components)) {
          const existing = useComponentsStore.getState().components;
          const imported = data.data.components.map((component: { elements?: unknown } & Record<string, unknown>) => ({
            ...component,
            elements: normalizeImportedElements(component.elements),
          }));
          useComponentsStore.getState().replaceComponents([...imported, ...existing]);
        }
        if (Array.isArray(data.data.templates)) {
          const existing = useTemplatesStore.getState().templates;
          const imported = data.data.templates.map((template: { elements?: unknown } & Record<string, unknown>) => ({
            ...template,
            elements: normalizeImportedElements(template.elements),
          }));
          useTemplatesStore.getState().replaceTemplates([...imported, ...existing]);
        }
        const importedPages: Page[] = (data.data.pages || []).map((page: Record<string, unknown>) => ({
          id: String(page.id),
          title: String(page.title || "Página importada"),
          slug: String(page.slug || ""),
          status: (page.status as PageStatus) || "draft",
          type: "page",
          elements: normalizeImportedElements(page.elements),
          permalink: String(page.permalink || ""),
          layout: (page.layout as Page["layout"]) || "default",
          hideTitle: !!page.hideTitle,
          pageTemplate: String(page.pageTemplate || "default"),
          loaded: true,
        }));
        if (importedPages.length) {
          const existing = usePagesStore.getState().pages.filter((page) => !page.id.startsWith("component-") && !page.id.startsWith("template-"));
          usePagesStore.getState().setPages([...existing, ...importedPages]);
          pagesDispatch({ type: "SET_ACTIVE_PAGE", pageId: importedPages[0].id });
          syncEditorPageUrl(importedPages[0].id);
        }
        notify(`Kit importado: ${importedPages.length} página(s), ${data.data.templates?.length || 0} plantilla(s).`, "success");
        return;
      }

      // Standalone: aplicar stores y crear paginas locales.
      if (parsed.designSystem) useThemeStore.getState().replaceDesignSystem(parsed.designSystem);
      if (Array.isArray(parsed.classes)) useClassesStore.getState().replaceClasses(parsed.classes);
      if (Array.isArray(parsed.variables)) useVariablesStore.getState().replaceVariables(parsed.variables);
      if (Array.isArray(parsed.components)) {
        const imported = parsed.components.map((component: { elements?: unknown } & Record<string, unknown>) => ({
          ...component,
          elements: normalizeImportedElements(component.elements),
        }));
        useComponentsStore.getState().replaceComponents([...imported, ...useComponentsStore.getState().components]);
      }
      if (Array.isArray(parsed.templates)) {
        const imported = parsed.templates.map((template: { elements?: unknown } & Record<string, unknown>) => ({
          ...template,
          elements: normalizeImportedElements(template.elements),
        }));
        useTemplatesStore.getState().replaceTemplates([...imported, ...useTemplatesStore.getState().templates]);
      }
      const importedPages: Page[] = (parsed.pages || []).map((page: Record<string, unknown>, index: number) => ({
        id: `page-import-${Date.now().toString(36)}-${index}`,
        title: String(page.title || `Página importada ${index + 1}`),
        slug: String(page.slug || `import-${index + 1}`),
        status: (page.status as PageStatus) || "draft",
        type: "page",
        elements: normalizeImportedElements(page.elements),
        permalink: "",
        layout: (page.layout as Page["layout"]) || "default",
        hideTitle: !!page.hideTitle,
        pageTemplate: String(page.pageTemplate || "default"),
        loaded: true,
      }));
      if (importedPages.length) {
        usePagesStore.getState().setPages([...usePagesStore.getState().pages, ...importedPages]);
        pagesDispatch({ type: "SET_ACTIVE_PAGE", pageId: importedPages[0].id });
        // Las paginas importadas son locales: deben sobrevivir a una recarga
        // aunque el usuario no las edite inmediatamente.
        persistPages();
      }
      notify(`Kit importado: ${importedPages.length} página(s).`, "success");
    } catch {
      notifyError("No se pudo importar el kit. Revisa el archivo JSON.");
    }
  }, [pagesDispatch, canImport, persistPages]);

  return {
    handleSavePage,
    handleRegenerateCSS,
    handleRestoreBackup,
    handleImportJson,
    handleExportJSON,
    handleExportHTML,
    handleExportKit,
    handleImportKit,
  };
}
