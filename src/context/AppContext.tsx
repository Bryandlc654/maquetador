import React, { createContext, useContext, useReducer, useMemo, useCallback, useRef, useEffect, type ReactNode } from "react";
import { PageElement, ElementType, WPAdminWidget, CURRENT_SCHEMA_VERSION } from "../types";
import { pagesReducer, type PagesState, type PagesAction } from "../reducers/pagesReducer";
import { editorReducer, type EditorState, type EditorAction, updateElementRecursive, deleteElementRecursive } from "../reducers/editorReducer";
import { useLocalStorage } from "../hooks/useLocalStorage";
import { generateId, defaultStyles, startingDemoElements, initialDashboardWidgets } from "../data";
import { getDefaultStyle } from "../utils/styleBuilder";
import { migrateElements } from "../utils/migrations";

const MAX_HISTORY = 50;

interface WPPageData {
  id: string;
  title: string;
  slug: string;
  status?: string;
  type?: string;
  elements?: PageElement[];
  permalink?: string;
  template_type?: string;
  template_conditions?: Array<{ type: string; rule: string; label: string }>;
}

function getInitialPages(): PagesState {
  const isWP = typeof window !== "undefined" && (window as any).velocita_wp_config !== undefined;

  if (isWP) {
    const wpConfig = (window as any).velocita_wp_config;
    const pages: PagesState["pages"] = wpConfig.saved_pages.map((p: WPPageData) => {
      let elements = Array.isArray(p.elements) ? p.elements : startingDemoElements;

      const isNewPage = p.id.startsWith("page-") || p.id === "default-home";
      if (isNewPage && elements.length === 0) {
        try {
          const backup = localStorage.getItem(`velocita-elements-${p.id}`);
          if (backup) {
            const parsed = JSON.parse(backup);
            if (Array.isArray(parsed) && parsed.length > 0) {
              elements = parsed;
              console.debug(`[Velocita] Elementos restaurados desde localStorage para ${p.id}`);
            }
          }
        } catch { /* ignore parse errors */ }
      }

      return {
        id: p.id,
        title: p.title,
        slug: p.slug,
        status: (p.status || "publish") as "publish" | "draft",
        type: p.type || "page",
        elements: migrateElements(elements),
        permalink: p.permalink || "",
        template_type: p.template_type,
        template_conditions: p.template_conditions,
      };
    });

    const params = new URLSearchParams(window.location.search);
    const urlPostId = params.get("velocita_post_id");
    const activeId = urlPostId && pages.some((p) => String(p.id) === String(urlPostId))
      ? String(urlPostId)
      : pages[0]?.id || "page-home";

    return { pages, activePageId: activeId };
  }

  return {
    pages: [
      {
        id: "page-home",
        title: "Página de Inicio",
        slug: "inicio",
        status: "publish",
        type: "page",
        elements: migrateElements(startingDemoElements),
        permalink: "https://ejemplo.com/inicio",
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
      },
    ],
    activePageId: "page-home",
  };
}

interface WPMeta {
  site_title: string;
  post_title: string;
  post_author: string;
  post_date: string;
  custom_meta: string;
}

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
  pushHistory: (elements: PageElement[]) => void;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  markAsSaved: () => void;
  persistPages: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function useAppContext(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useAppContext debe usarse dentro de <AppProvider>");
  return ctx;
}

const isWP = typeof window !== "undefined" && (window as any).velocita_wp_config !== undefined;

export function AppProvider({ children }: { children: ReactNode }) {
  const initialPages = useMemo(() => getInitialPages(), []);

  const [pagesState, pagesDispatch] = useReducer(
    pagesReducer,
    initialPages
  );

  const [editorState, editorDispatch] = useReducer(editorReducer, {
    activeElement: null,
    device: "desktop",
    activeTab: "editor",
    isGeneratingAI: false,
    aiReportMessage: null,
    showKeyAlert: false,
    isSaving: false,
    saveStatus: null,
    historyPast: [],
    historyFuture: [],
  });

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

  const activeElements = useMemo(() => {
    const activePage = pagesState.pages.find((p) => p.id === pagesState.activePageId);
    return activePage ? activePage.elements : [];
  }, [pagesState.pages, pagesState.activePageId]);

  const setElementsForActivePage = useCallback(
    (newElements: PageElement[] | ((prev: PageElement[]) => PageElement[])) => {
      const updated = typeof newElements === "function" ? newElements(activeElements) : newElements;
      pagesDispatch({ type: "SET_PAGE_ELEMENTS", pageId: pagesState.activePageId, elements: updated });
      editorDispatch({ type: "SET_DIRTY", dirty: true });
    },
    [pagesState.activePageId, activeElements, pagesDispatch, editorDispatch]
  );

  const pushHistory = useCallback(
    (elements: PageElement[]) => {
      const newPast = [...editorState.historyPast, elements].slice(-MAX_HISTORY);
      editorDispatch({
        type: "SET_HISTORY",
        past: newPast,
        future: [],
      });
    },
    [editorState.historyPast, editorDispatch]
  );

  const undo = useCallback(() => {
    if (editorState.historyPast.length === 0) return;
    const previous = editorState.historyPast[editorState.historyPast.length - 1];
    const newPast = editorState.historyPast.slice(0, -1);
    const newFuture = [activeElements, ...editorState.historyFuture].slice(0, MAX_HISTORY);

    pagesDispatch({
      type: "SET_PAGE_ELEMENTS",
      pageId: pagesState.activePageId,
      elements: previous,
    });
    editorDispatch({
      type: "SET_HISTORY",
      past: newPast,
      future: newFuture,
    });
    editorDispatch({ type: "SET_DIRTY", dirty: true });
  }, [editorState.historyPast, editorState.historyFuture, activeElements, pagesState.activePageId, pagesDispatch, editorDispatch]);

  const redo = useCallback(() => {
    if (editorState.historyFuture.length === 0) return;
    const next = editorState.historyFuture[0];
    const newFuture = editorState.historyFuture.slice(1);
    const newPast = [...editorState.historyPast, activeElements].slice(-MAX_HISTORY);

    pagesDispatch({
      type: "SET_PAGE_ELEMENTS",
      pageId: pagesState.activePageId,
      elements: next,
    });
    editorDispatch({
      type: "SET_HISTORY",
      past: newPast,
      future: newFuture,
    });
    editorDispatch({ type: "SET_DIRTY", dirty: true });
  }, [editorState.historyPast, editorState.historyFuture, activeElements, pagesState.activePageId, pagesDispatch, editorDispatch]);

  const pagesStateRef = useRef(pagesState);
  pagesStateRef.current = pagesState;

  // Helper: direct synchronous localStorage write (bypasses React batching).
  // Critical for beforeunload and manual save where we MUST persist NOW.
  const syncWriteToStorage = useCallback((state: PagesState) => {
    try {
      const serialized = JSON.stringify(state);
      window.localStorage.setItem("velocita-pages-state", serialized);
    } catch (e) {
      console.warn("[Velocita] Error sync localStorage:", e);
    }
  }, []);

  // useLayoutEffect runs synchronously after DOM mutations but before paint.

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

  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSavedSnapshotRef = useRef<string>("");

  const triggerAutosave = useCallback(() => {
    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    autosaveTimerRef.current = setTimeout(() => {
      autosaveTimerRef.current = null;
      const current = pagesStateRef.current;
      const page = current.pages.find((p) => p.id === current.activePageId);
      if (!page) return;

      const snapshot = JSON.stringify(page.elements);
      if (snapshot === lastSavedSnapshotRef.current) return;

      const isNewPage = page.id.startsWith("page-") || page.id === "default-home";

      if (!isNewPage) {
        const wpConfig = (window as any).velocita_wp_config;
        if (!wpConfig || (!wpConfig.ajax_url && !wpConfig.rest_url)) return;

        const elements = JSON.stringify(page.elements);

        const markSaved = () => { lastSavedSnapshotRef.current = snapshot; };

        if (wpConfig.rest_url) {
          fetch(wpConfig.rest_url + page.id, {
            method: "POST",
            headers: { "Content-Type": "application/json", "X-WP-Nonce": wpConfig.rest_nonce },
            body: JSON.stringify({ elements }),
          })
            .then((r) => r.json())
            .then((data) => {
              if (data.success || data.success === undefined) {
                markSaved();
                console.debug("[Velocita] Auto-guardado REST exitoso");
              } else {
                console.warn("[Velocita] Auto-guardado REST falló:", data);
              }
            })
            .catch((err) => console.warn("[Velocita] Auto-guardado REST error:", err));
        } else {
          const formData = new FormData();
          formData.append("action", "velocita_autosave");
          formData.append("nonce", wpConfig.nonce);
          formData.append("post_id", page.id);
          formData.append("elements", elements);
          fetch(wpConfig.ajax_url, { method: "POST", body: formData })
            .then((r) => r.json())
            .then((data) => {
              if (data.success) {
                markSaved();
                console.debug("[Velocita] Auto-guardado AJAX exitoso");
              } else {
                console.warn("[Velocita] Auto-guardado AJAX falló:", data.data?.message);
              }
            })
            .catch((err) => console.warn("[Velocita] Auto-guardado AJAX error:", err));
        }
      }
    }, 2000);
  }, []);

  useEffect(() => {
    return () => {
      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    };
  }, []);

  React.useEffect(() => {
    triggerAutosave();
  }, [pagesState, triggerAutosave]);

  React.useEffect(() => {
    function handleBeforeUnload(e: BeforeUnloadEvent) {
      const hasPendingAutosave = autosaveTimerRef.current !== null;
      if (hasPendingAutosave) {
        // Synchronously save to localStorage before the tab closes.
        // React state setters may not flush in time, so write directly.
        const current = pagesStateRef.current;
        syncWriteToStorage(current);

        // Also flush any per-page element backup
        const page = current.pages.find((p) => p.id === current.activePageId);
        if (page) {
          try {
            localStorage.setItem(`velocita-elements-${page.id}`, JSON.stringify(page.elements));
          } catch (_) {}
        }
      }
    }
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [syncWriteToStorage]);

  const markAsSaved = useCallback(() => {
    const current = pagesStateRef.current;
    const page = current.pages.find((p) => p.id === current.activePageId);
    if (page) {
      lastSavedSnapshotRef.current = JSON.stringify(page.elements);
    }
    if (autosaveTimerRef.current) {
      clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = null;
    }
  }, []);

  const persistPages = useCallback(() => {
    const current = pagesStateRef.current;
    syncWriteToStorage(current);
  }, [syncWriteToStorage]);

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
      markAsSaved,
      persistPages,
    }),
    [
      pagesState, editorState, activeElements, setElementsForActivePage,
      dashboardWidgets, wpMetaSimulation,
      pagesDispatch, editorDispatch, setDashboardWidgets, setWpMetaSimulation,
      pushHistory, undo, redo, markAsSaved, persistPages,
      editorState.historyPast.length, editorState.historyFuture.length,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export { AppContext, updateElementRecursive, deleteElementRecursive };

