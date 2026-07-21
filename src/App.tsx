import React, { useMemo, useCallback, useState, useRef, useEffect } from "react";
import { AppProvider, useAppContext, updateElementRecursive, deleteElementRecursive } from "./context/AppContext";
import Header from "./components/Header";
import Sidebar from "./components/Sidebar";
import Canvas from "./components/Canvas";
import StructurePanel from "./components/StructurePanel";
import { GlobalDesignPanel } from "./components/inspector/GlobalDesignPanel";
import { SavedTemplatesPanel } from "./components/SavedTemplatesPanel";
import { initWidgetRegistry } from "./utils/initWidgets";
import { doAction } from "./utils/hooks";
import { ElementType, PageElement, CURRENT_SCHEMA_VERSION } from "./types";
import { generateId, defaultStyles, generateWPBlockMarkup } from "./data";
import { getDefaultStyle } from "./utils/styleBuilder";

initWidgetRegistry();

function AppInner() {
  const [showStructure, setShowStructure] = useState(false);
  const [showGlobalDesign, setShowGlobalDesign] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);
  const [autoSaveStatus, setAutoSaveStatus] = useState<"idle" | "saving" | "saved">("idle");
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
    undo,
    redo,
    canUndo,
    canRedo,
  } = useAppContext();

  const isWP = useMemo(
    () => typeof window !== "undefined" && (window as any).velocita_wp_config !== undefined,
    []
  );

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
        editorDispatch({ type: "SET_SAVE_STATUS", status: "Pagina publicada con exito!" });
        markAsSaved();
        setTimeout(() => editorDispatch({ type: "SET_SAVE_STATUS", status: null }), 5000);
      } else {
        throw new Error(data.data?.message || "Error al guardar la pagina");
      }
    } catch (err: any) {
      console.error(err);
      alert("Error al publicar en WordPress: " + err.message);
    } finally {
      editorDispatch({ type: "SET_SAVING", saving: false });
    }
  }, [pagesState, pagesState.pages, pagesState.activePageId, pagesDispatch, editorDispatch, markAsSaved]);

  // --- Element CRUD ---
  const handleAddElement = useCallback((type: ElementType, parentId?: string, insertIndex?: number) => {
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
        queryCategory: type === ElementType.POST_LIST ? "Rendimiento" : undefined,
        queryLimit: type === ElementType.POST_LIST ? 3 : undefined,
        html: type === ElementType.HTML_BLOCK ? "<div style='padding:16px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;color:#166534;text-align:center'>Bloque HTML personalizado</div>" : undefined,
      },
      style: getDefaultStyle(baseStyle),
      children: type === ElementType.CAROUSEL ? [{ id: `el-${generateId()}`, type: ElementType.SECTION, content: {}, style: getDefaultStyle({ minHeight: "200px", backgroundColor: "#6366f1", paddingTop: "60px", paddingBottom: "60px", borderRadius: "0px" }), children: [{ id: `el-${generateId()}`, type: ElementType.HEADING, content: { text: "Diapositiva 1" }, style: getDefaultStyle({ fontSize: "28px", fontWeight: "800", textAlign: "center", textColor: "#ffffff" }) }, { id: `el-${generateId()}`, type: ElementType.PARAGRAPH, content: { text: "Contenido de la diapositiva." }, style: getDefaultStyle({ fontSize: "16px", textAlign: "center", textColor: "rgba(255,255,255,0.8)" }) }] }] : undefined,
    };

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
    setAutoSaveStatus("saving"); setTimeout(() => setAutoSaveStatus("saved"), 1500);
  }, [activeElements, pushHistory, setElementsForActivePage, editorDispatch]);

  const handleUpdateElement = useCallback((id: string, updated: Partial<PageElement>) => {
    try { localStorage.setItem("velocita-backup", JSON.stringify(activeElements)); } catch {}
    pushHistory(activeElements);
    setElementsForActivePage((prev) => updateElementRecursive(prev, id, updated));
    editorDispatch({ type: "UPDATE_ELEMENT", id, updated });
  }, [activeElements, pushHistory, setElementsForActivePage, editorDispatch]);

  const handleDeleteElement = useCallback((id: string) => {
    try { localStorage.setItem("velocita-backup", JSON.stringify(activeElements)); } catch {}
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

  const handleMoveElementTo = useCallback((elementId: string, targetParentId: string | undefined, insertIndex: number) => {
    pushHistory(activeElements);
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
            const at = Math.min(insertIndex, children.length);
            return { ...el, children: [...children.slice(0, at), extracted!, ...children.slice(at)] };
          }
          if (el.children) { return { ...el, children: insert(el.children) }; }
          return el;
        });
      }
      const at = Math.min(insertIndex, list.length);
      return [...list.slice(0, at), extracted!, ...list.slice(at)];
    }

    setElementsForActivePage((prev) => {
      const newList = extract(prev);
      if (!extracted) return prev; // Element not found, abort
      const result = insert(newList);
      // Safety: if result is empty but prev wasn't, restore
      if (result.length === 0 && prev.length > 0) { console.error("[Velocita] handleMoveElementTo prevented data loss"); return prev; }
      try { localStorage.setItem("velocita-elements-backup", JSON.stringify(prev)); } catch {}
      return result;
    });
    if (extracted) editorDispatch({ type: "SELECT_ELEMENT", element: extracted });
  }, [activeElements, pushHistory, setElementsForActivePage, editorDispatch]);

  const handleClearAll = useCallback(() => {
    pushHistory(activeElements);
    setElementsForActivePage([]);
    editorDispatch({ type: "SELECT_ELEMENT", element: null });
  }, [activeElements, pushHistory, setElementsForActivePage, editorDispatch]);

  const handleRegenerateCSS = useCallback(async () => {
    const wpConfig = (window as any).velocita_wp_config;
    if (!wpConfig) return;
    const formData = new FormData();
    formData.append("action", "velocita_regenerate_css");
    formData.append("nonce", wpConfig.nonce);
    try {
      const res = await fetch(wpConfig.ajax_url, { method: "POST", body: formData });
      const data = await res.json();
      if (data.success) alert("CSS regenerado: " + data.data.deleted + " archivos eliminados, " + data.data.regenerated + " regenerados.");
    } catch { alert("Error al regenerar CSS."); }
  }, []);

  const handleRestoreBackup = useCallback(() => {
    try {
      const backup = localStorage.getItem("velocita-backup");
      if (backup) {
        const elements = JSON.parse(backup);
        if (Array.isArray(elements) && elements.length > 0) {
          pushHistory(activeElements);
          setElementsForActivePage(elements);
          alert("Backup restaurado con " + elements.length + " elementos.");
          return;
        }
      }
      alert("No hay backup disponible.");
    } catch { alert("Error al restaurar backup."); }
  }, [activeElements, pushHistory, setElementsForActivePage]);

  const handleCopyStyle = useCallback(() => {
    const el = editorState.activeElement;
    if (el) copiedStyleRef.current = { ...el.style };
  }, [editorState.activeElement]);

  const handlePasteStyle = useCallback(() => {
    const style = copiedStyleRef.current;
    const el = editorState.activeElement;
    if (style && el) {
      pushHistory(activeElements);
      handleUpdateElement(el.id, { style: { ...el.style, ...style } });
    }
  }, [editorState.activeElement, activeElements, pushHistory, handleUpdateElement]);

  // Keyboard shortcuts
  const activeElementRef = useRef(editorState.activeElement);
  activeElementRef.current = editorState.activeElement;
  const activeElementsRef = useRef(activeElements);
  activeElementsRef.current = activeElements;
  const draggingRef = useRef(false);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || document.activeElement?.getAttribute("contenteditable") === "true") return;
      if (draggingRef.current) return; // Skip during drag operations
      const el = activeElementRef.current;
      if ((e.key === "Delete" || e.key === "Backspace") && el) {
        e.preventDefault();
        handleDeleteElement(el.id);
      }
      if (e.key === "Escape") {
        editorDispatch({ type: "SELECT_ELEMENT", element: null });
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "d" && el) {
        e.preventDefault();
        pushHistory(activeElementsRef.current);
        const clone: PageElement = JSON.parse(JSON.stringify(el));
        clone.id = `el-${generateId()}`;
        const parentId = findParentId(activeElementsRef.current, el.id);
        if (parentId) {
          const parent = findElement(activeElementsRef.current, parentId);
          if (parent) {
            const children = [...(parent.children || [])];
            const idx = children.findIndex((c) => c.id === el.id);
            children.splice(idx + 1, 0, clone);
            handleUpdateElement(parentId, { children });
          }
        } else {
          const copy = [...activeElementsRef.current];
          const idx = copy.findIndex((c) => c.id === el.id);
          copy.splice(idx + 1, 0, clone);
          setElementsForActivePage(copy);
        }
        editorDispatch({ type: "SELECT_ELEMENT", element: clone });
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
  }, [handleDeleteElement, handleUpdateElement, handleCopyStyle, handlePasteStyle, pushHistory, setElementsForActivePage, editorDispatch]);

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
    setElementsForActivePage((prev) => [...prev, newSection]);
    editorDispatch({ type: "SELECT_ELEMENT", element: newSection });
  }, [setElementsForActivePage, editorDispatch]);

  const activePage = pagesState.pages.find((p) => p.id === pagesState.activePageId);

  const TEMPLATE_LABELS: Record<string, string> = {
    header: 'Cabecera', footer: 'Pie de pagina', single: 'Entrada individual',
    archive: 'Archivo', '404': 'Pagina 404',
  };

  return (
    <div className="h-screen flex flex-col bg-slate-50 font-sans text-slate-900 overflow-hidden relative" id="app-root">
      {editorState.saveStatus && (
        <div className="absolute top-14 left-1/2 -translate-x-1/2 bg-slate-900 text-white text-xs px-4 py-2 rounded-lg z-50 shadow-lg">
          {editorState.saveStatus}
        </div>
      )}

      <Header onSavePage={handleSavePage} isSaving={editorState.isSaving}
        isTemplate={activePage?.type === 'velocita_layout'}
        templateType={activePage?.template_type}
        templateLabel={activePage?.template_type ? TEMPLATE_LABELS[activePage.template_type] : undefined}
        onToggleStructure={() => setShowStructure((p) => !p)}
        showStructure={showStructure}
        onToggleDesign={() => setShowGlobalDesign((p) => !p)}
        showDesign={showGlobalDesign}
        onToggleTemplates={() => setShowTemplates((p) => !p)}
        showTemplates={showTemplates}
        autoSaveStatus={autoSaveStatus}
        onRegenerateCSS={handleRegenerateCSS}
        onRestore={handleRestoreBackup}
        canUndo={canUndo}
        canRedo={canRedo}
        onUndo={undo}
        onRedo={redo}
        device={editorState.device}
        onDeviceChange={(d) => editorDispatch({ type: "SET_DEVICE", device: d })}
      />

      <div className="flex-1 flex overflow-hidden relative">
        <Sidebar
          onAddElement={handleAddElement}
          activeElement={editorState.activeElement}
          onUpdateElement={handleUpdateElement}
          onDeleteElement={handleDeleteElement}
          onMoveElement={handleMoveElement}
          onSelectElement={(el) => editorDispatch({ type: "SELECT_ELEMENT", element: el })}
          onGenerateAIBlock={async () => {}}
          isGeneratingAI={false}
          onImportTemplate={() => {}}
        />

        <div className="flex-1 relative overflow-hidden flex flex-col">
          <Canvas
            elements={activeElements}
            activeElement={editorState.activeElement}
            onSelectElement={(el) => editorDispatch({ type: "SELECT_ELEMENT", element: el })}
            onUpdateElement={handleUpdateElement}
            onDeleteElement={handleDeleteElement}
            onMoveElement={handleMoveElement}
            onMoveElementTo={handleMoveElementTo}
            onAddElement={handleAddElement}
            device={editorState.device}
            onClearAll={handleClearAll}
            wpMetaSimulation={{ site_title: "Velocita Web Core", post_title: "Guia de WordPress de Alto Rendimiento", post_author: "Velocita Core Developer", post_date: "18 de Julio de 2026", post_excerpt: "Descubre como optimizar tu sitio WordPress al maximo rendimiento.", post_featured_image: "https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=600", post_categories: "Rendimiento, WordPress", site_tagline: "Velocidad Extrema sin Sacrificar Diseno", custom_meta: "Optimizacion: 99.8%", acf_text: "Valor de ACF personalizado", acf_image: "https://images.unsplash.com/photo-1486312338219-ce68d2c6f44d?w=400", acf_url: "https://ejemplo.com/landing", woo_price: "$49.99", woo_title: "Producto Premium" }}
            onAddSectionWithLayout={handleAddSectionWithLayout}
            onCopyStyle={handleCopyStyle}
            onPasteStyle={handlePasteStyle}
            hasCopiedStyle={copiedStyleRef.current !== null}
          />
          {showStructure && (
            <StructurePanel
              elements={activeElements}
              onClose={() => setShowStructure(false)}
              onSelectElement={(el) => editorDispatch({ type: "SELECT_ELEMENT", element: el })}
              onDeleteElement={handleDeleteElement}
              onMoveElementTo={handleMoveElementTo}
            />
          )}
        </div>
      </div>
      {showGlobalDesign && <GlobalDesignPanel onClose={() => setShowGlobalDesign(false)} />}
      {showTemplates && (
        <SavedTemplatesPanel
          onClose={() => setShowTemplates(false)}
          onInsert={(elements) => {
            setElementsForActivePage((prev) => [...prev, ...JSON.parse(JSON.stringify(elements))]);
            setShowTemplates(false);
          }}
        />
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
