import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { initWidgetRegistry } from "./utils/initWidgets";
import { useUIStore } from "./store/uiStore";
import { ClipboardEngine } from "./core/clipboard/ClipboardEngine";
import { useTemplatesStore } from "./store/templatesStore";
import { CURRENT_SCHEMA_VERSION, ElementType, Page, PageElement, PageStatus, type SavedTemplate } from "./types";
import { AppProvider, deleteElementRecursive, useAppContext } from "./context/AppContext";
import { useSelectionStore } from "./store/selectionStore";
import { defaultStyles, generateId, generateWPBlockMarkup } from "./data";
import { syncEditorPageUrl } from "./utils/editorUrl";
import { getDefaultStyle, mergeLocalOverrides } from "./utils/styleBuilder";
import { doAction } from "./utils/hooks";
import { useCanvasStore } from "./store/canvasStore";
import { useHistoryStore } from "./store/historyStore";
import { UpdateElementCommand } from "./core/commands/UpdateElementCommand";
import { appendChildrenRecursive, cloneWithNewIds, collectAllIds, collectTopLevelSelected, deleteElementsRecursive, duplicateElementsRecursive, isNestableElement, moveElementsRecursive, normalizeImportedElements, reparentElement } from "./utils/elementTree";
import { convertHtmlToVelocity } from "./utils/htmlToVelocity";
import { getTemplate, type TemplateName } from "./templates";
import { getStarterKit, type StarterKitId } from "./templates/starterKits";
import type { MarketplaceTemplate } from "./templates/marketplace";
import { expandComponentInstance, useComponentsStore } from "./store/componentsStore";
import { useGlobalsStore } from "./store/globalsStore";
import { usePagesStore } from "./store/pagesStore";
import { customFontsCSS, siteGlobalCSS, themeStyleCSS, themeVariablesCSS, useThemeStore } from "./store/themeStore";
import { globalClassesCSS, useClassesStore } from "./store/classesStore";
import { useVariablesStore, variablesDeclarations } from "./store/variablesStore";
import { finderRegistry, type FinderCommand } from "./finder/FinderRegistry";
import { useEditorDirection } from "./hooks/useEditorDirection";
import { ComponentRegistry } from "./core/registry/ComponentRegistry";
import { isWidgetVisibleForPalette, useWidgetVisibilityStore } from "./store/widgetVisibilityStore";
import Header from "./components/Header";
import Sidebar from "./components/Sidebar";
import { sanitizePageCss } from "./utils/customAttributes";
import { registerPublishedPage, removeStoredElements, stableStringify } from "./utils/autosave";
import { notify, notifyError, notifyWarning } from "./utils/notify";
import { flushEditorBackup, readEditorBackup, saveEditorBackup } from "./utils/editorBackup";
import { promptDialog } from "./utils/dialogs";
import { StarterKits } from "./components/StarterKits";
import Canvas from "./components/Canvas";
import StructurePanel from "./components/StructurePanel";
import { Finder } from "./components/Finder";
import { __ } from "./i18n";
import type { PageQueryParams, PageQueryResult } from "./components/PageManagerModal";

// Modales y paneles que solo se usan al abrirlos: se cargan bajo demanda
// para que el bundle inicial del editor sea mas ligero.
const GlobalDesignPanel = lazy(() => import("./components/inspector/GlobalDesignPanel").then((m) => ({ default: m.GlobalDesignPanel })));
const ClassManagerModal = lazy(() => import("./components/ClassManagerModal").then((m) => ({ default: m.ClassManagerModal })));
const VariablesManagerModal = lazy(() => import("./components/VariablesManagerModal").then((m) => ({ default: m.VariablesManagerModal })));
const ComponentsManagerModal = lazy(() => import("./components/ComponentsManagerModal").then((m) => ({ default: m.ComponentsManagerModal })));
const SiteSettingsPanel = lazy(() => import("./components/SiteSettingsPanel").then((m) => ({ default: m.SiteSettingsPanel })));
const SavedTemplatesPanel = lazy(() => import("./components/SavedTemplatesPanel").then((m) => ({ default: m.SavedTemplatesPanel })));
const DisplayConditionsModal = lazy(() => import("./components/DisplayConditionsModal").then((m) => ({ default: m.DisplayConditionsModal })));
const PopupTriggersModal = lazy(() => import("./components/PopupTriggersModal").then((m) => ({ default: m.PopupTriggersModal })));
const RevisionsModal = lazy(() => import("./components/RevisionsModal").then((m) => ({ default: m.RevisionsModal })));
const PageSettingsModal = lazy(() => import("./components/PageSettingsModal").then((m) => ({ default: m.PageSettingsModal })));
const PageManagerModal = lazy(() => import("./components/PageManagerModal").then((m) => ({ default: m.PageManagerModal })));
const ElementManagerModal = lazy(() => import("./components/ElementManagerModal").then((m) => ({ default: m.ElementManagerModal })));
const DesignKitModal = lazy(() => import("./components/DesignKitModal").then((m) => ({ default: m.DesignKitModal })));
const TemplateMarketplace = lazy(() => import("./components/TemplateMarketplace").then((m) => ({ default: m.TemplateMarketplace })));

// El catalogo se construye una vez en el arranque con el estado real del
// plugin WooCommerce (el script de catalogo lo llama sin opciones => true).
initWidgetRegistry({
  woocommerce: typeof window !== "undefined"
    ? (window as any).velocita_wp_config?.woocommerce_active !== false
    : true,
});

/** Convierte un summary del servidor en Page sin pedir el detalle. */
function summaryToPage(raw: any): Page {
  return {
    id: String(raw?.id ?? ""),
    title: String(raw?.title ?? ""),
    slug: String(raw?.slug ?? ""),
    status: (raw?.status || "publish") as PageStatus,
    type: raw?.type || "page",
    elements: [],
    permalink: String(raw?.permalink ?? ""),
    modified: typeof raw?.modified === "string" ? raw.modified : undefined,
    elementCount: typeof raw?.elementCount === "number" ? raw.elementCount : undefined,
    loaded: false,
    template_type: raw?.template_type,
    popup_enabled: raw?.popup_enabled,
  };
}

function AppInner() {
  const editorDirection = useEditorDirection();
  const [showStructure, setShowStructure] = useState(false);
  const [showGlobalDesign, setShowGlobalDesign] = useState(false);
  const [showClasses, setShowClasses] = useState(false);
  const [showVariables, setShowVariables] = useState(false);
  const [showComponents, setShowComponents] = useState(false);
  const [showSiteSettings, setShowSiteSettings] = useState(false);
  const previewContext = useUIStore((state) => state.previewContext);
  const [componentEditing, setComponentEditing] = useState<
    { id: string; title: string; returnPageId: string } | null
  >(null);
  const [templateEditing, setTemplateEditing] = useState<
    { id: string; title: string; returnPageId: string } | null
  >(null);
  const [showTemplates, setShowTemplates] = useState(false);
  const [showConditions, setShowConditions] = useState(false);
  const [showRevisions, setShowRevisions] = useState(false);
  const [showPopupTriggers, setShowPopupTriggers] = useState(false);
  const [showPageSettings, setShowPageSettings] = useState(false);
  const [showPages, setShowPages] = useState(false);
  const [showFinder, setShowFinder] = useState(false);
  const [showElementManager, setShowElementManager] = useState(false);
  const [showDesignKit, setShowDesignKit] = useState(false);
  const [showMarketplace, setShowMarketplace] = useState(false);
  const [clipboardCount, setClipboardCount] = useState(() => ClipboardEngine.getMemoryCount());
  const savedTemplates = useTemplatesStore((state) => state.templates);
  const autoSaveState = useUIStore((state) => state.autoSaveState);
  const autoSaveAt = useUIStore((state) => state.autoSaveAt);
  const copiedStyleRef = useRef<Partial<PageElement["style"]> | null>(null);
  const {
    pagesState,
    pagesDispatch,
    editorState,
    editorDispatch,
    activeElements,
    setElementsForActivePage,
    pushHistory,
    markAsSaved,
    cancelAutosave,
    undo,
    redo,
    canUndo,
    canRedo,
    persistPages,
    pageLoad,
    retryPageLoad,
  } = useAppContext();
  
  const { activeElement, selectedIds, setActiveElement, setSelectedIds } = useSelectionStore();

  const canvasDesign = useThemeStore((s) => s.design);
  const canvasClasses = useClassesStore((s) => s.classes);
  const canvasVariables = useVariablesStore((s) => s.variables);
  const canvasCss = useMemo(() => {
    const pageCss =
      pagesState.pages.find((page) => page.id === pagesState.activePageId)?.customCss || "";
    return `${customFontsCSS(canvasDesign)}\n${themeVariablesCSS(canvasDesign, variablesDeclarations(canvasVariables))}\n${themeStyleCSS(canvasDesign, ".velocita-canvas-scope")}\n${globalClassesCSS(canvasClasses)}\n${siteGlobalCSS(canvasDesign)}\n${sanitizePageCss(pageCss)}`;
  }, [canvasDesign, canvasClasses, canvasVariables, pagesState.pages, pagesState.activePageId]);

  const isWP = useMemo(
    () => typeof window !== "undefined" && (window as any).velocita_wp_config !== undefined,
    []
  );

  // Sitios sin WooCommerce no deben ver ni insertar widgets/kits de tienda.
  const woocommerceActive = useMemo(
    () => (typeof window !== "undefined"
      ? (window as any).velocita_wp_config?.woocommerce_active !== false
      : true),
    []
  );

  // P1-14: capacidades expuestas por el Role Manager de WordPress.
  const capabilities = useMemo(() => {
    const config =
      typeof window !== "undefined" ? (window as any).velocita_wp_config || {} : {};
    return {
      design: config.design_system_can_edit !== false,
      code: config.code_can_edit !== false && config.pages_can_edit_code !== false,
      advanced: config.advanced_can_edit !== false,
      templates: config.templates_can_edit !== false,
      export: config.export_can_use !== false,
      import: config.import_can_use !== false,
    };
  }, []);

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

  // Element Manager: catalogo por sitio/rol (solo paleta y Finder).
  const widgetVisibilityConfigured = useWidgetVisibilityStore((state) => state.configured);
  const disabledWidgets = useWidgetVisibilityStore((state) => state.disabled);
  const hiddenWidgetRoles = useWidgetVisibilityStore((state) => state.hiddenRoles);
  const currentWidgetRoles = useWidgetVisibilityStore((state) => state.currentRoles);

  // --- Save / Publish ---
  const handleSavePage = useCallback(async () => {
    if (templateEditingRef.current) {
      await templateSaveRef.current();
      return;
    }
    if (componentEditingRef.current) {
      await componentSaveRef.current();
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
          status: ["publish", "draft", "private", "pending"].includes(data.data.status)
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
  }, [pagesState, pagesState.pages, pagesState.activePageId, pagesDispatch, editorDispatch, markAsSaved, cancelAutosave, persistPages]);

  // --- Element CRUD ---
  const handleAddElement = useCallback((type: ElementType, parentId?: string, insertIndex?: number) => {
    // Etapa 2D: Shortcode solo para usuarios con capacidad `code`.
    if (type === ElementType.SHORTCODE && !capabilities.code) return;
    pushHistory(activeElements);
    const baseStyle = { ...(defaultStyles[type] || {}) };
    if (type === ElementType.SECTION && parentId) {
      baseStyle.maxWidth = "100%";
    }
    const newEl: PageElement = {
      id: `el-${generateId()}`,
      type,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      content: {
        text: type === ElementType.HEADING ? "Nuevo Encabezado" : type === ElementType.PARAGRAPH ? "Texto de ejemplo optimizado para lectura." : type === ElementType.ICON_BOX ? "Titulo del Servicio" : type === ElementType.TESTIMONIAL ? "Excelente servicio, transformo completamente nuestro sitio web." : type === ElementType.ACCORDION ? "Pregunta frecuente" : type === ElementType.TABS ? "Contenido de la pestana" : type === ElementType.PROGRESS_BAR ? "Habilidad" : type === ElementType.ALERT ? "Informacion importante" : type === ElementType.PRICE_TABLE ? "Plan Basico" : type === ElementType.FLIP_BOX ? "Texto Frontal" : type === ElementType.MENU_ANCHOR ? "mi-seccion" : type === ElementType.CTA ? "Impulsa tu negocio hoy" : type === ElementType.TEAM_MEMBER ? "Carlos Rodriguez" : type === ElementType.COUNTDOWN ? "2027-01-01" : type === ElementType.GALLERY ? "https://images.unsplash.com/photo-1486312338219-ce68d2c6f44d?w=400,https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=400,https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=400" : type === ElementType.FORM ? "Formulario de contacto" : type === ElementType.LOGIN ? "Iniciar Sesion" : undefined,
        label: type === ElementType.BUTTON ? "Saber Mas" : type === ElementType.CTA ? "Empezar ahora" : undefined,
        linkUrl: type === ElementType.BUTTON ? "#" : type === ElementType.CTA ? "#" : undefined,
        url: type === ElementType.IMAGE ? "https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=800" : type === ElementType.SITE_LOGO ? "https://via.placeholder.com/180x60?text=Logo" : type === ElementType.VIDEO ? "https://www.w3schools.com/html/mov_bbb.mp4" : type === ElementType.GOOGLE_MAPS ? "https://maps.google.com/?q=New+York" : type === ElementType.TEAM_MEMBER ? "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=200" : type === ElementType.AUDIO ? "https://www.w3schools.com/html/horse.mp3" : undefined,
        subtext: type === ElementType.ICON_BOX ? "Descripcion breve del servicio o caracteristica." : type === ElementType.TESTIMONIAL ? "Maria Garcia" : type === ElementType.ACCORDION ? "Respuesta a la pregunta frecuente con informacion detallada." : type === ElementType.ALERT ? "Detalles adicionales del mensaje informativo." : type === ElementType.PRICE_TABLE ? "Caracteristica 1, Caracteristica 2, Caracteristica 3" : type === ElementType.FLIP_BOX ? "Texto trasero al hacer hover." : type === ElementType.CTA ? "Descripcion del llamado a la accion." : type === ElementType.TEAM_MEMBER ? "CEO & Fundador" : type === ElementType.BLOCKQUOTE ? "Steve Jobs" : type === ElementType.NEWSLETTER ? "Recibe las ultimas noticias y actualizaciones." : type === ElementType.LOGIN ? "Accede a tu cuenta" : type === ElementType.FORM ? "Completa el formulario y te contactaremos." : undefined,
        statValue: type === ElementType.STAT_CARD ? "100" : type === ElementType.COUNTER ? "1500" : type === ElementType.PROGRESS_BAR ? "75" : type === ElementType.STAR_RATING ? "5" : type === ElementType.PRICE_TABLE ? "29" : undefined,
        statSuffix: type === ElementType.STAT_CARD ? "%" : type === ElementType.COUNTER ? "+" : type === ElementType.PRICE_TABLE ? "$" : undefined,
        queryCategory: type === ElementType.POST_LIST || type === ElementType.LOOP_GRID ? "" : undefined,
        queryLimit: type === ElementType.POST_LIST || type === ElementType.LOOP_GRID ? 3 : undefined,
        queryPostType: type === ElementType.LOOP_GRID ? "post" : undefined,
        queryOrderBy: type === ElementType.LOOP_GRID ? "date" : undefined,
        queryOrder: type === ElementType.LOOP_GRID ? "DESC" : undefined,
        queryOffset: type === ElementType.LOOP_GRID ? 0 : undefined,
        loopLayout: type === ElementType.LOOP_GRID ? "grid" : undefined,
        loopColumns: type === ElementType.LOOP_GRID ? "3" : undefined,
        loopGap: type === ElementType.LOOP_GRID ? "20px" : undefined,
        paginationType: type === ElementType.LOOP_GRID ? "none" : undefined,
        html: type === ElementType.HTML_BLOCK ? "<div style='padding:16px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;color:#166534;text-align:center'>Bloque HTML personalizado</div>" : undefined,
      },
      style: getDefaultStyle(baseStyle),
      children: type === ElementType.CAROUSEL ? [{ id: `el-${generateId()}`, type: ElementType.SECTION, content: {}, style: getDefaultStyle({ minHeight: "200px", backgroundColor: "#6366f1", paddingTop: "60px", paddingBottom: "60px", borderRadius: "0px" }), children: [{ id: `el-${generateId()}`, type: ElementType.HEADING, content: { text: "Diapositiva 1" }, style: getDefaultStyle({ fontSize: "28px", fontWeight: "800", textAlign: "center", textColor: "#ffffff" }) }, { id: `el-${generateId()}`, type: ElementType.PARAGRAPH, content: { text: "Contenido de la diapositiva." }, style: getDefaultStyle({ fontSize: "16px", textAlign: "center", textColor: "rgba(255,255,255,0.8)" }) }] }] : type === ElementType.LOOP_GRID ? [{
        id: `el-${generateId()}`,
        type: ElementType.CONTAINER,
        content: {},
        style: getDefaultStyle({
          backgroundColor: "#ffffff",
          borderRadius: "12px",
          paddingTop: "16px",
          paddingBottom: "16px",
          paddingLeft: "16px",
          paddingRight: "16px",
          borderWidth: "1px",
          borderColor: "#e2e8f0",
          boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.05)",
          flexDirection: "column",
        }),
        children: [
          {
            id: `el-${generateId()}`,
            type: ElementType.IMAGE,
            content: { url: "https://images.unsplash.com/photo-1486312338219-ce68d2c6f44d?w=800", alt: "Post Thumbnail" },
            dynamicBinding: { enabled: true, fieldKey: "post_featured_image", fallbackValue: "https://images.unsplash.com/photo-1486312338219-ce68d2c6f44d?w=800" },
            style: getDefaultStyle({ borderRadius: "8px", height: "180px", objectFit: "cover", width: "100%", marginBottom: "12px" }),
          },
          {
            id: `el-${generateId()}`,
            type: ElementType.HEADING,
            content: { text: "Título de la publicación" },
            dynamicBinding: { enabled: true, fieldKey: "post_title", fallbackValue: "Título de la publicación" },
            style: getDefaultStyle({ fontSize: "18px", fontWeight: "700", textAlign: "left", textColor: "#0f172a", marginBottom: "8px" }),
          },
          {
            id: `el-${generateId()}`,
            type: ElementType.PARAGRAPH,
            content: { text: "Extracto optimizado de la entrada para mostrar contenido dinámico." },
            dynamicBinding: { enabled: true, fieldKey: "post_excerpt", fallbackValue: "Extracto optimizado de la entrada..." },
            style: getDefaultStyle({ fontSize: "13px", textColor: "#64748b", textAlign: "left", lineHeight: "1.5", marginBottom: "12px" }),
          },
          {
            id: `el-${generateId()}`,
            type: ElementType.BUTTON,
            content: { label: "Leer artículo", linkUrl: "#" },
            style: getDefaultStyle({ fontSize: "12px", backgroundColor: "#4f46e5", textColor: "#ffffff", borderRadius: "6px", paddingTop: "8px", paddingBottom: "8px", paddingLeft: "14px", paddingRight: "14px" }),
          },
        ],
      }] : undefined,
    };

    if (type === ElementType.ICON_LIST) {
      Object.assign(newEl.content, {
        items: [
          { icon: "check", text: "Primer beneficio destacado" },
          { icon: "check", text: "Segundo beneficio destacado" },
          { icon: "check", text: "Tercer beneficio destacado" },
        ],
      });
    }

    if (type === ElementType.IMAGE_BOX) {
      Object.assign(newEl.content, {
        url: "https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=800",
        alt: "Imagen de ejemplo",
        text: "Título de la imagen",
        subtext: "Describe brevemente lo que muestra esta imagen.",
      });
    }

    if (type === ElementType.ANIMATED_HEADLINE) {
      Object.assign(newEl.content, {
        text: "Diseña más rápido con",
        subtext: "Velocity Builder",
        headlineAnimation: "fade",
      });
    }

    if (type === ElementType.TABLE_OF_CONTENTS) {
      Object.assign(newEl.content, {
        items: [
          { text: "Introducción", linkUrl: "#introduccion", level: 1 },
          { text: "Primera sección", linkUrl: "#primera-seccion", level: 2 },
          { text: "Segunda sección", linkUrl: "#segunda-seccion", level: 2 },
        ],
      });
    }

    if (type === ElementType.SHORTCODE) {
      Object.assign(newEl.content, { shortcode: "" });
    }

    if (type === ElementType.MENU) {
      Object.assign(newEl.content, {
        menuId: "",
        menuLocation: "",
        menuLayout: "horizontal",
        mobileBehavior: "hamburger",
        submenuStyle: "dropdown",
        megaColumns: 3,
        offcanvasPosition: "right",
        mobileBreakpoint: "768",
        menuToggleLabel: "Menu",
      });
    }

    if (type === ElementType.FORM) {
      Object.assign(newEl.content, {
        formFields: [
          { id: "f-nombre", type: "text", label: "Nombre", name: "nombre", placeholder: "Tu nombre", required: true, width: "50", step: 1 },
          { id: "f-email", type: "email", label: "Email", name: "email", placeholder: "tu@email.com", required: true, width: "50", step: 1 },
          { id: "f-telefono", type: "tel", label: "Telefono", name: "telefono", placeholder: "+34 600 000 000", width: "50", step: 1 },
          { id: "f-asunto", type: "select", label: "Asunto", name: "asunto", options: ["Consulta general", "Soporte", "Ventas"], width: "50", step: 1 },
          { id: "f-mensaje", type: "textarea", label: "Mensaje", name: "mensaje", placeholder: "Escribe tu mensaje...", required: true, width: "100", step: 2 },
        ],
        formSteps: [
          { title: "Datos de contacto", description: "Cuentanos como contactarte." },
          { title: "Tu mensaje", description: "Detalla tu consulta." },
        ],
        formSubmitLabel: "Enviar formulario",
        formSuccessMessage: "Gracias, hemos recibido tu mensaje.",
        formConfirmation: {
          enabled: false,
          subject: "Hemos recibido tu mensaje",
          message: "Gracias por contactar con {site}. Te responderemos lo antes posible.",
        },
        formPopup: { enabled: false, title: "Mensaje enviado", message: "Gracias por contactarnos." },
        formRecaptcha: true,
        formHoneypot: true,
        formMaxFileSize: 5,
      });
    }

    const insertAt = (list: PageElement[], pid?: string, idx?: number): PageElement[] => {
      if (pid) {
        return list.map((el) => {
          if (el.id === pid) {
            const children = el.children || [];
            const at = idx !== undefined ? Math.min(idx, children.length) : children.length;
            return { ...el, children: [...children.slice(0, at), newEl, ...children.slice(at)] };
          }
          if (el.children) {
            return { ...el, children: insertAt(el.children, pid, idx) };
          }
          return el;
        });
      }
      const at = idx !== undefined ? Math.min(idx, list.length) : list.length;
      return [...list.slice(0, at), newEl, ...list.slice(at)];
    };

    setElementsForActivePage((prev) => insertAt(prev, parentId, insertIndex));
    editorDispatch({ type: "SELECT_ELEMENT", element: newEl });
    doAction("velocita/element/created", newEl);
  }, [activeElements, pushHistory, setElementsForActivePage, editorDispatch, capabilities.code]);

  const handleUpdateElement = useCallback((id: string, updated: Partial<PageElement>) => {
    saveEditorBackup(useCanvasStore.getState().elements, usePagesStore.getState().activePageId);

    // Capture the previous values of every updated key from the *live* tree,
    // including nested children (the old lookup only covered two levels).
    const prevEl = findElement(useCanvasStore.getState().elements, id);
    const previous: Partial<PageElement> = {};
    if (prevEl) {
      for (const key of Object.keys(updated) as Array<keyof PageElement>) {
        (previous as Record<string, unknown>)[key as string] = prevEl[key];
      }
    }

    useHistoryStore.getState().executeCommand(new UpdateElementCommand(id, previous, updated));
    useUIStore.getState().setDirty(true);
  }, []);

  const handleDeleteElement = useCallback((id: string) => {
    saveEditorBackup(useCanvasStore.getState().elements, usePagesStore.getState().activePageId);
    pushHistory();
    setElementsForActivePage((prev) => deleteElementRecursive(prev, id));
    editorDispatch({ type: "DELETE_ELEMENT", id });
    setActiveElement(null);
  }, [pushHistory, setElementsForActivePage, editorDispatch, setActiveElement]);

  const handleDuplicateElement = useCallback((id: string) => {
    saveEditorBackup(useCanvasStore.getState().elements, usePagesStore.getState().activePageId);
    const el = findElement(useCanvasStore.getState().elements, id);
    if (!el) return;
    const clone = cloneWithNewIds(el);
    const parentId = findParentId(useCanvasStore.getState().elements, el.id);
    if (parentId) {
      const parent = findElement(useCanvasStore.getState().elements, parentId);
      if (parent) {
        const children = [...(parent.children || [])];
        const idx = children.findIndex((c) => c.id === el.id);
        children.splice(idx + 1, 0, clone);
        // `handleUpdateElement` ya registra un unico UpdateElementCommand.
        // El pushHistory previo anadia un segundo paso y hacia falta pulsar
        // undo dos veces (la segunda no cambiaba nada) tras duplicar un hijo.
        handleUpdateElement(parentId, { children });
      }
    } else {
      pushHistory();
      setElementsForActivePage((prev) => {
        const copy = [...prev];
        const idx = copy.findIndex((c) => c.id === el.id);
        if (idx === -1) return prev;
        copy.splice(idx + 1, 0, clone);
        return copy;
      });
    }
    setActiveElement(clone);
  }, [pushHistory, handleUpdateElement, setElementsForActivePage, setActiveElement]);

  const handleDeleteSelection = useCallback((idsArg?: string[]) => {
    const ids = idsArg || useSelectionStore.getState().selectedIds;
    if (!ids.length) return;
    const current = useCanvasStore.getState().elements;
    const deletable = new Set(
      ids.filter((id) => {
        const element = findElement(current, id);
        return !!element && !element.isLocked;
      }),
    );
    if (!deletable.size) return;
    saveEditorBackup(current, usePagesStore.getState().activePageId);
    pushHistory();
    setElementsForActivePage((prev) => deleteElementsRecursive(prev, deletable));
    deletable.forEach((id) => editorDispatch({ type: "DELETE_ELEMENT", id }));
    setActiveElement(null);
    editorDispatch({ type: "SET_DIRTY", dirty: true });
  }, [pushHistory, setElementsForActivePage, editorDispatch, setActiveElement]);

  const handleDuplicateSelection = useCallback(() => {
    const selection = new Set(useSelectionStore.getState().selectedIds);
    const current = useCanvasStore.getState().elements;
    let topLevel = collectTopLevelSelected(current, selection);
    if (!topLevel.length && activeElement) {
      const single = findElement(current, activeElement.id);
      if (single) topLevel = [single];
    }
    if (!topLevel.length) return;
    const ids = new Set(topLevel.map((element) => element.id));
    const clones: PageElement[] = [];
    const result = duplicateElementsRecursive(current, ids, clones);
    if (!clones.length) return;
    pushHistory();
    setElementsForActivePage(result);
    setSelectedIds(clones.map((element) => element.id), clones[0] || null);
    editorDispatch({ type: "SET_DIRTY", dirty: true });
  }, [activeElement, pushHistory, setElementsForActivePage, setSelectedIds, editorDispatch]);

  const handleMoveSelection = useCallback((direction: "up" | "down") => {
    const selection = new Set(useSelectionStore.getState().selectedIds);
    const current = useCanvasStore.getState().elements;
    const topLevel = collectTopLevelSelected(current, selection);
    if (!topLevel.length) return;
    const ids = new Set(topLevel.map((element) => element.id));
    pushHistory();
    setElementsForActivePage(moveElementsRecursive(current, ids, direction));
    editorDispatch({ type: "SET_DIRTY", dirty: true });
  }, [pushHistory, setElementsForActivePage, editorDispatch]);

  /**
   * Reparentado accesible (WCAG 2.5.7): mete el elemento en el contenedor
   * hermano anterior ("into") o lo saca un nivel ("out"). Mantiene la
   * selección, el foco y anuncia el resultado en la región aria-live.
   */
  const handleReparentSelection = useCallback((direction: "into" | "out", elementId?: string) => {
    const selection = useSelectionStore.getState();
    // Si el foco está en Estructura, ese treeitem manda: el store puede
    // conservar una selección anterior tras un drag. Después, selección
    // explícita y activeElement como fallback.
    const treeFocus = typeof document !== "undefined"
      ? document.activeElement?.closest?.("[data-treeitem-id]")?.getAttribute("data-treeitem-id") || ""
      : "";
    const id = elementId || treeFocus || selection.selectedIds[0] || selection.activeElement?.id;
    if (!id) return;
    const current = useCanvasStore.getState().elements;
    const result = reparentElement(current, id, direction);
    if (!result.moved) return;

    const focusWasInTree = typeof document !== "undefined"
      && document.activeElement instanceof Element
      && !!document.activeElement.closest(".velocita-structure-tree");

    pushHistory();
    setElementsForActivePage(result.elements);
    const moved = findElement(result.elements, id) || null;
    setSelectedIds([id], moved);
    editorDispatch({ type: "SET_DIRTY", dirty: true });

    const destination = direction === "into"
      ? findElement(result.elements, result.parentId || "")
      : findElement(result.elements, result.fromParentId || "");
    const typeLabel = destination ? destination.type.replace(/_/g, " ") : __("la raíz");
    editorDispatch({
      type: "SET_SAVE_STATUS",
      status: direction === "into"
        ? `${__("Elemento movido dentro de")} ${typeLabel}`
        : `${__("Elemento movido fuera de")} ${typeLabel}`,
    });
    window.setTimeout(() => editorDispatch({ type: "SET_SAVE_STATUS", status: null }), 2600);

    // Devuelve el foco al elemento movido (canvas o árbol de estructura).
    window.setTimeout(() => {
      const selector = focusWasInTree ? `[data-treeitem-id="${id}"]` : `[data-el-id="${id}"]`;
      document.querySelector<HTMLElement>(selector)?.focus();
    }, 60);
  }, [pushHistory, setElementsForActivePage, setSelectedIds, editorDispatch]);

  const handleCopySelection = useCallback(async () => {
    const current = useCanvasStore.getState().elements;
    const selection = new Set(useSelectionStore.getState().selectedIds);
    let elements = collectTopLevelSelected(current, selection);
    if (!elements.length && activeElement) {
      const single = findElement(current, activeElement.id);
      if (single) elements = [single];
    }
    if (!elements.length) return;
    const copied = await ClipboardEngine.copyElements(elements, pagesState.activePageId);
    if (!copied) return;
    setClipboardCount(elements.length);
    editorDispatch({ type: "SET_SAVE_STATUS", status: `${elements.length} elemento${elements.length === 1 ? "" : "s"} copiado${elements.length === 1 ? "" : "s"}` });
    setTimeout(() => editorDispatch({ type: "SET_SAVE_STATUS", status: null }), 2500);
  }, [activeElement, editorDispatch, pagesState.activePageId]);

  const handlePasteElements = useCallback(async () => {
    const pasted = await ClipboardEngine.pasteElements();
    if (!pasted.length) {
      editorDispatch({ type: "SET_SAVE_STATUS", status: "El portapapeles no contiene elementos de Velocity" });
      setTimeout(() => editorDispatch({ type: "SET_SAVE_STATUS", status: null }), 2500);
      return;
    }
    const current = useCanvasStore.getState().elements;
    const active = useSelectionStore.getState().activeElement;
    const target = active ? findElement(current, active.id) : undefined;
    const result = target && isNestableElement(target)
      ? appendChildrenRecursive(current, target.id, pasted)
      : [...current, ...pasted];

    pushHistory();
    setElementsForActivePage(result);
    setSelectedIds(pasted.map((element) => element.id), pasted[0] || null);
    setClipboardCount(ClipboardEngine.getMemoryCount());
    editorDispatch({ type: "SET_DIRTY", dirty: true });
    editorDispatch({ type: "SET_SAVE_STATUS", status: `${pasted.length} elemento${pasted.length === 1 ? "" : "s"} pegado${pasted.length === 1 ? "" : "s"}` });
    setTimeout(() => editorDispatch({ type: "SET_SAVE_STATUS", status: null }), 2500);
  }, [pushHistory, setElementsForActivePage, setSelectedIds, editorDispatch]);

  const handleSelectAll = useCallback(() => {
    const current = useCanvasStore.getState().elements;
    const ids = collectAllIds(current);
    if (!ids.length) return;
    setSelectedIds(ids, findElement(current, ids[0]) || null);
  }, [setSelectedIds]);

  const handleMoveElement = useCallback((id: string, direction: "up" | "down") => {
    pushHistory();
    function moveRecursive(list: PageElement[]): { list: PageElement[]; moved: boolean } {
      const idx = list.findIndex((el) => el.id === id);
      if (idx !== -1) {
        const copy = [...list];
        if (direction === "up" && idx > 0) {
          [copy[idx], copy[idx - 1]] = [copy[idx - 1], copy[idx]];
          return { list: copy, moved: true };
        } else if (direction === "down" && idx < copy.length - 1) {
          [copy[idx], copy[idx + 1]] = [copy[idx + 1], copy[idx]];
          return { list: copy, moved: true };
        }
        return { list, moved: false };
      }
      let moved = false;
      const updated = list.map((el) => {
        if (el.children && !moved) {
          const res = moveRecursive(el.children);
          if (res.moved) { moved = true; return { ...el, children: res.list }; }
        }
        return el;
      });
      return { list: updated, moved };
    }
    setElementsForActivePage((prev) => moveRecursive(prev).list);
  }, [pushHistory, setElementsForActivePage]);

  const handleMoveElementTo = useCallback((elementId: string, targetParentId: string | undefined, insertIndex: number) => {
    const current = useCanvasStore.getState().elements;
    const source = findElement(current, elementId);
    if (!source) return;

    // Never move an element into itself or into one of its own descendants:
    // extracting first would then lose the whole branch.
    if (targetParentId === elementId) return;
    if (targetParentId && findElement(source.children || [], targetParentId)) return;

    const sourceLocation = findElementLocation(current, elementId);
    if (!sourceLocation) return;

    // When reordering inside the same parent, the insertion index was
    // calculated before the element was removed, so shift it back by one
    // when the element currently sits before the drop position.
    const sameParent = (sourceLocation.parentId || undefined) === (targetParentId || undefined);
    const adjustedIndex = sameParent && sourceLocation.index < insertIndex
      ? Math.max(0, insertIndex - 1)
      : insertIndex;

    pushHistory();
    let extracted: PageElement | null = null;

    function extract(list: PageElement[]): PageElement[] {
      return list.reduce((acc: PageElement[], el) => {
        if (el.id === elementId) { extracted = el; return acc; }
        if (el.children) { acc.push({ ...el, children: extract(el.children) }); }
        else { acc.push(el); }
        return acc;
      }, [] as PageElement[]);
    }

    function insert(list: PageElement[]): PageElement[] {
      if (targetParentId) {
        return list.map((el) => {
          if (el.id === targetParentId) {
            const children = el.children || [];
            const at = Math.min(adjustedIndex, children.length);
            return { ...el, children: [...children.slice(0, at), extracted!, ...children.slice(at)] };
          }
          if (el.children) { return { ...el, children: insert(el.children) }; }
          return el;
        });
      }
      const at = Math.min(adjustedIndex, list.length);
      return [...list.slice(0, at), extracted!, ...list.slice(at)];
    }

    setElementsForActivePage((prev) => {
      const newList = extract(prev);
      if (!extracted) return prev; // Element not found, abort
      const result = insert(newList);
      // Safety: never allow a move that drops the whole tree.
      if (result.length === 0 && prev.length > 0) { console.error("[Velocity] handleMoveElementTo prevented data loss"); return prev; }
      saveEditorBackup(prev, usePagesStore.getState().activePageId);
      return result;
    });
    editorDispatch({ type: "SELECT_ELEMENT", element: source });
  }, [pushHistory, setElementsForActivePage, editorDispatch]);

  const handleClearAll = useCallback(() => {
    pushHistory(activeElements);
    setElementsForActivePage([]);
    editorDispatch({ type: "SELECT_ELEMENT", element: null });
  }, [activeElements, pushHistory, setElementsForActivePage, editorDispatch]);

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
    if (!capabilities.import) return;
    try {
      // Incluye la última edición aún en debounce antes de leer.
      flushEditorBackup();
      const elements = readEditorBackup(pagesState.activePageId);
      if (!elements) {
        notifyWarning(__("No hay backup guardado para esta página."));
        return;
      }
      pushHistory(activeElements);
      setElementsForActivePage(elements);
      notify(`${__("Backup restaurado con")} ${elements.length} ${__("elementos.")}`, "success");
    } catch { notifyError(__("Error al restaurar el backup.")); }
  }, [activeElements, pushHistory, setElementsForActivePage, capabilities.import, pagesState.activePageId]);

  const handleImportJson = useCallback(async () => {
    if (!capabilities.import) return;
    const raw = await promptDialog({
      title: __("Importar JSON o HTML"),
      message: __("Pega el JSON de Velocity Builder o HTML directo."),
      label: __("Contenido"),
      confirmLabel: __("Importar"),
      required: true,
    });
    if (!raw) return;
    try {
      let elements: any[];
      if (raw.trim().startsWith("<")) {
        elements = convertHtmlToVelocity(raw);
        if (!elements.length) { notifyWarning(__("No se encontraron elementos HTML válidos.")); return; }
      } else {
        elements = JSON.parse(raw);
        if (!Array.isArray(elements)) { notifyWarning(__("El JSON debe ser un array de elementos.")); return; }
      }
      function mergeDefaults(el: any) {
        el.style = { ...getDefaultStyle(), ...(el.style || {}) };
        if (!el.type || typeof el.type !== "string") el.type = "section";
        el.id = el.id || `el-${generateId()}`;
        if (el.children) el.children.forEach(mergeDefaults);
        return el;
      }
      const cleaned = elements.map(mergeDefaults);
      pushHistory(activeElements);
      setElementsForActivePage(cleaned);
      // Force ensure first element is selected so user sees the structure
      if (cleaned.length > 0) editorDispatch({ type: "SELECT_ELEMENT", element: cleaned[0] });
    } catch { notifyError(__("Formato inválido. Pega JSON o HTML.")); }
  }, [activeElements, pushHistory, setElementsForActivePage, capabilities.import, editorDispatch]);

  const handleCopyStyle = useCallback(() => {
    const el = editorState.activeElement;
    if (!el) return;
    // Copiar solo propiedades visuales: las clases, la clase local y los ids
    // no deben viajar con el estilo.
    const {
      classes: _classes,
      localClass: _localClass,
      localOverrides: _localOverrides,
      responsive: _responsive,
      hover: _hover,
      active: _active,
      focus: _focus,
      visited: _visited,
      checked: _checked,
      customClass: _customClass,
      customCss: _customCss,
      cssId: _cssId,
      htmlTag: _htmlTag,
      ...visual
    } = el.style;
    copiedStyleRef.current = visual;
  }, [editorState.activeElement]);

  const handlePasteStyle = useCallback(() => {
    const style = copiedStyleRef.current;
    const el = editorState.activeElement;
    if (style && el) {
      pushHistory(activeElements);
      handleUpdateElement(el.id, {
        style: {
          ...el.style,
          ...style,
          localOverrides: mergeLocalOverrides(el.style, style),
        },
      });
    }
  }, [editorState.activeElement, activeElements, pushHistory, handleUpdateElement]);

  // Keyboard shortcuts
  const activeElementRef = useRef(activeElement);
  activeElementRef.current = activeElement;
  const selectedIdsRef = useRef(selectedIds);
  selectedIdsRef.current = selectedIds;
  const draggingRef = useRef(false);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && (e.key === "k" || e.key === "K")) {
        e.preventDefault();
        setShowFinder((open) => !open);
        return;
      }
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || document.activeElement?.getAttribute("contenteditable") === "true") return;
      if (draggingRef.current) return; // Skip during drag operations
      const el = activeElementRef.current;
      const ids = selectedIdsRef.current;
      
      if ((e.key === "Delete" || e.key === "Backspace") && ids && ids.length > 0) {
        e.preventDefault();
        handleDeleteSelection(ids);
      }
      if (e.key === "Escape") {
        setActiveElement(null);
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a") {
        e.preventDefault();
        handleSelectAll();
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "d" && el) {
        e.preventDefault();
        if (ids.length > 1) handleDuplicateSelection();
        else handleDuplicateElement(el.id);
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "c" && !e.shiftKey) {
        e.preventDefault();
        void handleCopySelection();
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "v" && !e.shiftKey) {
        e.preventDefault();
        void handlePasteElements();
      }
      if (e.ctrlKey && e.shiftKey && (e.key === "ArrowRight" || e.key === "ArrowLeft") && ids.length > 0) {
        e.preventDefault();
        handleReparentSelection(e.key === "ArrowRight" ? "into" : "out");
      }
      if (e.altKey && e.key === "ArrowUp" && ids.length > 0) {
        e.preventDefault();
        handleMoveSelection("up");
      }
      if (e.altKey && e.key === "ArrowDown" && ids.length > 0) {
        e.preventDefault();
        handleMoveSelection("down");
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "c" && e.shiftKey) { e.preventDefault(); handleCopyStyle(); }
      if ((e.ctrlKey || e.metaKey) && e.key === "v" && e.shiftKey) { e.preventDefault(); handlePasteStyle(); }
    }
    const onDragStart = () => { draggingRef.current = true; };
    const onDragEnd = () => { draggingRef.current = false; };
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("dragstart", onDragStart);
    window.addEventListener("dragend", onDragEnd);
    return () => { window.removeEventListener("keydown", handleKeyDown); window.removeEventListener("dragstart", onDragStart); window.removeEventListener("dragend", onDragEnd); };
  }, [handleDeleteElement, handleUpdateElement, handleCopyStyle, handlePasteStyle, handleDuplicateElement, handleDeleteSelection, handleDuplicateSelection, handleCopySelection, handlePasteElements, handleMoveSelection, handleReparentSelection, handleSelectAll, setActiveElement, setShowFinder]);

  function findParentId(list: PageElement[], id: string): string | undefined {
    for (const el of list) {
      if (el.children?.some((c) => c.id === id)) return el.id;
      if (el.children) { const found = findParentId(el.children, id); if (found) return found; }
    }
    return undefined;
  }
  function findElement(list: PageElement[], id: string): PageElement | undefined {
    for (const el of list) { if (el.id === id) return el; if (el.children) { const found = findElement(el.children, id); if (found) return found; } }
    return undefined;
  }

  function findElementLocation(list: PageElement[], id: string, parentId?: string): { parentId: string | null; index: number } | null {
    const index = list.findIndex((el) => el.id === id);
    if (index !== -1) return { parentId: parentId ?? null, index };
    for (const el of list) {
      if (el.children) {
        const found = findElementLocation(el.children, id, el.id);
        if (found) return found;
      }
    }
    return null;
  }

  const handleAddSectionWithLayout = useCallback((layout: "1-col" | "2-col" | "3-col" | "4-col" | "sidebar-left" | "sidebar-right") => {
    const numCols = layout === "2-col" || layout === "sidebar-left" || layout === "sidebar-right" ? 2 : layout === "3-col" ? 3 : layout === "4-col" ? 4 : 0;
    const children: PageElement[] = [];
    for (let i = 0; i < numCols; i++) {
      children.push({
        id: `el-${generateId()}`,
        type: ElementType.SECTION,
        content: {},
        style: getDefaultStyle({
          backgroundColor: "transparent",
          paddingTop: "16px",
          paddingBottom: "16px",
          paddingLeft: "16px",
          paddingRight: "16px",
        }),
        children: [
          { id: `el-${generateId()}`, type: ElementType.HEADING, content: { text: `Columna ${i + 1}` }, style: getDefaultStyle({ fontSize: "18px", fontWeight: "800", textAlign: "center" }) },
          { id: `el-${generateId()}`, type: ElementType.PARAGRAPH, content: { text: "Haz clic aqui para anadir elementos." }, style: getDefaultStyle({ fontSize: "14px", textAlign: "center", textColor: "#64748b" }) },
        ],
      });
    }
    const newSection: PageElement = {
      id: `el-${generateId()}`,
      type: ElementType.SECTION,
      content: {},
      style: getDefaultStyle({
        columnsLayout: layout,
        backgroundColor: "#f8fafc",
        paddingTop: "48px",
        paddingBottom: "48px",
      }),
      children: children.length > 0 ? children : undefined,
    };
    pushHistory();
    setElementsForActivePage((prev) => [...prev, newSection]);
    editorDispatch({ type: "SELECT_ELEMENT", element: newSection });
  }, [pushHistory, setElementsForActivePage, editorDispatch]);

  const handleImportTemplate = useCallback((name: string) => {
    const templateName = name as TemplateName;
    const elements = getTemplate(templateName);
    if (!elements || elements.length === 0) return;
    pushHistory();
    const cloned = JSON.parse(JSON.stringify(elements)) as PageElement[];
    setElementsForActivePage((prev) => [...prev, ...cloned]);
    if (cloned[0]) setActiveElement(cloned[0]);
  }, [pushHistory, setElementsForActivePage, setActiveElement]);

  /** Inserta un kit de arranque reemplazando el contenido vacío (undo + dirty). */
  const handleUseStarterKit = useCallback((kitId: StarterKitId) => {
    const kit = getStarterKit(kitId);
    if (!kit || kit.elements.length === 0) return;
    if (kit.requires === "woocommerce" && !woocommerceActive) {
      notifyWarning(
        `${kit.name}: ${__("este kit necesita WooCommerce activo para insertar sus widgets de producto.")}`,
      );
      return;
    }
    const cloned = kit.elements.map((element) => cloneWithNewIds(element));
    pushHistory();
    setElementsForActivePage(cloned);
    const first = cloned[0] || null;
    setSelectedIds(first ? [first.id] : [], first);
    editorDispatch({ type: "SET_DIRTY", dirty: true });
    editorDispatch({
      type: "SET_SAVE_STATUS",
      status: `${__("Kit insertado")}: ${kit.name}`,
    });
    window.setTimeout(() => editorDispatch({ type: "SET_SAVE_STATUS", status: null }), 2600);
  }, [pushHistory, setElementsForActivePage, setSelectedIds, editorDispatch, woocommerceActive]);

  /** Inserta una seccion de la biblioteca al final de la pagina (undo + dirty). */
  const handleUseMarketplaceTemplate = useCallback((template: MarketplaceTemplate) => {
    if (!template || template.elements.length === 0) return;
    const cloned = template.elements.map((element) => cloneWithNewIds(element));
    pushHistory();
    setElementsForActivePage((prev) => [...prev, ...cloned]);
    const first = cloned[0] || null;
    setSelectedIds(first ? [first.id] : [], first);
    editorDispatch({ type: "SET_DIRTY", dirty: true });
    editorDispatch({
      type: "SET_SAVE_STATUS",
      status: `${__("Seccion insertada")}: ${template.name}`,
    });
    window.setTimeout(() => editorDispatch({ type: "SET_SAVE_STATUS", status: null }), 2600);
  }, [pushHistory, setElementsForActivePage, setSelectedIds, editorDispatch]);

  const activePage = pagesState.pages.find((p) => p.id === pagesState.activePageId);
  const pageLoadError = pageLoad?.status === "error" && pageLoad.pageId === pagesState.activePageId;
  const pageIsLoading = !!activePage && activePage.loaded === false && !pageLoadError;
  const componentEditingRef = useRef<{ id: string; title: string; returnPageId: string } | null>(null);
  componentEditingRef.current = componentEditing;
  const componentSaveRef = useRef<() => Promise<void>>(async () => {});
  const templateEditingRef = useRef<{ id: string; title: string; returnPageId: string } | null>(null);
  templateEditingRef.current = templateEditing;
  const templateSaveRef = useRef<() => Promise<void>>(async () => {});

  const getSelectedElements = useCallback((): PageElement[] => {
    const ids = editorState.selectedIds?.length
      ? editorState.selectedIds
      : editorState.activeElement
        ? [editorState.activeElement.id]
        : [];
    const unique = new Set(ids);
    const found: PageElement[] = [];
    const walk = (list: PageElement[]) => {
      for (const element of list) {
        if (unique.has(element.id)) found.push(element);
        if (element.children?.length) walk(element.children);
      }
    };
    walk(activeElements);
    return found;
  }, [editorState.selectedIds, editorState.activeElement, activeElements]);

  const makeComponentInstance = useCallback((componentId: string, title: string): PageElement => {
    return {
      id: `el-${generateId()}`,
      type: ElementType.COMPONENT,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      content: { componentId, componentName: title },
      style: getDefaultStyle({ ...(defaultStyles.component || {}) }),
      children: [],
    };
  }, []);

  const insertElementIntoCanvas = useCallback((element: PageElement) => {
    pushHistory(activeElements);
    const parent = editorState.activeElement;
    const canNest = parent && [ElementType.SECTION, ElementType.CONTAINER, ElementType.COMPONENT].includes(parent.type);
    if (canNest && parent) {
      const parentEl = findElement(activeElements, parent.id);
      handleUpdateElement(parent.id, { children: [...(parentEl?.children || []), element] });
    } else {
      setElementsForActivePage((prev) => [...prev, element]);
    }
    editorDispatch({ type: "SELECT_ELEMENT", element });
  }, [activeElements, editorState.activeElement, pushHistory, handleUpdateElement, setElementsForActivePage, editorDispatch]);

  const handleInsertComponent = useCallback((componentId: string) => {
    const component = useComponentsStore.getState().components.find((item) => item.id === componentId);
    if (!component) return;
    insertElementIntoCanvas(makeComponentInstance(component.id, component.title));
    setShowComponents(false);
  }, [insertElementIntoCanvas, makeComponentInstance]);

  const handleInsertGlobal = useCallback((globalId: string) => {
    const global = useGlobalsStore.getState().globals.find((item) => item.globalId === globalId);
    if (!global) return;
    const element: PageElement = JSON.parse(JSON.stringify(global.element));
    element.id = `el-${generateId()}`;
    element.globalId = globalId;
    insertElementIntoCanvas(element);
    setShowComponents(false);
  }, [insertElementIntoCanvas]);

  const replaceSelectionWithInstance = useCallback((elements: PageElement[], ids: string[], instanceFactory: () => PageElement): PageElement[] => {
    const replace = (list: PageElement[]): PageElement[] => {
      if (list.some((element) => ids.includes(element.id))) {
        const firstIndex = list.findIndex((element) => ids.includes(element.id));
        const keptBefore = list.slice(0, firstIndex).filter((element) => !ids.includes(element.id));
        const keptAfter = list.slice(firstIndex + 1).filter((element) => !ids.includes(element.id));
        return [...keptBefore, instanceFactory(), ...keptAfter];
      }
      return list.map((element) =>
        element.children?.length
          ? { ...element, children: replace(element.children) }
          : element,
      );
    };
    return replace(elements);
  }, []);

  const handleComponentCreated = useCallback((componentId: string) => {
    const component = useComponentsStore.getState().components.find((item) => item.id === componentId);
    if (!component) return;
    const selection = getSelectedElements();
    const ids = selection.map((element) => element.id);
    setShowComponents(false);
    if (!ids.length) return;
    pushHistory(activeElements);
    setElementsForActivePage((prev) =>
      replaceSelectionWithInstance(prev, ids, () => makeComponentInstance(componentId, component.title)),
    );
    setActiveElement(null);
    editorDispatch({ type: "SET_DIRTY", dirty: true });
  }, [activeElements, editorDispatch, getSelectedElements, makeComponentInstance, pushHistory, replaceSelectionWithInstance, setActiveElement, setElementsForActivePage]);

  const handleUnlinkComponent = useCallback((element: PageElement) => {
    const component = useComponentsStore.getState().components.find((item) => item.id === element.content.componentId);
    const expanded = expandComponentInstance(element, component);
    if (!expanded.length) return;
    pushHistory(activeElements);
    setElementsForActivePage((prev) => {
      const replaceNode = (list: PageElement[]): PageElement[] => {
        const index = list.findIndex((item) => item.id === element.id);
        if (index !== -1) return [...list.slice(0, index), ...expanded, ...list.slice(index + 1)];
        return list.map((item) =>
          item.children?.length ? { ...item, children: replaceNode(item.children) } : item,
        );
      };
      return replaceNode(prev);
    });
    editorDispatch({ type: "SELECT_ELEMENT", element: expanded[0] });
    editorDispatch({ type: "SET_DIRTY", dirty: true });
  }, [activeElements, editorDispatch, pushHistory, setElementsForActivePage]);

  const handleSyncGlobal = useCallback(async (globalId: string, element: PageElement) => {
    const ok = await useGlobalsStore.getState().updateGlobal(globalId, element);
    if (!ok) return false;
    const patch = (list: PageElement[]): PageElement[] =>
      list.map((item) => {
        if (item.globalId === globalId) {
          return {
            ...item,
            type: element.type,
            content: JSON.parse(JSON.stringify(element.content)),
            style: { ...item.style, ...JSON.parse(JSON.stringify(element.style)) },
          };
        }
        return item.children?.length ? { ...item, children: patch(item.children) } : item;
      });
    setElementsForActivePage((prev) => patch(prev));
    const activeId = usePagesStore.getState().activePageId;
    usePagesStore.setState((state) => ({
      pages: state.pages.map((page) =>
        page.id === activeId ? page : { ...page, elements: patch(page.elements) },
      ),
    }));
    editorDispatch({ type: "SET_DIRTY", dirty: true });
    return true;
  }, [editorDispatch, setElementsForActivePage]);

  const finishComponentEdit = useCallback(() => {
    const editing = componentEditingRef.current;
    if (!editing) return;
    pagesDispatch({ type: "SET_ACTIVE_PAGE", pageId: editing.returnPageId });
    usePagesStore.getState().deletePage(`component-${editing.id}`);
    setComponentEditing(null);
    setActiveElement(null);
    useHistoryStore.getState().clearHistory();
    editorDispatch({ type: "SET_DIRTY", dirty: false });
  }, [editorDispatch, pagesDispatch, setActiveElement]);

  const saveComponentEdits = useCallback(async () => {
    const editing = componentEditingRef.current;
    if (!editing) return;
    const ok = await useComponentsStore.getState().updateComponent(editing.id, {
      elements: useCanvasStore.getState().elements,
    });
    if (!ok) {
      notifyError("No se pudo guardar el componente. Revisa tus permisos o la conexion.");
      return;
    }
    finishComponentEdit();
  }, [finishComponentEdit]);

  componentSaveRef.current = saveComponentEdits;

  const startComponentEdit = useCallback((componentId: string) => {
    if (componentEditingRef.current) return;
    const component = useComponentsStore.getState().components.find((item) => item.id === componentId);
    if (!component) return;
    const pseudoPage: Page = {
      id: `component-${component.id}`,
      title: `Componente: ${component.title}`,
      slug: `component-${component.id}`,
      status: "draft",
      type: "component",
      elements: JSON.parse(JSON.stringify(component.elements)),
      permalink: "",
      layout: "default",
    };
    const returnPageId = pagesState.activePageId;
    pagesDispatch({ type: "ADD_PAGE", page: pseudoPage });
    setComponentEditing({ id: component.id, title: component.title, returnPageId });
    setActiveElement(null);
    setShowComponents(false);
  }, [pagesDispatch, pagesState.activePageId, setActiveElement]);

  const makeTemplateInstance = useCallback((template: SavedTemplate): PageElement => ({
    id: `el-${generateId()}`,
    type: ElementType.TEMPLATE,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    content: { templateId: template.id, templateName: template.name },
    style: getDefaultStyle({ ...(defaultStyles.template || {}) }),
    children: [],
  }), []);

  const handleInsertLinkedTemplate = useCallback((template: SavedTemplate) => {
    insertElementIntoCanvas(makeTemplateInstance(template));
  }, [insertElementIntoCanvas, makeTemplateInstance]);

  const finishTemplateEdit = useCallback(() => {
    const editing = templateEditingRef.current;
    if (!editing) return;
    pagesDispatch({ type: "SET_ACTIVE_PAGE", pageId: editing.returnPageId });
    usePagesStore.getState().deletePage(`template-${editing.id}`);
    setTemplateEditing(null);
    setActiveElement(null);
    useHistoryStore.getState().clearHistory();
    editorDispatch({ type: "SET_DIRTY", dirty: false });
  }, [editorDispatch, pagesDispatch, setActiveElement]);

  const saveTemplateEdits = useCallback(async () => {
    const editing = templateEditingRef.current;
    if (!editing) return;
    const ok = await useTemplatesStore.getState().updateTemplate(editing.id, {
      elements: useCanvasStore.getState().elements,
    });
    if (!ok) {
      notifyError("No se pudo guardar la plantilla. Revisa tus permisos o la conexion.");
      return;
    }
    finishTemplateEdit();
  }, [finishTemplateEdit]);

  templateSaveRef.current = saveTemplateEdits;

  const startTemplateEdit = useCallback((templateId: string) => {
    if (templateEditingRef.current || componentEditingRef.current) return;
    const template = useTemplatesStore.getState().templates.find((item) => item.id === templateId);
    if (!template) return;
    const pseudoPage: Page = {
      id: `template-${template.id}`,
      title: `Plantilla: ${template.name}`,
      slug: `template-${template.id}`,
      status: "draft",
      type: "template",
      elements: JSON.parse(JSON.stringify(template.elements)),
      permalink: "",
      layout: "default",
    };
    const returnPageId = pagesState.activePageId;
    pagesDispatch({ type: "ADD_PAGE", page: pseudoPage });
    setTemplateEditing({ id: template.id, title: template.name, returnPageId });
    setActiveElement(null);
    setShowTemplates(false);
  }, [pagesDispatch, pagesState.activePageId, setActiveElement]);

  const handleExportKit = useCallback(async () => {
    if (!capabilities.export) return;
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
  }, [pagesState.pages, capabilities.export]);

  const handleImportKit = useCallback(async (file: File) => {
    if (!capabilities.import) return;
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
          const imported = data.data.components.map((component: any) => ({
            ...component,
            elements: normalizeImportedElements(component.elements),
          }));
          useComponentsStore.getState().replaceComponents([...imported, ...existing]);
        }
        if (Array.isArray(data.data.templates)) {
          const existing = useTemplatesStore.getState().templates;
          const imported = data.data.templates.map((template: any) => ({
            ...template,
            elements: normalizeImportedElements(template.elements),
          }));
          useTemplatesStore.getState().replaceTemplates([...imported, ...existing]);
        }
        const importedPages: Page[] = (data.data.pages || []).map((page: any) => ({
          id: String(page.id),
          title: page.title || "Página importada",
          slug: page.slug || "",
          status: page.status || "draft",
          type: "page",
          elements: normalizeImportedElements(page.elements),
          permalink: page.permalink || "",
          layout: page.layout || "default",
          hideTitle: !!page.hideTitle,
          pageTemplate: page.pageTemplate || "default",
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
        const imported = parsed.components.map((component: any) => ({
          ...component,
          elements: normalizeImportedElements(component.elements),
        }));
        useComponentsStore.getState().replaceComponents([...imported, ...useComponentsStore.getState().components]);
      }
      if (Array.isArray(parsed.templates)) {
        const imported = parsed.templates.map((template: any) => ({
          ...template,
          elements: normalizeImportedElements(template.elements),
        }));
        useTemplatesStore.getState().replaceTemplates([...imported, ...useTemplatesStore.getState().templates]);
      }
      const importedPages: Page[] = (parsed.pages || []).map((page: any, index: number) => ({
        id: `page-import-${Date.now().toString(36)}-${index}`,
        title: page.title || `Página importada ${index + 1}`,
        slug: page.slug || `import-${index + 1}`,
        status: page.status || "draft",
        type: "page",
        elements: normalizeImportedElements(page.elements),
        permalink: "",
        layout: page.layout || "default",
        hideTitle: !!page.hideTitle,
        pageTemplate: page.pageTemplate || "default",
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
  }, [pagesDispatch, capabilities.import, persistPages]);

  const pageTemplates = useMemo<Record<string, string>>(
    () => (typeof window !== "undefined" && (window as any).velocita_wp_config?.page_templates) || {},
    []
  );

  const handlePageSettingsChange = useCallback((updates: Partial<Page>) => {
    if (!activePage || activePage.loaded === false) return;
    pagesDispatch({ type: "UPDATE_PAGE", pageId: activePage.id, updates });
    editorDispatch({ type: "SET_DIRTY", dirty: true });
  }, [activePage, pagesDispatch, editorDispatch]);

  const handleSelectPage = useCallback((pageId: string) => {
    if (!pagesState.pages.some((p) => p.id === pageId)) return;
    pagesDispatch({ type: "SET_ACTIVE_PAGE", pageId });
    setActiveElement(null);
    useHistoryStore.getState().clearHistory();
    editorDispatch({ type: "SET_DIRTY", dirty: false });
    syncEditorPageUrl(pageId);
    setShowPages(false);
    setShowPageSettings(false);
  }, [pagesState.pages, pagesDispatch, setActiveElement, editorDispatch]);

  const handleCreatePage = useCallback(async (data: { title: string; slug: string; status: PageStatus; type?: string }) => {
    const id = `page-${generateId()}`;
    const newPage: Page = {
      id,
      title: data.title,
      slug: data.slug,
      status: data.status,
      type: data.type || "page",
      elements: [],
      permalink: "",
      layout: "default",
      hideTitle: false,
      pageTemplate: "default",
      featuredImageId: 0,
      featuredImageUrl: "",
      loaded: true,
      ...(data.type === "velocita_popup" ? { popup_enabled: false } : {}),
    };
    pagesDispatch({ type: "ADD_PAGE", page: newPage });
    setActiveElement(null);
    useHistoryStore.getState().clearHistory();
    editorDispatch({ type: "SET_DIRTY", dirty: true });
    syncEditorPageUrl(undefined);
    setShowPages(false);
  }, [pagesDispatch, setActiveElement, editorDispatch]);

  const handleDuplicatePage = useCallback(async (pageId: string) => {
    const source = pagesState.pages.find((p) => p.id === pageId);
    if (!source) throw new Error("La pagina original no existe.");

    const isLocalPage = !isWP || pageId.startsWith("page-") || pageId === "default-home";

    if (isLocalPage) {
      const copy: Page = {
        ...source,
        id: `page-${generateId()}`,
        title: `${source.title || "Pagina"} (copia)`,
        slug: source.slug ? `${source.slug}-copia` : "pagina-copia",
        status: "draft",
        elements: (source.elements || []).map(cloneWithNewIds),
        permalink: "",
        loaded: true,
      };
      pagesDispatch({ type: "ADD_PAGE", page: copy });
      setActiveElement(null);
      useHistoryStore.getState().clearHistory();
      editorDispatch({ type: "SET_DIRTY", dirty: true });
      syncEditorPageUrl(undefined);
      setShowPages(false);
      return;
    }

    const wpConfig = (window as any).velocita_wp_config;
    if (!wpConfig?.ajax_url) throw new Error("WordPress no esta disponible.");

    const formData = new FormData();
    formData.append("action", "velocita_duplicate_page");
    formData.append("nonce", wpConfig.nonce);
    formData.append("post_id", pageId);

    const response = await fetch(wpConfig.ajax_url, { method: "POST", body: formData });
    const data = await response.json();
    if (!data.success || !data.data?.page) {
      throw new Error(data.data?.message || "No se pudo duplicar la pagina.");
    }

    const copy = data.data.page as Page;
    const hasElements = Array.isArray(copy.elements);
    pagesDispatch({
      type: "ADD_PAGE",
      page: { ...copy, elements: hasElements ? copy.elements : [], loaded: hasElements },
    });
    setActiveElement(null);
    useHistoryStore.getState().clearHistory();
    editorDispatch({ type: "SET_DIRTY", dirty: true });
    syncEditorPageUrl(copy.id);
    setShowPages(false);
  }, [pagesState.pages, pagesDispatch, setActiveElement, editorDispatch, isWP]);

  const handleTrashPage = useCallback(async (pageId: string) => {
    const source = pagesState.pages.find((p) => p.id === pageId);
    if (!source) throw new Error("La pagina no existe.");

    const isLocalPage = !isWP || pageId.startsWith("page-") || pageId === "default-home";

    if (!isLocalPage) {
      const wpConfig = (window as any).velocita_wp_config;
      if (!wpConfig?.ajax_url) throw new Error("WordPress no esta disponible.");

      const formData = new FormData();
      formData.append("action", "velocita_delete_page");
      formData.append("nonce", wpConfig.nonce);
      formData.append("post_id", pageId);

      const response = await fetch(wpConfig.ajax_url, { method: "POST", body: formData });
      const data = await response.json();
      if (!data.success) {
        throw new Error(data.data?.message || "No se pudo enviar la pagina a la papelera.");
      }
    }

    const wasActive = pageId === pagesState.activePageId;
    pagesDispatch({ type: "DELETE_PAGE", pageId });
    if (wasActive) {
      setActiveElement(null);
      useHistoryStore.getState().clearHistory();
      setShowPageSettings(false);
      syncEditorPageUrl(usePagesStore.getState().activePageId);
    }
  }, [pagesState.pages, pagesState.activePageId, pagesDispatch, setActiveElement, isWP]);

  // PageManager: busqueda/paginacion contra el servidor. Los summaries que
  // devuelve se fusionan en el store (sin pisar paginas locales ni detalles
  // ya cargados) para poder abrirlos desde el modal.
  const handleSearchPages = useCallback(async (params: PageQueryParams): Promise<PageQueryResult> => {
    const wpConfig = (window as any).velocita_wp_config;
    if (!wpConfig?.ajax_url) {
      return {
        pages: [],
        total: 0,
        pagesTotal: 1,
        paged: params.paged,
        perPage: params.perPage,
      };
    }

    const formData = new FormData();
    formData.append("action", "velocita_list_pages");
    formData.append("nonce", wpConfig.nonce);
    formData.append("paged", String(params.paged));
    formData.append("per_page", String(params.perPage));
    formData.append("search", params.search);
    formData.append("type", params.type);

    const response = await fetch(wpConfig.ajax_url, { method: "POST", body: formData });
    if (!response.ok) throw new Error(`El servidor respondio ${response.status}.`);
    const data = await response.json();
    if (!data?.success) {
      throw new Error(data?.data?.message || "No se pudo consultar las paginas.");
    }

    const payload = data.data || {};
    const incoming = (Array.isArray(payload.pages) ? payload.pages : [])
      .map(summaryToPage)
      .filter((page: Page) => page.id);
    const store = usePagesStore.getState();
    const existingIds = new Set(store.pages.map((page) => page.id));
    const additions = incoming.filter((page: Page) => !existingIds.has(page.id));
    if (additions.length) {
      usePagesStore.getState().setPages([...usePagesStore.getState().pages, ...additions]);
    }

    return {
      pages: incoming,
      total: Number(payload.total) || incoming.length,
      pagesTotal: Number(payload.pages_total) || 1,
      paged: Number(payload.paged) || params.paged,
      perPage: Number(payload.per_page) || params.perPage,
    };
  }, []);

  const finderCommands = useMemo<FinderCommand[]>(() => {
    const commands: FinderCommand[] = [];
    const typeLabels: Record<string, string> = {
      page: "Página",
      post: "Entrada",
      velocita_layout: "Plantilla de tema",
      velocita_loop_item: "Loop Item",
      velocita_popup: "Popup",
    };

    pagesState.pages.forEach((page) => {
      const pageType = page.type || "page";
      const category: FinderCommand["category"] =
        pageType === "post" ? "post" : ["velocita_layout", "velocita_loop_item", "velocita_popup"].includes(pageType) ? "template" : "page";
      commands.push({
        id: `page:${page.id}`,
        title: page.title || page.slug || "Página sin título",
        description: `${typeLabels[pageType] || pageType} · ${page.status}${page.slug ? ` · /${page.slug}` : ""}`,
        category,
        keywords: [page.slug, page.id, pageType, page.status, "pagina", "página", "abrir"],
        run: () => handleSelectPage(page.id),
      });
    });

    savedTemplates.forEach((template) => {
      commands.push({
        id: `template:${template.id}`,
        title: template.name,
        description: `Plantilla guardada${template.category ? ` · ${template.category}` : ""}`,
        category: "template",
        keywords: [template.kind || "", template.category || "", template.description || "", ...(template.tags || []), "plantilla", "template"],
        run: () => setShowTemplates(true),
      });
    });

    ComponentRegistry.getAll().forEach((widget) => {
      if (!isWidgetVisibleForPalette(String(widget.type), disabledWidgets, hiddenWidgetRoles, currentWidgetRoles)) return;
      if (widget.requires === "code" && !capabilities.code) return;
      if (widget.requires === "woocommerce" && !woocommerceActive) return;
      const title = widget.name || widget.label || String(widget.type);
      commands.push({
        id: `widget:${widget.type}`,
        title,
        description: `Insertar widget · ${widget.group || "General"}${widget.desc ? ` · ${widget.desc}` : ""}`,
        category: "widget",
        keywords: [String(widget.type), widget.label || "", widget.group || "", widget.desc || "", "widget", "bloque", "insertar"],
        run: () => handleAddElement(widget.type as ElementType),
      });
    });

    const settings: Array<Omit<FinderCommand, "category">> = [
      {
        id: "setting:page",
        title: "Ajustes de la página",
        description: "Título, slug, layout, plantilla y página destacada",
        keywords: ["pagina", "página", "slug", "layout", "canvas", "ancho completo", "page settings"],
        run: () => setShowPageSettings(true),
      },
      {
        id: "setting:pages",
        title: "Gestionar páginas y popups",
        description: "Crear, duplicar, buscar o abrir páginas, entradas y plantillas",
        keywords: ["paginas", "páginas", "manager", "popups", "nuevo", "crear", "loop items"],
        run: () => setShowPages(true),
      },
      {
        id: "setting:site",
        title: "Ajustes del sitio",
        description: "Identidad, tipografía, colores, breakpoints y CSS global",
        keywords: ["sitio", "site", "branding", "colores", "tipografia", "tipografía", "css global", "breakpoints"],
        run: () => setShowSiteSettings(true),
      },
      {
        id: "setting:design",
        title: "Diseño global",
        description: "Estilos globales, tipografía y tokens del tema",
        keywords: ["diseno", "diseño", "global", "theme style", "estilos", "tokens"],
        run: () => setShowGlobalDesign(true),
      },
      {
        id: "setting:classes",
        title: "Clases globales",
        description: "Administrar clases reutilizables y sus estilos",
        keywords: ["clases", "classes", "css", "global class"],
        run: () => setShowClasses(true),
      },
      {
        id: "setting:variables",
        title: "Variables globales",
        description: "Variables CSS --vb-* reutilizables",
        keywords: ["variables", "css", "tokens", "--vb"],
        run: () => setShowVariables(true),
      },
      {
        id: "setting:components",
        title: "Componentes y widgets globales",
        description: "Editar componentes reutilizables y widgets globales",
        keywords: ["componentes", "component", "widgets globales", "global widget", "reutilizable"],
        run: () => setShowComponents(true),
      },
      {
        id: "setting:element-manager",
        title: "Gestor de elementos",
        description: "Activar u ocultar widgets por sitio y rol",
        keywords: ["widgets", "elementos", "catalogo", "catálogo", "paleta", "activar", "desactivar", "roles"],
        run: () => setShowElementManager(true),
      },
      {
        id: "setting:design-kit",
        title: "Design kit",
        description: "Exportar o importar tokens, clases y variables con vista previa",
        keywords: ["design kit", "kit", "design system", "tokens", "clases", "variables", "exportar", "importar", "migrar"],
        run: () => setShowDesignKit(true),
      },
      {
        id: "setting:templates",
        title: "Biblioteca de plantillas",
        description: "Plantillas guardadas, secciones y kits",
        keywords: ["plantillas", "templates", "library", "kit", "secciones"],
        run: () => setShowTemplates(true),
      },
      {
        id: "setting:conditions",
        title: "Condiciones de plantilla",
        description: "Dónde se muestra la plantilla del Theme Builder",
        keywords: ["condiciones", "conditions", "display", "theme builder", "archivo", "single"],
        run: () => setShowConditions(true),
      },
      {
        id: "setting:popup",
        title: "Disparadores y targeting de popup",
        description: "URL, dispositivo, usuario, fechas y frecuencia",
        keywords: ["popup", "disparadores", "triggers", "targeting", "url", "dispositivo"],
        run: () => setShowPopupTriggers(true),
      },
      {
        id: "setting:revisions",
        title: "Historial de revisiones",
        description: "Restaurar una versión anterior de la página",
        keywords: ["revisiones", "revisions", "historial", "restaurar", "backup"],
        run: () => setShowRevisions(true),
      },
      {
        id: "setting:structure",
        title: "Panel de estructura",
        description: "Ver el árbol de elementos de la página",
        keywords: ["estructura", "structure", "arbol", "elementos"],
        run: () => setShowStructure(true),
      },
    ];

    settings.forEach((setting) => {
      const designSettings = ["setting:site", "setting:design", "setting:classes", "setting:variables", "setting:element-manager"];
      const templateSettings = ["setting:components", "setting:templates", "setting:conditions"];
      if (designSettings.includes(setting.id) && !capabilities.design) return;
      if (setting.id === "setting:element-manager" && !widgetVisibilityConfigured) return;
      if (setting.id === "setting:design-kit" && !capabilities.design) return;
      if (setting.id === "setting:design-kit" && !capabilities.export && !capabilities.import) return;
      if (templateSettings.includes(setting.id) && !capabilities.templates) return;
      if (setting.id === "setting:revisions" && !capabilities.import) return;
      commands.push({ ...setting, category: "setting" });
    });

    const actions: Array<Omit<FinderCommand, "category">> = [
      {
        id: "action:save",
        title: "Guardar y publicar página",
        description: "Guardar los cambios en WordPress",
        keywords: ["guardar", "publicar", "save", "publish", "actualizar"],
        shortcut: "Ctrl S",
        run: handleSavePage,
      },
      {
        id: "action:undo",
        title: "Deshacer",
        description: "Revertir la última acción",
        keywords: ["deshacer", "undo"],
        shortcut: "Ctrl Z",
        run: undo,
      },
      {
        id: "action:redo",
        title: "Rehacer",
        description: "Volver a aplicar la última acción",
        keywords: ["rehacer", "redo"],
        shortcut: "Ctrl Y",
        run: redo,
      },
      {
        id: "action:reparent-into",
        title: "Mover dentro del contenedor anterior",
        description: "Meter el elemento seleccionado en el contenedor hermano anterior",
        keywords: ["mover", "dentro", "contenedor", "anidar", "reparent", "ctrl", "shift"],
        shortcut: "Ctrl Mayús →",
        run: () => handleReparentSelection("into"),
      },
      {
        id: "action:reparent-out",
        title: "Mover fuera al siguiente contenedor",
        description: "Sacar el elemento seleccionado un nivel y colocarlo tras su contenedor",
        keywords: ["mover", "fuera", "contenedor", "desanidar", "reparent", "ctrl", "shift"],
        shortcut: "Ctrl Mayús ←",
        run: () => handleReparentSelection("out"),
      },
      {
        id: "action:regenerate-css",
        title: "Regenerar CSS",
        description: "Reconstruir el CSS generado de la página",
        keywords: ["css", "regenerar", "cache", "rendimiento"],
        run: handleRegenerateCSS,
      },
      {
        id: "action:import-json",
        title: "Importar JSON / Kit",
        description: "Importar una página, plantilla o kit completo",
        keywords: ["importar", "json", "kit", "migrar"],
        run: handleImportJson,
      },
      {
        id: "action:restore",
        title: "Restaurar backup",
        description: "Abrir las copias de seguridad",
        keywords: ["restaurar", "backup", "copia", "seguridad"],
        run: handleRestoreBackup,
      },
      {
        id: "action:view-desktop",
        title: "Vista escritorio",
        description: "Cambiar el canvas a escritorio",
        keywords: ["vista", "escritorio", "desktop", "responsive"],
        run: () => editorDispatch({ type: "SET_DEVICE", device: "desktop" }),
      },
      {
        id: "action:view-tablet",
        title: "Vista tablet",
        description: "Cambiar el canvas a tablet",
        keywords: ["vista", "tablet", "responsive"],
        run: () => editorDispatch({ type: "SET_DEVICE", device: "tablet" }),
      },
      {
        id: "action:view-mobile",
        title: "Vista móvil",
        description: "Cambiar el canvas a móvil",
        keywords: ["vista", "movil", "móvil", "mobile", "responsive"],
        run: () => editorDispatch({ type: "SET_DEVICE", device: "mobile" }),
      },
    ];

    actions.forEach((action) => {
      if (action.id === "action:import-json" && !capabilities.import) return;
      if (action.id === "action:restore" && !capabilities.import) return;
      if (action.id === "action:regenerate-css" && !capabilities.design) return;
      commands.push({ ...action, category: "action" });
    });
    return commands;
  }, [
    pagesState.pages,
    savedTemplates,
    handleSelectPage,
    handleAddElement,
    handleSavePage,
    undo,
    redo,
    handleRegenerateCSS,
    handleImportJson,
    handleRestoreBackup,
    handleReparentSelection,
    editorDispatch,
    capabilities,
    disabledWidgets,
    hiddenWidgetRoles,
    currentWidgetRoles,
    widgetVisibilityConfigured,
    woocommerceActive,
  ]);

  useEffect(() => {
    finderRegistry.setCommands(finderCommands);
  }, [finderCommands]);

  const TEMPLATE_LABELS: Record<string, string> = {
    header: 'Cabecera', footer: 'Pie de pagina', single: 'Entrada individual',
    archive: 'Archivo', '404': 'Pagina 404', single_product: 'Producto individual',
    shop: 'Tienda WooCommerce', cart: 'Carrito', checkout: 'Checkout', account: 'Mi cuenta',
  };

  return (
    <div
      className="vbe-shell h-screen flex flex-col bg-slate-50 font-sans text-slate-900 overflow-hidden relative"
      id="app-root"
      dir={editorDirection}
      data-vbe-dir={editorDirection}
    >
      {editorState.saveStatus && (
        <div
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className="vbe-save-toast absolute top-14 left-1/2 -translate-x-1/2 bg-slate-900 text-white text-xs px-4 py-2 rounded-lg z-50 shadow-lg"
        >
          {editorState.saveStatus}
        </div>
      )}
      
      {/* Handlers for Export */}
      {(() => {
        // We'll define inline functions for export since we need PageSerializer
        const handleExportJSON = async () => {
           if (!capabilities.export) return;
           const { PageSerializer } = await import('./core/serializer/PageSerializer');
           const json = PageSerializer.toJSON(activeElements);
           const blob = new Blob([json], { type: 'application/json' });
           const url = URL.createObjectURL(blob);
           const a = document.createElement('a');
           a.href = url;
           a.download = 'velocita-page.json';
           a.click();
           URL.revokeObjectURL(url);
        };
        const handleExportHTML = async () => {
           if (!capabilities.export) return;
           const { PageSerializer } = await import('./core/serializer/PageSerializer');
           const html = PageSerializer.toHTML(activeElements);
           const blob = new Blob([html], { type: 'text/html' });
           const url = URL.createObjectURL(blob);
           const a = document.createElement('a');
           a.href = url;
           a.download = 'velocita-page.html';
           a.click();
           URL.revokeObjectURL(url);
        };
        
        return (
          <Header onSavePage={handleSavePage} isSaving={editorState.isSaving}
            isTemplate={activePage?.type === 'velocita_layout'}
            templateType={activePage?.template_type}
            templateLabel={activePage?.template_type ? TEMPLATE_LABELS[activePage.template_type] : undefined}
            isPopupPage={activePage?.type === 'velocita_popup'}
            onConfigurePopup={() => setShowPopupTriggers(true)}
            onOpenFinder={() => setShowFinder(true)}
            onOpenElementManager={
              capabilities.design && widgetVisibilityConfigured
                ? () => setShowElementManager(true)
                : undefined
            }
            onToggleDesignKit={
              capabilities.design && (capabilities.export || capabilities.import)
                ? () => setShowDesignKit((p) => !p)
                : undefined
            }
            showDesignKit={capabilities.design && showDesignKit}
            onToggleStructure={() => setShowStructure((p) => !p)}
            showStructure={showStructure}
            onToggleDesign={capabilities.design ? () => setShowGlobalDesign((p) => !p) : undefined}
            showDesign={capabilities.design ? showGlobalDesign : false}
            onToggleClasses={capabilities.design ? () => setShowClasses((p) => !p) : undefined}
            showClasses={capabilities.design ? showClasses : false}
            onToggleVariables={capabilities.design ? () => setShowVariables((p) => !p) : undefined}
            showVariables={capabilities.design ? showVariables : false}
            onToggleComponents={capabilities.templates ? () => setShowComponents((p) => !p) : undefined}
            showComponents={capabilities.templates ? showComponents : false}
            onToggleSiteSettings={capabilities.design ? () => setShowSiteSettings((p) => !p) : undefined}
            showSiteSettings={capabilities.design ? showSiteSettings : false}
            previewContext={previewContext}
            onPreviewContextChange={
              activePage?.type === "velocita_layout"
                ? (context) => useUIStore.getState().setPreviewContext(context)
                : undefined
            }
            onToggleTemplates={capabilities.templates ? () => setShowTemplates((p) => !p) : undefined}
            showTemplates={capabilities.templates ? showTemplates : false}
            onOpenMarketplace={capabilities.templates ? () => setShowMarketplace(true) : undefined}
            onToggleConditions={capabilities.templates ? () => setShowConditions((p) => !p) : undefined}
            showConditions={capabilities.templates ? showConditions : false}
            autoSaveState={autoSaveState}
            autoSaveAt={autoSaveAt}
            isDirty={editorState.isDirty}
            onRegenerateCSS={capabilities.design ? handleRegenerateCSS : undefined}
            onRestore={capabilities.import ? () => setShowRevisions(true) : undefined}
            onImportJson={capabilities.import ? handleImportJson : undefined}
            onExportHTML={capabilities.export ? handleExportHTML : undefined}
            onExportJSON={capabilities.export ? handleExportJSON : undefined}
            canUndo={canUndo}
            canRedo={canRedo}
            onUndo={undo}

            onRedo={redo}
            device={editorState.device}
            onDeviceChange={(d) => editorDispatch({ type: "SET_DEVICE", device: d })}
            onTogglePageSettings={() => setShowPageSettings((p) => !p)}
            showPageSettings={showPageSettings}
            onTogglePages={() => setShowPages((p) => !p)}
            showPages={showPages}
            pageTitle={activePage?.title}
            pageStatus={activePage?.status}
            previewUrl={
              activePage?.status === "publish" &&
              !(activePage.id.startsWith("page-") || activePage.id === "default-home")
                ? activePage?.permalink
                : undefined
            }
            isNewPage={isWP && !!activePage && (activePage.id.startsWith("page-") || activePage.id === "default-home")}
          />
        );
      })()}

      {componentEditing && (
        <div className="flex items-center justify-between gap-3 border-b border-amber-200 bg-amber-50 px-4 py-2 text-[11px] text-amber-900">
          <div className="flex items-center gap-2">
            <span className="rounded bg-amber-200 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider">
              {__("Editando componente")}
            </span>
            <strong>{componentEditing.title}</strong>
            <span className="text-amber-800/70">
              {__("Los cambios se aplican a todas las instancias al guardar.")}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => void saveComponentEdits()}
              className="rounded-lg bg-amber-600 px-3 py-1 text-[10px] font-semibold text-white hover:bg-amber-700"
            >
              {__("Guardar componente")}
            </button>
            <button
              type="button"
              onClick={finishComponentEdit}
              className="rounded-lg border border-amber-300 px-3 py-1 text-[10px] font-semibold text-amber-800 hover:bg-amber-100"
            >
              {__("Salir sin guardar")}
            </button>
          </div>
        </div>
      )}

      {templateEditing && (
        <div className="flex items-center justify-between gap-3 border-b border-sky-200 bg-sky-50 px-4 py-2 text-[11px] text-sky-900">
          <div className="flex items-center gap-2">
            <span className="rounded bg-sky-200 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider">
              {__("Editando plantilla")}
            </span>
            <strong>{templateEditing.title}</strong>
            <span className="text-sky-800/70">
              {__("Las plantillas enlazadas se actualizan al guardar.")}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => void saveTemplateEdits()}
              className="rounded-lg bg-sky-600 px-3 py-1 text-[10px] font-semibold text-white hover:bg-sky-700"
            >
              {__("Guardar plantilla")}
            </button>
            <button
              type="button"
              onClick={finishTemplateEdit}
              className="rounded-lg border border-sky-300 px-3 py-1 text-[10px] font-semibold text-sky-800 hover:bg-sky-100"
            >
              {__("Salir sin guardar")}
            </button>
          </div>
        </div>
      )}

      <div className="vbe-workspace flex-1 flex overflow-hidden relative">
        <Sidebar
          onAddElement={handleAddElement}
          activeElement={editorState.activeElement}
          onUpdateElement={handleUpdateElement}
          onUpdateContent={handleUpdateElement}
          onDeleteElement={handleDeleteElement}
          onMoveElement={handleMoveElement}
          onDuplicateElement={handleDuplicateElement}
          onImportTemplate={handleImportTemplate}
          onConfigurePopup={() => setShowPopupTriggers(true)}
          onManageClasses={() => setShowClasses(true)}
          onManageVariables={() => setShowVariables(true)}
          onInsertComponent={handleInsertComponent}
          onInsertGlobal={handleInsertGlobal}
          onEditComponent={startComponentEdit}
          onUnlinkComponent={handleUnlinkComponent}
          onSyncGlobal={handleSyncGlobal}
          device={editorState.device || "desktop"}
          onDeleteSelection={() => handleDeleteSelection()}
          onDuplicateSelection={handleDuplicateSelection}
          onMoveSelection={handleMoveSelection}
          onCopySelection={handleCopySelection}
          onPasteElements={handlePasteElements}
          canPasteElements={clipboardCount > 0}
          onOpenElementManager={
            capabilities.design && widgetVisibilityConfigured
              ? () => setShowElementManager(true)
              : undefined
          }
        />
          <div
            className="flex-1 overflow-auto bg-slate-100 flex justify-center relative p-4 lg:p-8"
            id="velocita-canvas-container"
            title={__("Ctrl+Mayús+→ mover dentro del contenedor anterior · Ctrl+Mayús+← mover fuera al siguiente contenedor")}
          >
          {(() => {
            return (
              <style
                dangerouslySetInnerHTML={{
                  __html: canvasCss,
                }}
              />
            );
          })()}
          <Canvas
            elements={activeElements}
            activeElement={activeElement}
            selectedIds={selectedIds}
            onSelectElement={(el, multi) => setActiveElement(el, multi)}
            onUpdateElement={handleUpdateElement}
            onDeleteElement={handleDeleteElement}
            onDuplicateElement={handleDuplicateElement}
            onMoveElement={handleMoveElement}
            onMoveElementTo={handleMoveElementTo}
            onAddElement={handleAddElement}
            device={editorState.device || 'desktop'}
            onClearAll={handleClearAll}
            wpMetaSimulation={{ site_title: "Velocity Web Core", post_title: "Guia de WordPress de Alto Rendimiento", post_author: "Velocity Core Developer", post_date: "18 de Julio de 2026", post_excerpt: "Descubre como optimizar tu sitio WordPress al maximo rendimiento.", post_featured_image: "https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=600", post_categories: "Rendimiento, WordPress", site_tagline: "Velocidad Extrema sin Sacrificar Diseno", custom_meta: "Optimizacion: 99.8%", acf_text: "Valor de ACF personalizado", acf_image: "https://images.unsplash.com/photo-1486312338219-ce68d2c6f44d?w=400", acf_url: "https://ejemplo.com/landing", woo_price: "$49.99", woo_title: "Producto Premium" }}
            onAddSectionWithLayout={handleAddSectionWithLayout}
            onCopyStyle={handleCopyStyle}
            onPasteStyle={handlePasteStyle}
            hasCopiedStyle={copiedStyleRef.current !== null}
            onReparent={handleReparentSelection}
            starterKits={activeElements.length === 0 ? (
              <StarterKits
                onUseKit={handleUseStarterKit}
                onOpenMarketplace={capabilities.templates ? () => setShowMarketplace(true) : undefined}
                woocommerceActive={woocommerceActive}
              />
            ) : undefined}
          />
          {showStructure && (
            <StructurePanel
              elements={activeElements}
              onClose={() => setShowStructure(false)}
              onSelectElement={(el, multi) => setActiveElement(el, multi)}
              onDeleteElement={handleDeleteElement}
              onMoveElementTo={handleMoveElementTo}
              onUpdateElement={handleUpdateElement}
              selectedIds={selectedIds}
            />
          )}
        </div>
        {(pageIsLoading || pageLoadError) && (
          <div className="absolute inset-0 z-40 flex items-center justify-center bg-slate-50/95 p-6">
            {pageIsLoading ? (
              <div role="status" aria-live="polite" className="flex flex-col items-center gap-3 text-center">
                <div className="h-7 w-7 animate-spin rounded-full border-2 border-slate-200 border-t-indigo-600" aria-hidden="true" />
                <p className="text-xs font-semibold text-slate-600">{__("Cargando página…")}</p>
                <p className="text-[11px] vbe-text-muted">{__("Preparando los elementos del editor.")}</p>
              </div>
            ) : (
              <div role="alert" className="flex max-w-md flex-col items-center gap-3 text-center">
                <p className="text-sm font-semibold text-slate-800">{__("No se pudo cargar la página")}</p>
                <p className="text-xs leading-relaxed text-slate-500">
                  {pageLoad?.message || __("Revisa la conexión e inténtalo de nuevo.")}
                </p>
                <button
                  type="button"
                  onClick={retryPageLoad}
                  className="rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800"
                >
                  {__("Reintentar")}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
      <Suspense fallback={null}>
      {capabilities.design && showGlobalDesign && <GlobalDesignPanel onClose={() => setShowGlobalDesign(false)} />}
      {capabilities.design && showClasses && <ClassManagerModal
        isOpen={capabilities.design && showClasses}
        onClose={() => setShowClasses(false)}
        elements={activeElements}
        onManageVariables={() => {
          if (!capabilities.design) return;
          setShowClasses(false);
          setShowVariables(true);
        }}
      />}
      {capabilities.design && showVariables && <VariablesManagerModal
        isOpen={capabilities.design && showVariables}
        onClose={() => setShowVariables(false)}
        elements={activeElements}
      />}
      {capabilities.templates && showComponents && <ComponentsManagerModal
        isOpen={capabilities.templates && showComponents}
        onClose={() => setShowComponents(false)}
        elements={activeElements}
        selection={getSelectedElements()}
        onInsertComponent={handleInsertComponent}
        onEditComponent={startComponentEdit}
        onInsertGlobal={handleInsertGlobal}
        onCreated={handleComponentCreated}
      />}
      {capabilities.design && showSiteSettings && <SiteSettingsPanel onClose={() => setShowSiteSettings(false)} />}
      {capabilities.templates && showMarketplace && (
        <TemplateMarketplace
          open={showMarketplace}
          onClose={() => setShowMarketplace(false)}
          onInsert={handleUseMarketplaceTemplate}
        />
      )}
      {capabilities.templates && showTemplates && (
        <SavedTemplatesPanel
          onClose={() => setShowTemplates(false)}
          pageElements={activeElements}
          selection={getSelectedElements()}
          onInsert={(elements) => {
            pushHistory();
            // Saved templates keep their stored ids; regenerate them so
            // inserting the same template twice cannot create duplicate ids.
            const cloned = elements.map(cloneWithNewIds);
            setElementsForActivePage((prev) => [...prev, ...cloned]);
            setShowTemplates(false);
          }}
          onInsertLinked={handleInsertLinkedTemplate}
          onEditTemplate={startTemplateEdit}
          onExportKit={capabilities.export ? handleExportKit : undefined}
          onImportKit={capabilities.import ? (file) => void handleImportKit(file) : undefined}
          canExport={capabilities.export}
        />
      )}
      {capabilities.templates && showConditions && (
        <DisplayConditionsModal
          isOpen={showConditions}
          onClose={() => setShowConditions(false)}
          postId={pagesState.activePageId}
          initialType={activePage?.template_type || 'header'}
          initialConditions={(activePage?.template_conditions || []).map((condition, index) => ({
            id: (condition as any).id || `cond-${index}`,
            type: ((condition as any).type || "include") as "include" | "exclude",
            rule: condition.rule,
          }))}
          onSave={(type, conditions) => {
            if (!activePage) return;
            pagesDispatch({
              type: "UPDATE_PAGE",
              pageId: activePage.id,
              updates: {
                template_type: type,
                template_conditions: conditions.map((condition) => ({
                  type: condition.type,
                  rule: condition.rule,
                  label: condition.rule,
                })),
              },
            });
          }}
        />
      )}
      {capabilities.import && showRevisions && (
        <RevisionsModal
          isOpen={showRevisions}
          onClose={() => setShowRevisions(false)}
          postId={pagesState.activePageId}
          onRestoreElements={(restoredElements) => {
            setElementsForActivePage(() => restoredElements);
            setShowRevisions(false);
          }}
        />
      )}
      {showPopupTriggers && (
        <PopupTriggersModal
          isOpen={showPopupTriggers}
          onClose={() => setShowPopupTriggers(false)}
          postId={pagesState.activePageId}
          isPopupPage={activePage?.type === "velocita_popup"}
          initialConfig={activePage?.popup_triggers}
          onSave={(config) => {
            if (!activePage) return;
            pagesDispatch({
              type: "UPDATE_PAGE",
              pageId: activePage.id,
              updates: { popup_triggers: config, popup_enabled: true },
            });
          }}
        />
      )}
      </Suspense>
      <Finder isOpen={showFinder} onClose={() => setShowFinder(false)} />
      <Suspense fallback={null}>
      {capabilities.design && widgetVisibilityConfigured && (
        <ElementManagerModal
          isOpen={showElementManager}
          onClose={() => setShowElementManager(false)}
        />
      )}
      {capabilities.design && (capabilities.export || capabilities.import) && (
        <DesignKitModal
          isOpen={showDesignKit}
          onClose={() => setShowDesignKit(false)}
          canExport={capabilities.export}
          canImport={capabilities.import}
        />
      )}
      </Suspense>
      <Suspense fallback={null}>
      {showPageSettings && activePage && (
        <PageSettingsModal
          isOpen={showPageSettings}
          onClose={() => setShowPageSettings(false)}
          page={activePage}
          pageTemplates={pageTemplates}
          onChange={handlePageSettingsChange}
        />
      )}
      {showPages && <PageManagerModal
        isOpen={showPages}
        onClose={() => setShowPages(false)}
        pages={pagesState.pages.filter((page) => !page.id.startsWith("component-") && !page.id.startsWith("template-"))}
        activePageId={pagesState.activePageId}
        onSelect={handleSelectPage}
        onCreate={handleCreatePage}
        onDuplicate={handleDuplicatePage}
        onTrash={handleTrashPage}
        onQueryPages={isWP ? handleSearchPages : undefined}
      />}
      </Suspense>
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppInner />
    </AppProvider>
  );
}
