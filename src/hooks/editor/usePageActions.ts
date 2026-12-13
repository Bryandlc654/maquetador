import { useCallback, useMemo } from "react";
import { generateId } from "../../data";
import { useHistoryStore } from "../../store/historyStore";
import { usePagesStore } from "../../store/pagesStore";
import type { PagesState } from "../../state/pages";
import type { Page, PageElement, PageStatus } from "../../types";
import { cloneWithNewIds } from "../../utils/elementTree";
import { syncEditorPageUrl } from "../../utils/editorUrl";
import { summaryToPage } from "../../components/editor/pageSummary";
import type { PageQueryParams, PageQueryResult } from "../../components/PageManagerModal";
import type { EditorDispatch, PagesDispatch } from "./types";

export interface UsePageActionsOptions {
  pagesState: PagesState;
  pagesDispatch: PagesDispatch;
  editorDispatch: EditorDispatch;
  setActiveElement: (element: PageElement | null, multi?: boolean) => void;
  setShowPages: (show: boolean) => void;
  setShowPageSettings: (show: boolean) => void;
  isWP: boolean;
}

/**
 * Acciones de página: seleccionar, crear, duplicar, papelera, ajustes y
 * búsqueda paginada contra el servidor para el PageManager.
 */
export function usePageActions({
  pagesState,
  pagesDispatch,
  editorDispatch,
  setActiveElement,
  setShowPages,
  setShowPageSettings,
  isWP,
}: UsePageActionsOptions) {
  const activePage = pagesState.pages.find((p) => p.id === pagesState.activePageId);

  const pageTemplates = useMemo<Record<string, string>>(
    () => (typeof window !== "undefined" && (window as any).velocita_wp_config?.page_templates) || {},
    [],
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
  }, [pagesState.pages, pagesDispatch, setActiveElement, editorDispatch, setShowPages, setShowPageSettings]);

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
  }, [pagesDispatch, setActiveElement, editorDispatch, setShowPages]);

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
  }, [pagesState.pages, pagesDispatch, setActiveElement, editorDispatch, isWP, setShowPages]);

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
  }, [pagesState.pages, pagesState.activePageId, pagesDispatch, setActiveElement, isWP, setShowPageSettings]);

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

  return {
    activePage,
    pageTemplates,
    handlePageSettingsChange,
    handleSelectPage,
    handleCreatePage,
    handleDuplicatePage,
    handleTrashPage,
    handleSearchPages,
  };
}
