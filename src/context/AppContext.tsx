import React, { createContext, useContext, useMemo, useCallback, useRef, useEffect, type ReactNode } from "react";
import { PageElement, ElementType, WPAdminWidget, CURRENT_SCHEMA_VERSION } from "../types";
import { type PagesState, type PagesAction } from "../state/pages";
import { type EditorState, type EditorAction, updateElementRecursive, deleteElementRecursive } from "../state/editor";
import { useLocalStorage } from "../hooks/useLocalStorage";
import { generateId, defaultStyles, startingDemoElements, initialDashboardWidgets } from "../data";
import { getDefaultStyle } from "../utils/styleBuilder";
import { migrateElements } from "../utils/migrations";

import { useSelectionStore } from "../store/selectionStore";
import { useCanvasStore } from "../store/canvasStore";
import { useHistoryStore } from "../store/historyStore";
import { useUIStore } from "../store/uiStore";
import { usePagesStore } from "../store/pagesStore";
import { SnapshotCommand } from "../core/commands/SnapshotCommand";

const MAX_HISTORY = 50;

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
}

function getInitialPages(): PagesState {
  const isWP = typeof window !== "undefined" && (window as any).velocita_wp_config !== undefined;
  if (isWP) {
    const wpConfig = (window as any).velocita_wp_config;
    const pages: PagesState["pages"] = wpConfig.saved_pages.map((p: WPPageData) => {
      // Never inject demo content into a real WordPress page: invalid or
      // missing JSON must simply start empty.
      let elements = Array.isArray(p.elements) ? p.elements : [];
      const isNewPage = p.id.startsWith("page-") || p.id === "default-home";
      if (isNewPage && elements.length === 0) {
        try {
          const backup = localStorage.getItem(`velocita-elements-${p.id}`);
          if (backup) {
            const parsed = JSON.parse(backup);
            if (Array.isArray(parsed) && parsed.length > 0) {
              elements = parsed;
            }
          }
        } catch { /* ignore parse errors */ }
      }
      return {
        id: p.id,
        title: p.title,
        slug: p.slug,
        status: (p.status || "publish") as "publish" | "draft" | "private" | "pending",
        type: p.type || "page",
        elements: migrateElements(elements),
        permalink: p.permalink || "",
        template_type: p.template_type,
        template_conditions: p.template_conditions,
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
  pushHistory: (elements?: PageElement[]) => void;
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
      case "ADD_PAGE":
        store.addPage(action.page);
        canvas.setElements(action.page.elements);
        break;
      case "DELETE_PAGE": {
        store.deletePage(action.pageId);
        const activeId = usePagesStore.getState().activePageId;
        const activePage = usePagesStore.getState().pages.find(p => p.id === activeId);
        if (activePage) canvas.setElements(activePage.elements);
        break;
      }
      case "UPDATE_PAGE": store.updatePage(action.pageId, action.updates); break;
      case "SET_ACTIVE_PAGE": {
        store.setActivePage(action.pageId);
        const page = usePagesStore.getState().pages.find(p => p.id === action.pageId);
        if (page) canvas.setElements(page.elements);
        break;
      }
      case "SET_PAGE_ELEMENTS":
        store.setPageElements(action.pageId, action.elements);
        if (usePagesStore.getState().activePageId === action.pageId) canvas.setElements(action.elements);
        break;
    }
  }, [canvas]);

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

  const pagesStateRef = useRef(pagesState);
  pagesStateRef.current = pagesState;

  const syncWriteToStorage = useCallback((state: PagesState) => {
    try {
      const serialized = JSON.stringify(state);
      window.localStorage.setItem("velocita-pages-state", serialized);
    } catch (e) {
      console.warn("[Velocita] Error sync localStorage:", e);
    }
  }, []);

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
      if (!page || page.id.startsWith("component-") || page.id.startsWith("template-")) return;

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
              }
            })
            .catch(() => {});
        } else {
          const formData = new FormData();
          formData.append("action", "velocita_autosave");
          formData.append("nonce", wpConfig.nonce);
          formData.append("post_id", page.id);
          formData.append("elements", elements);
          fetch(wpConfig.ajax_url, { method: "POST", body: formData })
            .then((r) => r.json())
            .then((data) => {
              if (data.success) markSaved();
            })
            .catch(() => {});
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
        const current = pagesStateRef.current;
        syncWriteToStorage(current);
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
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export { AppContext, updateElementRecursive, deleteElementRecursive };
