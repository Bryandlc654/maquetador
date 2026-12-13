import { Suspense, lazy, useMemo } from "react";
import { initWidgetRegistry } from "./utils/initWidgets";
import { useUIStore } from "./store/uiStore";
import { useTemplatesStore } from "./store/templatesStore";
import { AppProvider, useAppContext } from "./context/AppContext";
import { useSelectionStore } from "./store/selectionStore";
import { cloneWithNewIds } from "./utils/elementTree";
import { useThemeStore, customFontsCSS, siteGlobalCSS, themeStyleCSS, themeVariablesCSS } from "./store/themeStore";
import { globalClassesCSS, useClassesStore } from "./store/classesStore";
import { useVariablesStore, variablesDeclarations } from "./store/variablesStore";
import { sanitizePageCss } from "./utils/customAttributes";
import { useEditorDirection } from "./hooks/useEditorDirection";
import { useWidgetVisibilityStore } from "./store/widgetVisibilityStore";
import { useEditorModals } from "./hooks/editor/useEditorModals";
import { useElementActions } from "./hooks/editor/useElementActions";
import { useInsertActions } from "./hooks/editor/useInsertActions";
import { useLinkedEntities } from "./hooks/editor/useLinkedEntities";
import { usePagePersistence } from "./hooks/editor/usePagePersistence";
import { usePageActions } from "./hooks/editor/usePageActions";
import { useFinderCommands } from "./hooks/editor/useFinderCommands";
import { useEditorShortcuts } from "./hooks/editor/useEditorShortcuts";
import { ComponentEditingBanner, TemplateEditingBanner } from "./components/editor/EditingBanners";
import Header from "./components/Header";
import Sidebar from "./components/Sidebar";
import { StarterKits } from "./components/StarterKits";
import Canvas from "./components/Canvas";
import StructurePanel from "./components/StructurePanel";
import { Finder } from "./components/Finder";
import { __ } from "./i18n";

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

function AppInner() {
  const editorDirection = useEditorDirection();
  const {
    showStructure, setShowStructure,
    showGlobalDesign, setShowGlobalDesign,
    showClasses, setShowClasses,
    showVariables, setShowVariables,
    showComponents, setShowComponents,
    showSiteSettings, setShowSiteSettings,
    showTemplates, setShowTemplates,
    showConditions, setShowConditions,
    showRevisions, setShowRevisions,
    showPopupTriggers, setShowPopupTriggers,
    showPageSettings, setShowPageSettings,
    showPages, setShowPages,
    showFinder, setShowFinder,
    showElementManager, setShowElementManager,
    showDesignKit, setShowDesignKit,
    showMarketplace, setShowMarketplace,
  } = useEditorModals();

  const previewContext = useUIStore((state) => state.previewContext);
  const savedTemplates = useTemplatesStore((state) => state.templates);
  const autoSaveState = useUIStore((state) => state.autoSaveState);
  const autoSaveAt = useUIStore((state) => state.autoSaveAt);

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

  // Element Manager: catalogo por sitio/rol (solo paleta y Finder).
  const widgetVisibilityConfigured = useWidgetVisibilityStore((state) => state.configured);
  const disabledWidgets = useWidgetVisibilityStore((state) => state.disabled);
  const hiddenWidgetRoles = useWidgetVisibilityStore((state) => state.hiddenRoles);
  const currentWidgetRoles = useWidgetVisibilityStore((state) => state.currentRoles);

  const {
    clipboardCount,
    copiedStyleRef,
    handleAddElement,
    handleUpdateElement,
    handleDeleteElement,
    handleDuplicateElement,
    handleDeleteSelection,
    handleDuplicateSelection,
    handleMoveSelection,
    handleReparentSelection,
    handleCopySelection,
    handlePasteElements,
    handleMoveElement,
    handleMoveElementTo,
    handleSelectAll,
    handleClearAll,
    handleCopyStyle,
    handlePasteStyle,
  } = useElementActions({
    activeElements,
    activeElement,
    treeActiveElement: editorState.activeElement,
    activePageId: pagesState.activePageId,
    canUseCodeWidgets: capabilities.code,
    pushHistory,
    setElementsForActivePage,
    editorDispatch,
    setActiveElement,
    setSelectedIds,
  });

  const {
    handleAddSectionWithLayout,
    handleImportTemplate,
    handleUseStarterKit,
    handleUseMarketplaceTemplate,
  } = useInsertActions({
    woocommerceActive,
    pushHistory,
    setElementsForActivePage,
    setActiveElement,
    setSelectedIds,
    editorDispatch,
  });

  const {
    componentEditing,
    templateEditing,
    getSelectedElements,
    handleInsertComponent,
    handleInsertGlobal,
    handleComponentCreated,
    handleUnlinkComponent,
    handleSyncGlobal,
    startComponentEdit,
    finishComponentEdit,
    saveComponentEdits,
    handleInsertLinkedTemplate,
    startTemplateEdit,
    finishTemplateEdit,
    saveTemplateEdits,
    isEditingLinkedEntity,
    saveActiveLinkedEntity,
  } = useLinkedEntities({
    activeElements,
    treeActiveElement: editorState.activeElement,
    selectedIds,
    activePageId: pagesState.activePageId,
    pagesDispatch,
    editorDispatch,
    pushHistory,
    setElementsForActivePage,
    setActiveElement,
    setShowComponents,
    setShowTemplates,
    updateElement: handleUpdateElement,
  });

  const {
    handleSavePage,
    handleRegenerateCSS,
    handleRestoreBackup,
    handleImportJson,
    handleExportJSON,
    handleExportHTML,
    handleExportKit,
    handleImportKit,
  } = usePagePersistence({
    pagesState,
    pagesDispatch,
    editorDispatch,
    activeElements,
    activePageId: pagesState.activePageId,
    canImport: capabilities.import,
    canExport: capabilities.export,
    pushHistory,
    setElementsForActivePage,
    markAsSaved,
    cancelAutosave,
    persistPages,
    isEditingLinkedEntity,
    saveActiveLinkedEntity,
  });

  const {
    activePage,
    pageTemplates,
    handlePageSettingsChange,
    handleSelectPage,
    handleCreatePage,
    handleDuplicatePage,
    handleTrashPage,
    handleSearchPages,
  } = usePageActions({
    pagesState,
    pagesDispatch,
    editorDispatch,
    setActiveElement,
    setShowPages,
    setShowPageSettings,
    isWP,
  });

  useFinderCommands({
    pages: pagesState.pages,
    savedTemplates,
    capabilities,
    woocommerceActive,
    widgetVisibilityConfigured,
    disabledWidgets,
    hiddenWidgetRoles,
    currentWidgetRoles,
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
    setShowTemplates,
    setShowPageSettings,
    setShowPages,
    setShowSiteSettings,
    setShowGlobalDesign,
    setShowClasses,
    setShowVariables,
    setShowComponents,
    setShowElementManager,
    setShowDesignKit,
    setShowConditions,
    setShowPopupTriggers,
    setShowRevisions,
    setShowStructure,
  });

  useEditorShortcuts({
    activeElement,
    selectedIds,
    onDeleteSelection: handleDeleteSelection,
    onSelectAll: handleSelectAll,
    onDuplicateSelection: handleDuplicateSelection,
    onDuplicateElement: handleDuplicateElement,
    onCopySelection: handleCopySelection,
    onPasteElements: handlePasteElements,
    onMoveSelection: handleMoveSelection,
    onReparentSelection: handleReparentSelection,
    onCopyStyle: handleCopyStyle,
    onPasteStyle: handlePasteStyle,
    setActiveElement,
    setShowFinder,
  });

  const pageLoadError = pageLoad?.status === "error" && pageLoad.pageId === pagesState.activePageId;
  const pageIsLoading = !!activePage && activePage.loaded === false && !pageLoadError;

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

      {componentEditing && (
        <ComponentEditingBanner
          title={componentEditing.title}
          onSave={() => void saveComponentEdits()}
          onExit={finishComponentEdit}
        />
      )}

      {templateEditing && (
        <TemplateEditingBanner
          title={templateEditing.title}
          onSave={() => void saveTemplateEdits()}
          onExit={finishTemplateEdit}
        />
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
