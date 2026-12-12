import React, { createContext, useContext, useMemo, useCallback, useRef, useEffect, type ReactNode } from "react";
import { PageElement, ElementType, WPAdminWidget, CURRENT_SCHEMA_VERSION, AbExperiment } from "../types";
import { type Page, type PagesState, type PagesAction } from "../state/pages";
import { type EditorState, type EditorAction, updateElementRecursive, deleteElementRecursive } from "../state/editor";
import { useLocalStorage } from "../hooks/useLocalStorage";
import { generateId, defaultStyles, startingDemoElements, initialDashboardWidgets } from "../data";
import { getDefaultStyle } from "../utils/styleBuilder";
import { migrateElements } from "../utils/migrations";
import {
  createPageSnapshot,
  isLocalPageId,
  isNonPersistablePageId,
  isPublishedLocalPage,
  readStoredElements,
  readStoredPagesState,
  removeStoredElements,
  restoreStoredLocalPages,
  writePagesState,
  writeStoredElements,
} from "../utils/autosave";

import { notifyError, notifyWarning } from "../utils/notify";
import { useSelectionStore } from "../store/selectionStore";
import { useCanvasStore } from "../store/canvasStore";
import { useHistoryStore } from "../store/historyStore";
import { useUIStore } from "../store/uiStore";
import { usePagesStore } from "../store/pagesStore";
import { SnapshotCommand } from "../core/commands/SnapshotCommand";

const MAX_HISTORY = 50;
const AUTOSAVE_DELAY_MS = 2000;

function findElementById(list: PageElement[], id: string): PageElement | undefined {
  for (const el of list) {
    if (el.id === id) return el;
    if (el.children) {
      const found = findElementById(el.children, id);
      if (found) return found;
    }
  }
  return undefined;
}


interface WPPageData {
  id: string;
  title: string;
  slug: string;
  status?: string;
  type?: string;
  elements?: PageElement[];
  permalink?: string;
  modified?: string;
  elementCount?: number;
  loaded?: boolean;
  template_type?: string;
  template_conditions?: Array<{ type: string; rule: string; label: string }>;
  layout?: "default" | "canvas" | "full_width";
  hideTitle?: boolean;
  pageTemplate?: string;
  featuredImageId?: number;
  featuredImageUrl?: string;
  popup_triggers?: Record<string, any>;
  popup_enabled?: boolean;
  customCss?: string;
  customJsHead?: string;
  customJsBody?: string;
  seoTitle?: string;
  seoDescription?: string;
  seoCanonical?: string;
  seoImageUrl?: string;
  seoNoindex?: boolean;
  abExperiment?: AbExperiment;
}

function buildWpPage(p: WPPageData): Page {
  // Never inject demo content into a real WordPress page: invalid or missing
  // JSON starts empty. An unpublished local page may still have its local copy.
  const hasInlineElements = Array.isArray(p.elements);
  let elements = hasInlineElements ? p.elements! : [];
  if (isLocalPageId(p.id) && elements.length === 0 && !isPublishedLocalPage(p.id)) {
    const backup = readStoredElements(p.id);
    if (backup && backup.length > 0) elements = backup;
  }
  return {
    id: p.id,
    title: p.title,
    slug: p.slug,
    status: (p.status || "publish") as "publish" | "draft" | "private" | "pending",
    type: p.type || "page",
    elements: migrateElements(elements),
    permalink: p.permalink || "",
    modified: p.modified,
    elementCount: typeof p.elementCount === "number" ? p.elementCount : undefined,
    // Summary del servidor: sin elements hasta que se pide el detalle.
    loaded: hasInlineElements || isLocalPageId(p.id),
    template_type: p.template_type,
    template_conditions: Array.isArray(p.template_conditions) ? p.template_conditions : undefined,
    layout: p.layout || "default",
    hideTitle: !!p.hideTitle,
    pageTemplate: p.pageTemplate || "default",
    featuredImageId: p.featuredImageId || 0,
    featuredImageUrl: p.featuredImageUrl || "",
    popup_triggers: p.popup_triggers,
    popup_enabled: p.popup_enabled,
    customCss: p.customCss || "",
    customJsHead: p.customJsHead || "",
    customJsBody: p.customJsBody || "",
    seoTitle: p.seoTitle || "",
    seoDescription: p.seoDescription || "",
    seoCanonical: p.seoCanonical || "",
    seoImageUrl: p.seoImageUrl || "",
    seoNoindex: !!p.seoNoindex,
    abExperiment: p.abExperiment,
  };
}

/** Fusiona el detalle REST/AJAX con el summary ya cargado. */
function mergePageDetail(base: Page, detail: WPPageData): Page {
  const full = buildWpPage(detail);
  return {
    ...base,
    ...full,
    id: base.id,
    elementCount: base.elementCount,
    // El detalle es la version que se esta editando: su marca manda sobre la
    // del summary inicial para el control de concurrencia.
    modified: detail.modified || base.modified,
    elements: migrateElements(Array.isArray(detail.elements) ? detail.elements : []),
    loaded: true,
  };
}

function getDemoPages(): Page[] {
  return [
    {
      id: "page-home",
      title: "Página de Inicio",
      slug: "inicio",
      status: "publish",
      type: "page",
      elements: migrateElements(startingDemoElements),
      permalink: "https://ejemplo.com/inicio",
      layout: "default",
      hideTitle: false,
      pageTemplate: "default",
      featuredImageId: 0,
      featuredImageUrl: "",
    },
    {
      id: "page-about",
      title: "Sobre Nosotros",
      slug: "sobre-nosotros",
      status: "draft",
      type: "page",
      elements: migrateElements([
        {
          id: "el-about-1",
          type: ElementType.SECTION,
          content: {},
          style: getDefaultStyle({
            backgroundColor: "#f8fafc",
            paddingTop: "64px",
            paddingBottom: "64px",
          }),
          children: [
            {
              id: "el-about-2",
              type: ElementType.HEADING,
              content: { text: "Quiénes Somos" },
              style: getDefaultStyle({
                fontSize: "36px",
                fontWeight: "800",
                textAlign: "center",
              }),
            },
            {
              id: "el-about-3",
              type: ElementType.PARAGRAPH,
              content: {
                text: "Somos un equipo apasionado por la velocidad de carga extrema en WordPress.",
              },
              style: getDefaultStyle({
                fontSize: "18px",
                textAlign: "center",
                textColor: "#64748b",
              }),
            },
          ],
        },
      ]),
      permalink: "https://ejemplo.com/sobre-nosotros",
      layout: "default",
      hideTitle: false,
      pageTemplate: "default",
      featuredImageId: 0,
      featuredImageUrl: "",
    },
  ];
}

function getInitialPages(): PagesState {
  const isWP = typeof window !== "undefined" && (window as any).velocita_wp_config !== undefined;
  if (isWP) {
    const wpConfig = (window as any).velocita_wp_config;
    const rawPages: WPPageData[] = Array.isArray(wpConfig.saved_pages) ? wpConfig.saved_pages : [];
    // Restaura las paginas locales no publicadas (pages-state + elements-<id>)
    // sin duplicar las que ya existen en WordPress.
    const pages = restoreStoredLocalPages(rawPages.map(buildWpPage)).map((page) => ({
      ...page,
      elements: migrateElements(page.elements),
      loaded: isLocalPageId(page.id) ? true : page.loaded,
    }));
    const params = new URLSearchParams(window.location.search);
    const urlPostId = params.get("velocita_post_id");
    const storedActiveId = readStoredPagesState()?.activePageId || "";
    // La URL manda; si no hay post_id, reabre la ultima pagina editada (incluye
    // borradores locales restaurados) antes de caer en la primera pagina.
    const activeId = urlPostId && pages.some((p) => String(p.id) === String(urlPostId))
      ? String(urlPostId)
      : storedActiveId && pages.some((p) => p.id === storedActiveId)
        ? storedActiveId
        : pages[0]?.id || "page-home";
    return { pages, activePageId: activeId };
  }

  const pages = restoreStoredLocalPages(getDemoPages()).map((page) => ({
    ...page,
    elements: migrateElements(page.elements),
    loaded: true,
  }));
  const storedActivePageId = readStoredPagesState()?.activePageId;
  const activePageId = storedActivePageId && pages.some((p) => p.id === storedActivePageId)
    ? storedActivePageId
    : pages[0]?.id || "page-home";
  return { pages, activePageId };
}

interface WPMeta {
  site_title: string;
  post_title: string;
  post_author: string;
  post_date: string;
  custom_meta: string;
}

type PageLoadState = {
  pageId: string;
  status: "loading" | "error";
  message?: string;
};

interface AppContextValue {
  pagesState: PagesState;
  pagesDispatch: React.Dispatch<PagesAction>;
  editorState: EditorState;
  editorDispatch: React.Dispatch<EditorAction>;
  activeElements: PageElement[];
  setElementsForActivePage: (elements: PageElement[] | ((prev: PageElement[]) => PageElement[])) => void;
  dashboardWidgets: WPAdminWidget[];
  setDashboardWidgets: React.Dispatch<React.SetStateAction<WPAdminWidget[]>>;
  wpMetaSimulation: WPMeta;
  setWpMetaSimulation: React.Dispatch<React.SetStateAction<WPMeta>>;
  pushHistory: (elements?: PageElement[]) => void;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  /** Estado de carga del detalle de la pagina activa (summary -> REST/AJAX). */
  pageLoad: PageLoadState | null;
  retryPageLoad: () => void;
  /** Marca el contenido indicado como persistido. El snapshot evita limpiar
   *  `isDirty` si el usuario siguio editando durante el guardado manual. */
  markAsSaved: (savedElementsSnapshot?: string) => void;
  /** Cancela el timer de autosave de una pagina (p. ej. antes de publicar). */
  cancelAutosave: (pageId?: string) => void;
  persistPages: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function useAppContext(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useAppContext debe usarse dentro de <AppProvider>");
  return ctx;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const initialPages = useMemo(() => getInitialPages(), []);

  // Zustand stores
  const selection = useSelectionStore();
  const canvas = useCanvasStore();
  const history = useHistoryStore();
  const ui = useUIStore();
  const pagesStore = usePagesStore();

  const [dashboardWidgets, setDashboardWidgets] = useLocalStorage<WPAdminWidget[]>(
    "velocita-widgets",
    initialDashboardWidgets
  );

  const [wpMetaSimulation, setWpMetaSimulation] = useLocalStorage<WPMeta>(
    "velocita-wp-meta",
    {
      site_title: "Velocita Web Core",
      post_title: "Guía de WordPress de Alto Rendimiento",
      post_author: "Velocita Core Developer",
      post_date: "18 de Julio de 2026",
      custom_meta: "Optimización: 99.8%",
    }
  );

  // --- Carga perezosa del detalle de pagina -------------------------------
  // El config inicial solo trae el summary. El detalle se pide al activar una
  // pagina no cargada y se hidrata antes de permitir editar/guardar.
  const [pageLoad, setPageLoad] = React.useState<PageLoadState | null>(null);
  const hydratingPagesRef = useRef<Set<string>>(new Set());

  // --- Autosave -----------------------------------------------------------
  // Un timer, un snapshot confirmado y un fallo por pagina. Antes habia un
  // unico ref global: guardaba el estado de la ultima pagina visitada y podia
  // escribir el contenido anterior bajo el id nuevo al cambiar de pagina.
  const autosaveTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const savedSnapshotsRef = useRef<Map<string, string>>(new Map());
  const failedSnapshotsRef = useRef<Map<string, string>>(new Map());
  const inFlightPagesRef = useRef<Set<string>>(new Set());
  const pendingAfterSaveRef = useRef<Set<string>>(new Set());
  const snapshotsSeededRef = useRef(false);

  if (!snapshotsSeededRef.current) {
    snapshotsSeededRef.current = true;
    // Lo que llega del servidor/localStorage ya esta guardado: abrir el editor
    // no debe programar ninguna escritura.
    for (const page of initialPages.pages) {
      savedSnapshotsRef.current.set(page.id, createPageSnapshot(page));
    }
  }

  const writeCurrentPagesState = useCallback(() => {
    const state = usePagesStore.getState();
    return writePagesState({
      pages: state.pages.filter((page) => !isNonPersistablePageId(page.id)),
      activePageId: state.activePageId,
    });
  }, []);

  const clearAutosaveTimer = useCallback((pageId: string) => {
    const timer = autosaveTimersRef.current.get(pageId);
    if (timer) {
      clearTimeout(timer);
      autosaveTimersRef.current.delete(pageId);
    }
  }, []);

  const runAutosaveRef = useRef<(pageId: string) => Promise<void>>(async () => {});

  const runAutosave = useCallback(async (pageId: string) => {
    if (!pageId) return;
    // Componentes y plantillas editables son borradores temporales.
    if (pageId.startsWith("component-") || pageId.startsWith("template-")) return;

    const page = usePagesStore.getState().pages.find((p) => p.id === pageId);
    if (!page) return;
    // Nunca guardar un summary vacio antes de que llegue el detalle.
    if (page.loaded === false) return;

    const applySaveSuccess = (savedSnapshot: string) => {
      const state = usePagesStore.getState();
      const latest = state.pages.find((p) => p.id === pageId);
      const latestMatches = latest ? createPageSnapshot(latest) === savedSnapshot : true;
      const uiState = useUIStore.getState();
      if (state.activePageId === pageId) {
        if (latestMatches) {
          uiState.setDirty(false);
          uiState.setAutoSaveState("saved", Date.now());
        } else {
          // Se siguio editando durante la peticion: hay trabajo pendiente.
          uiState.setAutoSaveState("saving");
        }
      } else if (latestMatches && !uiState.isDirty) {
        uiState.setAutoSaveState("saved", Date.now());
      }
    };

    const snapshot = createPageSnapshot(page);
    if (savedSnapshotsRef.current.get(pageId) === snapshot) {
      // El contenido volvio al ultimo snapshot confirmado (p. ej. undo antes
      // de que venza el timer): no hay nada que guardar ni que anunciar.
      const state = usePagesStore.getState();
      const uiState = useUIStore.getState();
      const active = state.activePageId === pageId;
      if (uiState.autoSaveState === "saving" && (active || !uiState.isDirty)) {
        uiState.setAutoSaveState("idle");
      }
      return;
    }

    // Pagina nueva/no publicada: se persiste en localStorage, nunca por REST.
    if (isLocalPageId(pageId)) {
      try {
        const elementsStored = writeStoredElements(pageId, page.elements);
        const pagesStored = writeCurrentPagesState();
        if (!elementsStored || !pagesStored) {
          // El estado sigue en memoria: no se pierde nada, solo la copia local.
          failedSnapshotsRef.current.set(pageId, snapshot);
          useUIStore.getState().setAutoSaveState("error", Date.now());
          notifyError(
            "El navegador no tiene espacio para guardar la copia local. Guarda y recarga la página para liberar almacenamiento.",
            10000,
          );
          return;
        }
        savedSnapshotsRef.current.set(pageId, snapshot);
        failedSnapshotsRef.current.delete(pageId);
        applySaveSuccess(snapshot);
      } catch (error) {
        failedSnapshotsRef.current.set(pageId, snapshot);
        useUIStore.getState().setAutoSaveState("error", Date.now());
        notifyError("No se pudo guardar la copia local del editor.");
        console.warn("[Velocita] No se pudo guardar la copia local:", error);
      }
      return;
    }

    const wpConfig = typeof window !== "undefined"
      ? (window as any).velocita_wp_config
      : undefined;
    if (!wpConfig || (!wpConfig.ajax_url && !wpConfig.rest_url)) {
      failedSnapshotsRef.current.set(pageId, snapshot);
      useUIStore.getState().setAutoSaveState("error", Date.now());
      return;
    }

    // Un guardado manual en curso tiene prioridad: no se lanza un autosave que
    // pueda escribir una version anterior encima.
    if (useUIStore.getState().isSaving) return;

    // Una peticion por pagina a la vez: si el usuario sigue editando, se
    // reintenta al terminar en lugar de competir por el mismo post.
    if (inFlightPagesRef.current.has(pageId)) {
      pendingAfterSaveRef.current.add(pageId);
      return;
    }

    inFlightPagesRef.current.add(pageId);
    useUIStore.getState().setAutoSaveState("saving");

    // La pagina cambio en otra sesion: no se sobrescribe y se conserva el
    // trabajo en memoria/local para que el usuario recargue y decida.
    const reportConflict = () => {
      failedSnapshotsRef.current.set(pageId, snapshot);
      useUIStore.getState().setAutoSaveState("error", Date.now());
      notifyWarning(
        "La página se modificó en otra sesión. El autoguardado se detuvo para no sobrescribir cambios: recarga antes de seguir editando.",
        12000,
      );
      try {
        writeStoredElements(pageId, page.elements);
        writeCurrentPagesState();
      } catch {
        /* la copia local es best-effort */
      }
    };

    try {
      const elements = JSON.stringify(page.elements);
      // Marca de concurrencia optimista: solo si el summary/detalle la trajo.
      const expectedModified = page.modified;
      let data: any = null;

      if (wpConfig.rest_url) {
        const body: Record<string, unknown> = { elements };
        if (expectedModified) body.expected_modified = expectedModified;
        const response = await fetch(wpConfig.rest_url + encodeURIComponent(pageId), {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-WP-Nonce": wpConfig.rest_nonce },
          body: JSON.stringify(body),
        });
        if (response.status === 409) {
          reportConflict();
          return;
        }
        if (!response.ok) throw new Error(`El servidor respondio ${response.status}`);
        data = await response.json();
      } else {
        const formData = new FormData();
        formData.append("action", "velocita_autosave");
        formData.append("nonce", wpConfig.nonce);
        formData.append("post_id", pageId);
        formData.append("elements", elements);
        if (expectedModified) formData.append("expected_modified", expectedModified);
        const response = await fetch(wpConfig.ajax_url, { method: "POST", body: formData });
        if (response.status === 409) {
          reportConflict();
          return;
        }
        if (!response.ok) throw new Error(`El servidor respondio ${response.status}`);
        data = await response.json();
      }

      if (data?.code === "velocita_conflict" || data?.data?.code === "velocita_conflict") {
        reportConflict();
        return;
      }

      // Solo un 2xx con `success: true` confirma el guardado real. Un JSON
      // invalido, un 403 o un 500 dejan el estado en error y dirty intacto.
      if (!data || data.success !== true) {
        throw new Error(data?.data?.message || data?.message || "El servidor no confirmo el guardado");
      }

      // El backend devuelve la nueva marca; respuestas antiguas no la traen.
      const serverModified = data?.modified
        || data?.data?.modified
        || data?.page?.modified
        || data?.data?.page?.modified;
      if (typeof serverModified === "string" && serverModified) {
        usePagesStore.getState().updatePage(pageId, { modified: serverModified });
      }

      // Ya hay confirmacion del servidor: la copia local de rescate sobra.
      removeStoredElements(pageId);
      savedSnapshotsRef.current.set(pageId, snapshot);
      failedSnapshotsRef.current.delete(pageId);
      applySaveSuccess(snapshot);
    } catch (error) {
      failedSnapshotsRef.current.set(pageId, snapshot);
      useUIStore.getState().setAutoSaveState("error", Date.now());
      // Copia local de rescate: el trabajo sigue en el editor y sobrevive a
      // una recarga aunque el servidor haya rechazado el autosave.
      try {
        writeStoredElements(pageId, page.elements);
        writeCurrentPagesState();
      } catch {
        /* localStorage no disponible */
      }
      console.warn("[Velocita] Autoguardado fallido:", error);
    } finally {
      inFlightPagesRef.current.delete(pageId);
      if (pendingAfterSaveRef.current.delete(pageId)) {
        void runAutosaveRef.current(pageId);
      }
    }
  }, [writeCurrentPagesState]);

  runAutosaveRef.current = runAutosave;

  const scheduleAutosave = useCallback((pageId: string) => {
    const existing = autosaveTimersRef.current.get(pageId);
    if (existing) clearTimeout(existing);
    const timer = setTimeout(() => {
      autosaveTimersRef.current.delete(pageId);
      void runAutosaveRef.current(pageId);
    }, AUTOSAVE_DELAY_MS);
    autosaveTimersRef.current.set(pageId, timer);
  }, []);

  // Pide el detalle completo de una pagina que solo tiene summary. No se
  // permite editar/guardar hasta que `loaded` sea true (ver overlay en App).
  const loadPageDetail = useCallback(async (pageId: string) => {
    if (!pageId || isNonPersistablePageId(pageId) || isLocalPageId(pageId)) return;
    const page = usePagesStore.getState().pages.find((item) => item.id === pageId);
    if (!page || page.loaded !== false) return;
    if (hydratingPagesRef.current.has(pageId)) return;

    const wpConfig = typeof window !== "undefined"
      ? (window as any).velocita_wp_config
      : undefined;
    const isActive = () => usePagesStore.getState().activePageId === pageId;

    if (!wpConfig || (!wpConfig.rest_url && !wpConfig.ajax_url)) {
      if (isActive()) {
        setPageLoad({
          pageId,
          status: "error",
          message: "WordPress no expone REST ni AJAX para cargar la pagina.",
        });
      }
      return;
    }

    hydratingPagesRef.current.add(pageId);
    if (isActive()) setPageLoad({ pageId, status: "loading" });

    try {
      let detail: WPPageData | null = null;

      if (wpConfig.rest_url) {
        const response = await fetch(
          wpConfig.rest_url + encodeURIComponent(pageId),
          { headers: { "X-WP-Nonce": wpConfig.rest_nonce } }
        );
        if (!response.ok) throw new Error(`El servidor respondio ${response.status}.`);
        detail = (await response.json()) as WPPageData;
      } else {
        const formData = new FormData();
        formData.append("action", "velocita_get_page");
        formData.append("nonce", wpConfig.nonce);
        formData.append("post_id", pageId);
        const response = await fetch(wpConfig.ajax_url, { method: "POST", body: formData });
        if (!response.ok) throw new Error(`El servidor respondio ${response.status}.`);
        const payload = await response.json();
        if (!payload?.success || !payload?.data?.page) {
          throw new Error(payload?.data?.message || "El servidor no devolvio la pagina.");
        }
        detail = payload.data.page as WPPageData;
      }

      if (!detail || String(detail.id) !== String(pageId) || !Array.isArray(detail.elements)) {
        throw new Error("El servidor no devolvio los elementos de la pagina.");
      }

      const current = usePagesStore.getState().pages.find((item) => item.id === pageId);
      if (!current) return;

      const detailed = mergePageDetail(current, detail);
      usePagesStore.getState().updatePage(pageId, detailed);
      // El detalle recien cargado es la nueva base de guardado.
      savedSnapshotsRef.current.set(pageId, createPageSnapshot(detailed));
      failedSnapshotsRef.current.delete(pageId);

      if (isActive()) {
        useCanvasStore.getState().setElements(detailed.elements);
        useUIStore.getState().setDirty(false);
        setPageLoad(null);
      }
    } catch (error) {
      if (isActive()) {
        const reason = error instanceof Error && error.message ? ` ${error.message}` : "";
        setPageLoad({
          pageId,
          status: "error",
          message: `No se pudo cargar la pagina.${reason} Revisa la conexion o tus permisos.`,
        });
      }
    } finally {
      hydratingPagesRef.current.delete(pageId);
    }
  }, []);

  const retryPageLoad = useCallback(() => {
    const pageId = usePagesStore.getState().activePageId;
    if (!pageId) return;
    const page = usePagesStore.getState().pages.find((item) => item.id === pageId);
    if (page && page.loaded === false) {
      setPageLoad(null);
      void loadPageDetail(pageId);
    }
  }, [loadPageDetail]);

  // Initialize pages once
  useEffect(() => {
    if (pagesStore.pages.length === 0) {
      pagesStore.setPages(initialPages.pages);
      pagesStore.setActivePage(initialPages.activePageId);
      const active = initialPages.pages.find(p => p.id === initialPages.activePageId);
      if (active) canvas.setElements(active.elements);
    }
  }, []);

  // Sync back elements to pagesStore when canvas changes. Empty canvases are
  // meaningful (a page can be cleared), so do not skip them.
  useEffect(() => {
    if (pagesStore.activePageId) {
      pagesStore.setPageElements(pagesStore.activePageId, canvas.elements);
    }
  }, [canvas.elements, pagesStore.activePageId]);

  // Activa la carga del detalle cuando la pagina activa solo tiene summary.
  useEffect(() => {
    const pageId = pagesStore.activePageId;
    if (!pageId) return;
    const page = usePagesStore.getState().pages.find((item) => item.id === pageId);
    if (!page) return;
    if (page.loaded === false) {
      void loadPageDetail(pageId);
      return;
    }
    setPageLoad((previous) => (previous && previous.pageId === pageId ? null : previous));
  }, [pagesStore.activePageId, pagesStore.pages, loadPageDetail]);

  // Derived state to maintain compatibility with existing consumers
  const pagesState: PagesState = {
    pages: pagesStore.pages.length > 0 ? pagesStore.pages : initialPages.pages,
    activePageId: pagesStore.activePageId || initialPages.activePageId
  };

  const editorState: EditorState = {
    activeElement: selection.activeElement
      ? findElementById(canvas.elements, selection.activeElement.id) || null
      : null,
    selectedIds: selection.selectedIds,
    device: ui.device,
    activeTab: ui.activeTab,
    isGeneratingAI: ui.isGeneratingAI,
    aiReportMessage: ui.aiReportMessage,
    showKeyAlert: ui.showKeyAlert,
    isSaving: ui.isSaving,
    saveStatus: ui.saveStatus,
    isDirty: ui.isDirty,
    historyPast: history.past,
    historyFuture: history.future,
  };

  const activeElements = canvas.elements;

  const pagesDispatch = useCallback((action: PagesAction) => {
    const store = usePagesStore.getState();
    switch (action.type) {
      case "SET_PAGES": store.setPages(action.pages); break;
      case "ADD_PAGE": {
        const pageElements = Array.isArray(action.page.elements) ? action.page.elements : [];
        const pageToAdd = pageElements === action.page.elements ? action.page : { ...action.page, elements: pageElements };
        store.addPage(pageToAdd);
        canvas.setElements(pageElements);
        // Una pagina local nueva se registra de inmediato para que sobreviva a
        // una recarga aunque el usuario no llegue a editarla.
        if (isLocalPageId(pageToAdd.id)) {
          const elementsStored = writeStoredElements(pageToAdd.id, pageElements);
          const pagesStored = writeCurrentPagesState();
          if (elementsStored && pagesStored) {
            savedSnapshotsRef.current.set(pageToAdd.id, createPageSnapshot(pageToAdd));
            failedSnapshotsRef.current.delete(pageToAdd.id);
          } else {
            // La pagina sigue viva en memoria; solo fallo la copia local.
            notifyError(
              "El navegador no tiene espacio para guardar esta página localmente. Guarda y recarga para liberar almacenamiento.",
              10000,
            );
          }
        }
        break;
      }
      case "DELETE_PAGE": {
        clearAutosaveTimer(action.pageId);
        savedSnapshotsRef.current.delete(action.pageId);
        failedSnapshotsRef.current.delete(action.pageId);
        pendingAfterSaveRef.current.delete(action.pageId);
        // Si se elimina una pagina local no debe resucitar al recargar.
        removeStoredElements(action.pageId);
        store.deletePage(action.pageId);
        const next = usePagesStore.getState();
        const activePage = next.pages.find(p => p.id === next.activePageId);
        if (activePage) canvas.setElements(activePage.elements);
        writeCurrentPagesState();
        break;
      }
      case "UPDATE_PAGE": store.updatePage(action.pageId, action.updates); break;
      case "SET_ACTIVE_PAGE": {
        store.setActivePage(action.pageId);
        const page = usePagesStore.getState().pages.find(p => p.id === action.pageId);
        if (page) canvas.setElements(Array.isArray(page.elements) ? page.elements : []);
        break;
      }
      case "SET_PAGE_ELEMENTS":
        store.setPageElements(action.pageId, action.elements);
        if (usePagesStore.getState().activePageId === action.pageId) canvas.setElements(action.elements);
        break;
    }
  }, [canvas, clearAutosaveTimer, writeCurrentPagesState]);

  const editorDispatch = useCallback((action: EditorAction) => {
    switch (action.type) {
      case "SELECT_ELEMENT": selection.setActiveElement(action.element); break;
      case "UPDATE_ELEMENT": canvas.updateElement(action.id, action.updated); ui.setDirty(true); break;
      case "DELETE_ELEMENT": canvas.deleteElement(action.id); ui.setDirty(true); break;
      case "MOVE_ELEMENT": canvas.moveElement(action.id, action.direction); ui.setDirty(true); break;
      case "DUPLICATE_ELEMENT": canvas.duplicateElement(action.id); ui.setDirty(true); break;
      case "SET_DEVICE": ui.setDevice(action.device); break;
      case "SET_TAB": ui.setActiveTab(action.tab); break;
      case "SET_AI_GENERATING": useUIStore.setState({ isGeneratingAI: action.generating }); break;
      case "SET_AI_REPORT": useUIStore.setState({ aiReportMessage: action.message }); break;
      case "SET_SHOW_KEY_ALERT": useUIStore.setState({ showKeyAlert: action.show }); break;
      case "SET_SAVING": ui.setSaving(action.saving); break;
      case "SET_SAVE_STATUS": ui.setSaveStatus(action.status); break;
      case "SET_DIRTY": ui.setDirty(action.dirty); break;
      case "SET_HISTORY": 
        useHistoryStore.setState({ past: action.past, future: action.future }); 
        break;
      case "UNDO": break;
      case "REDO": break;
    }
  }, [selection, canvas, ui, history]);

  const setElementsForActivePage = useCallback(
    (newElements: PageElement[] | ((prev: PageElement[]) => PageElement[])) => {
      // Mientras el detalle de la pagina carga no se aceptan ediciones.
      const activeId = usePagesStore.getState().activePageId;
      const activePage = usePagesStore.getState().pages.find((p) => p.id === activeId);
      if (activePage && activePage.loaded === false) return;
      // Always read the latest tree from the store. Sequential calls inside a
      // single tick (multi-delete, bulk insertions...) must not overwrite each
      // other with a stale closure value.
      const current = useCanvasStore.getState().elements;
      const updated = typeof newElements === "function" ? newElements(current) : newElements;
      useCanvasStore.getState().setElements(updated);
      useUIStore.getState().setDirty(true);
    },
    []
  );

  const pushHistory = useCallback(
    (_elements?: PageElement[]) => {
      // Callers invoke pushHistory *before* mutating the tree, so the current
      // store snapshot is the correct "before" state. Stored commands only
      // need to remember the previous state; redo captures the after state.
      const snapshot = useCanvasStore.getState().elements;
      const cmd = new SnapshotCommand(snapshot);
      history.executeCommand(cmd);
    },
    [history]
  );

  const undo = useCallback(() => {
    history.undo();
    ui.setDirty(true);
  }, [history, ui]);

  const redo = useCallback(() => {
    history.redo();
    ui.setDirty(true);
  }, [history, ui]);

  const canUndo = history.past.length > 0;
  const canRedo = history.future.length > 0;

  // Programa el autosave solo con cambios reales. Abrir el editor o cambiar
  // de pagina sin editar deja `isDirty` en false y no programa nada.
  useEffect(() => {
    const pageId = pagesStore.activePageId;
    if (!pageId || !ui.isDirty || ui.isSaving) return;
    if (pageId.startsWith("component-") || pageId.startsWith("template-")) return;
    const page = usePagesStore.getState().pages.find((p) => p.id === pageId);
    if (!page) return;
    if (page.loaded === false) return;
    if (savedSnapshotsRef.current.get(pageId) === createPageSnapshot(page)) {
      // Sin cambios autosaveables (p. ej. solo titulo/slug de una pagina de
      // WordPress): no se anuncia "Guardado" porque aun requiere publicar.
      if (useUIStore.getState().autoSaveState === "saved") {
        useUIStore.getState().setAutoSaveState("idle");
      }
      return;
    }
    useUIStore.getState().setAutoSaveState("saving");
    scheduleAutosave(pageId);
  }, [canvas.elements, pagesStore.pages, pagesStore.activePageId, ui.isDirty, ui.isSaving, scheduleAutosave]);

  // Al cambiar de pagina se hace flush de la pagina que estaba capturada en el
  // timer: nunca se guarda el contenido anterior bajo el id nuevo.
  const previousActivePageIdRef = useRef(pagesStore.activePageId);
  useEffect(() => {
    const next = pagesStore.activePageId;
    const previous = previousActivePageIdRef.current;
    previousActivePageIdRef.current = next;
    if (!previous || !next || previous === next) return;
    if (!autosaveTimersRef.current.has(previous)) return;
    clearAutosaveTimer(previous);
    void runAutosaveRef.current(previous);
  }, [pagesStore.activePageId, clearAutosaveTimer]);

  React.useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key === "z" && !e.shiftKey) {
        e.preventDefault();
        undo();
      }
      if ((e.ctrlKey || e.metaKey) && (e.key === "y" || (e.key === "z" && e.shiftKey))) {
        e.preventDefault();
        redo();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [undo, redo]);

  // Si hay trabajo sin confirmar (dirty, timer pendiente, peticion en vuelo o
  // ultimo guardado fallido) se escribe una copia local y se pide confirmacion
  // nativa antes de cerrar o recargar.
  React.useEffect(() => {
    function handleBeforeUnload(e: BeforeUnloadEvent) {
      const uiState = useUIStore.getState();
      const hasPending = autosaveTimersRef.current.size > 0 || inFlightPagesRef.current.size > 0;
      const hasError = failedSnapshotsRef.current.size > 0;
      if (!uiState.isDirty && !hasPending && !hasError) return;
      try {
        writeCurrentPagesState();
        const state = usePagesStore.getState();
        const active = state.pages.find((p) => p.id === state.activePageId);
        if (active && !isNonPersistablePageId(active.id)) {
          writeStoredElements(active.id, active.elements);
        }
      } catch (error) {
        console.warn("[Velocita] No se pudo guardar la copia de salida:", error);
      }
      e.preventDefault();
      e.returnValue = "";
      return "";
    }
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [writeCurrentPagesState]);

  // Los timers no deben disparar despues de desmontar el editor.
  React.useEffect(() => {
    const timers = autosaveTimersRef.current;
    return () => {
      for (const timer of timers.values()) clearTimeout(timer);
      timers.clear();
    };
  }, []);

  const cancelAutosave = useCallback((pageId?: string) => {
    clearAutosaveTimer(pageId ?? usePagesStore.getState().activePageId);
  }, [clearAutosaveTimer]);

  const markAsSaved = useCallback((savedElementsSnapshot?: string) => {
    const state = usePagesStore.getState();
    const page = state.pages.find((p) => p.id === state.activePageId);
    if (!page || page.loaded === false) return;
    const currentSnapshot = createPageSnapshot(page);
    // Al publicar una pagina local su id pasa a ser el post id: para las
    // paginas de WordPress el endpoint solo persiste elementos.
    const baseline = savedElementsSnapshot && !isLocalPageId(page.id)
      ? savedElementsSnapshot
      : currentSnapshot;
    savedSnapshotsRef.current.set(page.id, baseline);
    failedSnapshotsRef.current.delete(page.id);
    clearAutosaveTimer(page.id);
    const stillDirty = baseline !== currentSnapshot;
    const uiState = useUIStore.getState();
    uiState.setDirty(stillDirty);
    uiState.setAutoSaveState(stillDirty ? "idle" : "saved", stillDirty ? null : Date.now());
  }, [clearAutosaveTimer]);

  const persistPages = useCallback(() => {
    const ok = writeCurrentPagesState();
    if (!ok) {
      notifyError(
        "El navegador no tiene espacio. Guarda y recarga la página para liberar almacenamiento; el estado sigue en memoria.",
        10000,
      );
    }
    return ok;
  }, [writeCurrentPagesState]);

  const value: AppContextValue = useMemo(
    () => ({
      pagesState,
      pagesDispatch,
      editorState,
      editorDispatch,
      activeElements,
      setElementsForActivePage,
      dashboardWidgets,
      setDashboardWidgets,
      wpMetaSimulation,
      setWpMetaSimulation,
      pushHistory,
      undo,
      redo,
      canUndo: editorState.historyPast.length > 0,
      canRedo: editorState.historyFuture.length > 0,
      pageLoad,
      retryPageLoad,
      markAsSaved,
      cancelAutosave,
      persistPages,
    }),
    [
      pagesState, editorState, activeElements, setElementsForActivePage,
      dashboardWidgets, wpMetaSimulation,
      pagesDispatch, editorDispatch, setDashboardWidgets, setWpMetaSimulation,
      pushHistory, undo, redo, pageLoad, retryPageLoad,
      markAsSaved, cancelAutosave, persistPages,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export { AppContext, updateElementRecursive, deleteElementRecursive };
