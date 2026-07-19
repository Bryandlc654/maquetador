import React, { useState, useMemo, useCallback, Suspense, lazy } from "react";
import { AppProvider, useAppContext, updateElementRecursive, deleteElementRecursive } from "./context/AppContext";
import Header from "./components/Header";
import Sidebar from "./components/Sidebar";
import Canvas from "./components/Canvas";
import { ElementType, PageElement, WPAdminWidget, CURRENT_SCHEMA_VERSION } from "./types";
import { generateId, defaultStyles, calculateMetrics, generateWPBlockMarkup } from "./data";
import { getDefaultStyle } from "./utils/styleBuilder";
import { getTemplate } from "./templates";
import { sanitizeHTML } from "./utils/sanitize";
import { X, ShieldAlert } from "lucide-react";

const DashboardSimulation = lazy(() => import("./components/DashboardSimulation"));
const PerformanceAudit = lazy(() => import("./components/PerformanceAudit"));
const ExportModal = lazy(() => import("./components/ExportModal"));

function AppInner() {
  const {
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
    markAsSaved,
    persistPages,
  } = useAppContext();

  const isWP = useMemo(
    () => typeof window !== "undefined" && (window as any).velocita_wp_config !== undefined,
    []
  );

  const [showPageSettings, setShowPageSettings] = useState(false);
  const [editPageTitle, setEditPageTitle] = useState("");
  const [editPageSlug, setEditPageSlug] = useState("");
  const [editPageStatus, setEditPageStatus] = useState<"publish" | "draft">("publish");

  const metrics = useMemo(() => {
    return calculateMetrics(activeElements);
  }, [activeElements]);

  const rawGutenbergMarkup = useMemo(() => {
    return generateWPBlockMarkup(activeElements);
  }, [activeElements]);

  // --- Page CRUD ---
  const handleCreatePage = useCallback((title: string, slug: string) => {
    const newPageId = `page-${generateId()}`;
    pagesDispatch({
      type: "ADD_PAGE",
      page: {
        id: newPageId,
        title: title || "Nueva Página",
        slug: slug || `nueva-pagina-${generateId()}`,
        status: "draft",
        elements: [
          {
            id: `el-${generateId()}`,
            type: ElementType.SECTION,
            content: {},
            style: getDefaultStyle({
              backgroundColor: "#f8fafc",
              paddingTop: "64px",
              paddingBottom: "64px",
            }),
            children: [
              {
                id: `el-${generateId()}`,
                type: ElementType.HEADING,
                content: { text: title || "Nueva Página" },
                style: getDefaultStyle({ fontSize: "36px", fontWeight: "800", textAlign: "center" }),
              },
              {
                id: `el-${generateId()}`,
                type: ElementType.PARAGRAPH,
                content: { text: "Empieza a diseñar tu página de alto rendimiento." },
                style: getDefaultStyle({ fontSize: "18px", textAlign: "center", textColor: "#64748b" }),
              },
            ],
          },
        ],
        permalink: "",
      },
    });
  }, [pagesDispatch]);

  const handleDeletePage = useCallback(async (pageId: string) => {
    if (pagesState.pages.length <= 1) {
      alert("No puedes eliminar la única página activa del sitio.");
      return;
    }
    if (!window.confirm("¿Estás seguro de que deseas eliminar esta página?")) return;

    if (isWP) {
      const wpConfig = (window as any).velocita_wp_config;
      const formData = new FormData();
      formData.append("action", "velocita_delete_page");
      formData.append("nonce", wpConfig.nonce);
      formData.append("post_id", pageId);
      try {
        const res = await fetch(wpConfig.ajax_url, { method: "POST", body: formData });
        const data = await res.json();
        if (data.success) {
          pagesDispatch({ type: "DELETE_PAGE", pageId });
        } else {
          alert("Error de WordPress: " + (data.data?.message || "No se pudo eliminar"));
        }
      } catch (err) {
        console.error(err);
      }
    } else {
      pagesDispatch({ type: "DELETE_PAGE", pageId });
    }
  }, [pagesState.pages.length, isWP, pagesDispatch]);

  const handleOpenPageSettings = useCallback((pageId: string) => {
    const page = pagesState.pages.find((p) => p.id === pageId);
    if (!page) return;
    setEditPageTitle(page.title);
    setEditPageSlug(page.slug);
    setEditPageStatus(page.status);
    setShowPageSettings(true);
  }, [pagesState.pages]);

  const handleSavePageSettings = useCallback(() => {
    pagesDispatch({
      type: "UPDATE_PAGE",
      pageId: pagesState.activePageId,
      updates: { title: editPageTitle, slug: editPageSlug, status: editPageStatus },
    });
    setShowPageSettings(false);
  }, [pagesState.activePageId, editPageTitle, editPageSlug, editPageStatus, pagesDispatch]);

  // --- Save / Publish ---
  const handleSavePage = useCallback(async () => {
    const activePage = pagesState.pages.find((p) => p.id === pagesState.activePageId);
    if (!activePage) return;

    editorDispatch({ type: "SET_SAVING", saving: true });
    editorDispatch({ type: "SET_SAVE_STATUS", status: null });

    const pageGutenbergMarkup = generateWPBlockMarkup(activePage.elements);
    const wpConfig = (window as any).velocita_wp_config;
    const formData = new FormData();
    formData.append("action", "velocita_save_page");
    formData.append("nonce", wpConfig.nonce);
    const isNewPage = activePage.id.startsWith("page-") || activePage.id === "default-home";
    formData.append("post_id", isNewPage ? "" : activePage.id);
    formData.append("title", activePage.title);
    formData.append("slug", activePage.slug);
    formData.append("elements", JSON.stringify(activePage.elements));
    formData.append("gutenberg_markup", pageGutenbergMarkup);
    formData.append("status", activePage.status);

    try {
      const res = await fetch(wpConfig.ajax_url, { method: "POST", body: formData });
      const data = await res.json();
      if (data.success) {
        if (isNewPage) {
          localStorage.removeItem(`velocita-elements-${pagesState.activePageId}`);
        }
        pagesDispatch({
          type: "UPDATE_PAGE",
          pageId: pagesState.activePageId,
          updates: { id: data.data.post_id, permalink: data.data.permalink },
        });
        pagesDispatch({ type: "SET_ACTIVE_PAGE", pageId: data.data.post_id });
        editorDispatch({ type: "SET_SAVE_STATUS", status: "¡Página publicada con éxito en WordPress!" });
        markAsSaved();
        setTimeout(() => editorDispatch({ type: "SET_SAVE_STATUS", status: null }), 5000);
      } else {
        throw new Error(data.data?.message || "Error al guardar la página");
      }
    } catch (err: any) {
      console.error(err);
      alert("Error al publicar en WordPress: " + err.message);
    } finally {
      editorDispatch({ type: "SET_SAVING", saving: false });
    }
  }, [pagesState, pagesState.pages, pagesState.activePageId, pagesDispatch, editorDispatch, markAsSaved]);

  // --- Element CRUD ---
  const handleAddElement = useCallback((type: ElementType) => {
    pushHistory(activeElements);
    const newEl: PageElement = {
      id: `el-${generateId()}`,
      type,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      content: {
        text: type === ElementType.HEADING ? "Nuevo Encabezado" : type === ElementType.PARAGRAPH ? "Texto de ejemplo optimizado para lectura." : undefined,
        label: type === ElementType.BUTTON ? "Saber Más" : undefined,
        linkUrl: type === ElementType.BUTTON ? "#" : undefined,
        url: type === ElementType.IMAGE ? "https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=800" : undefined,
        alt: type === ElementType.IMAGE ? "Imagen optimizada" : undefined,
        statValue: type === ElementType.STAT_CARD ? "100" : undefined,
        statSuffix: type === ElementType.STAT_CARD ? "%" : undefined,
        queryCategory: type === ElementType.POST_LIST ? "Rendimiento" : undefined,
        queryLimit: type === ElementType.POST_LIST ? 3 : undefined,
        html: type === ElementType.HTML_BLOCK ? "<div style='padding:16px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;color:#166534;text-align:center'>Bloque HTML personalizado</div>" : undefined,
      },
      style: getDefaultStyle({ ...(defaultStyles[type] || {}) }),
    };

    const activeEl = editorState.activeElement;
    if (activeEl && activeEl.type === ElementType.SECTION) {
      setElementsForActivePage((prev) =>
        prev.map((el) =>
          el.id === activeEl.id ? { ...el, children: [...(el.children || []), newEl] } : el
        )
      );
    } else {
      setElementsForActivePage((prev) => [...prev, newEl]);
    }
    editorDispatch({ type: "SELECT_ELEMENT", element: newEl });
  }, [activeElements, pushHistory, editorState.activeElement, setElementsForActivePage, editorDispatch]);

  const handleUpdateElement = useCallback((id: string, updated: Partial<PageElement>) => {
    pushHistory(activeElements);
    setElementsForActivePage((prev) => updateElementRecursive(prev, id, updated));
    editorDispatch({ type: "UPDATE_ELEMENT", id, updated });
  }, [activeElements, pushHistory, setElementsForActivePage, editorDispatch]);

  const handleDeleteElement = useCallback((id: string) => {
    pushHistory(activeElements);
    setElementsForActivePage((prev) => deleteElementRecursive(prev, id));
    editorDispatch({ type: "DELETE_ELEMENT", id });
  }, [activeElements, pushHistory, setElementsForActivePage, editorDispatch]);

  const handleMoveElement = useCallback((id: string, direction: "up" | "down") => {
    pushHistory(activeElements);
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
  }, [activeElements, pushHistory, setElementsForActivePage]);

  const handleClearAll = useCallback(() => {
    pushHistory(activeElements);
    setElementsForActivePage([]);
    editorDispatch({ type: "SELECT_ELEMENT", element: null });
  }, [activeElements, pushHistory, setElementsForActivePage, editorDispatch]);

  // --- Widget update ---
  const handleUpdateWidget = useCallback((id: string, updated: Partial<WPAdminWidget>) => {
    setDashboardWidgets((prev) => prev.map((w) => (w.id === id ? { ...w, ...updated } : w)));
  }, [setDashboardWidgets]);

  // --- AI Block Generation ---
  const handleGenerateAIBlock = useCallback(async (prompt: string, type: string) => {
    editorDispatch({ type: "SET_AI_GENERATING", generating: true });
    editorDispatch({ type: "SET_AI_REPORT", message: null });
    editorDispatch({ type: "SET_SHOW_KEY_ALERT", show: false });

    try {
      const response = await fetch("/api/generate-block", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, blockType: type }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Fallo en la comunicación con el servidor");
      }

      const blockData = await response.json();
      const sanitizedHtml = sanitizeHTML(blockData.renderedHtml || "<div>Bloque IA cargado</div>");

      const newAIBlock: PageElement = {
        id: `ai-el-${generateId()}`,
        type: ElementType.HTML_BLOCK,
        schemaVersion: CURRENT_SCHEMA_VERSION,
        content: { html: sanitizedHtml, text: prompt },
        style: defaultStyles.html_block,
        gutenbergComments: {
          open: blockData.gutenbergMarkup?.split("\n")[0] || "<!-- wp:custom-ai -->",
          close: "<!-- /wp:custom-ai -->",
        },
      };

      setElementsForActivePage((prev) => [...prev, newAIBlock]);
      editorDispatch({ type: "SET_AI_REPORT", message: blockData.accessibilityReport || "Bloque optimizado creado con éxito" });
      editorDispatch({ type: "SELECT_ELEMENT", element: newAIBlock });
    } catch (err: any) {
      console.warn("AI generation error, loading preset fallback:", err);
      editorDispatch({ type: "SET_SHOW_KEY_ALERT", show: true });

      const mockAIBlock: PageElement = {
        id: `ai-el-${generateId()}`,
        type: ElementType.HTML_BLOCK,
        schemaVersion: CURRENT_SCHEMA_VERSION,
        content: {
          html: sanitizeHTML(`<section style="padding:32px 24px;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;text-align:center;max-width:800px;margin:16px auto">
  <h3 style="font-size:20px;font-weight:700;color:#0f172a;margin:0 0 8px">Recomendaciones de Clientes Reales</h3>
  <p style="font-size:14px;color:#64748b;max-width:520px;margin:0 auto 24px">Nuestros clientes han visto un incremento del 240% en su puntuación Core Web Vitals.</p>
</section>`),
          text: prompt,
        },
        style: getDefaultStyle({
          backgroundColor: "#ffffff",
          borderRadius: "12px",
        }),
        gutenbergComments: {
          open: '<!-- wp:group {"tagName":"section","align":"full","backgroundColor":"white"} -->',
          close: "<!-- /wp:group -->",
        },
      };

      setElementsForActivePage((prev) => [...prev, mockAIBlock]);
      editorDispatch({ type: "SELECT_ELEMENT", element: mockAIBlock });
      editorDispatch({ type: "SET_AI_REPORT", message: "Fallback local generado. Agrega tu GEMINI_API_KEY en Settings > Secrets para IA completa." });
    } finally {
      editorDispatch({ type: "SET_AI_GENERATING", generating: false });
    }
  }, [setElementsForActivePage, editorDispatch]);

  // --- Template Import ---
  const handleImportTemplate = useCallback((templateName: string) => {
    const importedElements = getTemplate(templateName as any);
    if (importedElements.length > 0) {
      setElementsForActivePage(importedElements);
      editorDispatch({ type: "SELECT_ELEMENT", element: null });
      editorDispatch({ type: "SET_SAVE_STATUS", status: "¡Plantilla importada con éxito!" });
      setTimeout(() => editorDispatch({ type: "SET_SAVE_STATUS", status: null }), 3000);
    }
  }, [setElementsForActivePage, editorDispatch]);

  // --- Section Layout ---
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
          { id: `el-${generateId()}`, type: ElementType.PARAGRAPH, content: { text: "Haz clic aquí para añadir elementos." }, style: getDefaultStyle({ fontSize: "14px", textAlign: "center", textColor: "#64748b" }) },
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
    setElementsForActivePage((prev) => [...prev, newSection]);
    editorDispatch({ type: "SELECT_ELEMENT", element: newSection });
  }, [setElementsForActivePage, editorDispatch]);

  return (
    <div className="h-screen flex flex-col bg-slate-50 font-sans text-slate-900 overflow-hidden relative" id="app-root">
      {editorState.saveStatus && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 bg-slate-900 text-white font-sans font-bold text-xs px-5 py-3 rounded-xl shadow-2xl z-50 flex items-center space-x-2 border border-slate-800 transition-all animate-bounce">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping"></span>
          <span>{editorState.saveStatus}</span>
        </div>
      )}

      <Header
        activeTab={editorState.activeTab}
        setActiveTab={(tab) => editorDispatch({ type: "SET_TAB", tab })}
        metrics={metrics}
        device={editorState.device}
        setDevice={(device) => editorDispatch({ type: "SET_DEVICE", device })}
        isGenerating={editorState.isGeneratingAI}
        pages={pagesState.pages}
        activePageId={pagesState.activePageId}
        setActivePageId={(id) => pagesDispatch({ type: "SET_ACTIVE_PAGE", pageId: id })}
        onCreatePage={handleCreatePage}
        onOpenPageSettings={handleOpenPageSettings}
        onSavePage={handleSavePage}
        isSaving={editorState.isSaving}
      />

      <div className="flex-1 flex overflow-hidden relative">
        {editorState.showKeyAlert && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-white border-2 border-amber-400 text-slate-800 px-5 py-3.5 rounded-xl shadow-2xl z-50 max-w-md w-full flex items-start space-x-3 transition-all duration-300">
            <ShieldAlert className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
            <div className="flex-1">
              <span className="font-extrabold text-xs text-slate-900 block font-sans">Paso Requerido para Generador de IA</span>
              <p className="text-[11px] text-slate-500 mt-1 leading-normal font-sans">
                Para activar la creación automática de bloques mediante IA, agrega tu clave <strong>GEMINI_API_KEY</strong> en <strong>Settings &gt; Secrets</strong>.
              </p>
            </div>
            <button onClick={() => editorDispatch({ type: "SET_SHOW_KEY_ALERT", show: false })} className="text-slate-400 hover:text-slate-600 p-1">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {editorState.aiReportMessage && (
          <div className="absolute bottom-4 right-4 bg-white border border-slate-200 text-slate-800 px-4 py-3 rounded-lg shadow-xl z-30 max-w-xs flex items-start space-x-2.5 transition-all">
            <div className="w-2 h-2 rounded-full bg-emerald-500 shrink-0 mt-1.5 animate-ping"></div>
            <div>
              <span className="font-bold text-[9px] text-indigo-600 uppercase tracking-wider block font-sans">Reporte de Accesibilidad IA</span>
              <p className="text-[11px] text-slate-500 mt-0.5 leading-normal font-sans">{editorState.aiReportMessage}</p>
            </div>
            <button onClick={() => editorDispatch({ type: "SET_AI_REPORT", message: null })} className="text-slate-400 hover:text-slate-600 shrink-0 p-0.5">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {editorState.activeTab === "editor" && (
          <Sidebar
            onAddElement={handleAddElement}
            activeElement={editorState.activeElement}
            onUpdateElement={handleUpdateElement}
            onDeleteElement={handleDeleteElement}
            onMoveElement={handleMoveElement}
            onGenerateAIBlock={handleGenerateAIBlock}
            isGeneratingAI={editorState.isGeneratingAI}
            onImportTemplate={handleImportTemplate}
          />
        )}

        {editorState.activeTab === "editor" && (
          <Canvas
            elements={activeElements}
            activeElement={editorState.activeElement}
            onSelectElement={(el) => editorDispatch({ type: "SELECT_ELEMENT", element: el })}
            onUpdateElement={handleUpdateElement}
            onDeleteElement={handleDeleteElement}
            onMoveElement={handleMoveElement}
            onAddElement={handleAddElement}
            device={editorState.device}
            onClearAll={handleClearAll}
            wpMetaSimulation={wpMetaSimulation}
            onAddSectionWithLayout={handleAddSectionWithLayout}
          />
        )}

        <Suspense fallback={<div className="flex-1 flex items-center justify-center text-slate-400 text-xs">Cargando...</div>}>
          {editorState.activeTab === "dashboard" && (
            <DashboardSimulation
              widgets={dashboardWidgets}
              onUpdateWidget={handleUpdateWidget}
              metrics={metrics}
              wpMetaSimulation={wpMetaSimulation}
              setWpMetaSimulation={setWpMetaSimulation}
              pages={pagesState.pages}
              activePageId={pagesState.activePageId}
              setActivePageId={(id) => pagesDispatch({ type: "SET_ACTIVE_PAGE", pageId: id })}
              setActiveTab={(tab) => editorDispatch({ type: "SET_TAB", tab })}
              onCreatePage={handleCreatePage}
              onDeletePage={handleDeletePage}
            />
          )}

          {editorState.activeTab === "audit" && (
            <PerformanceAudit metrics={metrics} rawHtmlMarkup={rawGutenbergMarkup} />
          )}

          {editorState.activeTab === "exporter" && (
            <ExportModal rawGutenbergMarkup={rawGutenbergMarkup} pagesData={activeElements} />
          )}
        </Suspense>
      </div>

      {showPageSettings && (
        <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center z-50" id="page-settings-modal">
          <div className="bg-white border border-slate-200 rounded-xl max-w-sm w-full p-5 shadow-2xl flex flex-col space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <span className="font-extrabold text-xs text-slate-800">Ajustes de Página WordPress</span>
              <button onClick={() => setShowPageSettings(false)} className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              <div className="space-y-1">
                <label className="text-[10px] text-slate-500 font-bold block">Título de la Página</label>
                <input type="text" value={editPageTitle} onChange={(e) => setEditPageTitle(e.target.value)} className="w-full bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-indigo-500" placeholder="Ej. Página de Servicios" />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] text-slate-500 font-bold block">Slug de URL (Ruta)</label>
                <input type="text" value={editPageSlug} onChange={(e) => setEditPageSlug(e.target.value)} className="w-full bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-indigo-500 font-mono" placeholder="ej-servicios" />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] text-slate-500 font-bold block">Estado en WordPress</label>
                <select value={editPageStatus} onChange={(e) => setEditPageStatus(e.target.value as any)} className="w-full bg-slate-50 border border-slate-200 rounded px-2 py-1 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-indigo-500">
                  <option value="publish">Publicado (Público)</option>
                  <option value="draft">Borrador (Privado)</option>
                </select>
              </div>
            </div>
            <div className="flex items-center space-x-2 pt-2 border-t border-slate-100 justify-between">
              <button onClick={() => { handleDeletePage(pagesState.activePageId); setShowPageSettings(false); }} className="bg-red-50 hover:bg-red-100 text-red-600 font-bold px-3 py-1.5 rounded-lg text-xs transition-colors flex items-center space-x-1 cursor-pointer">
                <span>Eliminar Página</span>
              </button>
              <div className="flex items-center space-x-2">
                <button onClick={() => setShowPageSettings(false)} className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold px-3 py-1.5 rounded-lg text-xs transition-colors cursor-pointer">Cancelar</button>
                <button onClick={handleSavePageSettings} className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-3 py-1.5 rounded-lg text-xs transition-all shadow-md shadow-indigo-500/10 cursor-pointer">Guardar</button>
              </div>
            </div>
          </div>
        </div>
      )}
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
