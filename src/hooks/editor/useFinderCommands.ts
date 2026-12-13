import { useEffect, useMemo } from "react";
import { ComponentRegistry } from "../../core/registry/ComponentRegistry";
import { finderRegistry, type FinderCommand } from "../../finder/FinderRegistry";
import { isWidgetVisibleForPalette } from "../../store/widgetVisibilityStore";
import type { ElementType, Page, SavedTemplate } from "../../types";
import type { EditorCapabilities, EditorDispatch } from "./types";

export interface UseFinderCommandsOptions {
  pages: Page[];
  savedTemplates: SavedTemplate[];
  capabilities: EditorCapabilities;
  woocommerceActive: boolean;
  widgetVisibilityConfigured: boolean;
  disabledWidgets: string[];
  hiddenWidgetRoles: Record<string, string[]>;
  currentWidgetRoles: string[];
  handleSelectPage: (pageId: string) => void;
  handleAddElement: (type: ElementType) => void;
  handleSavePage: () => void | Promise<void>;
  undo: () => void;
  redo: () => void;
  handleRegenerateCSS: () => void | Promise<void>;
  handleImportJson: () => void | Promise<void>;
  handleRestoreBackup: () => void;
  handleReparentSelection: (direction: "into" | "out") => void;
  editorDispatch: EditorDispatch;
  setShowTemplates: (show: boolean) => void;
  setShowPageSettings: (show: boolean) => void;
  setShowPages: (show: boolean) => void;
  setShowSiteSettings: (show: boolean) => void;
  setShowGlobalDesign: (show: boolean) => void;
  setShowClasses: (show: boolean) => void;
  setShowVariables: (show: boolean) => void;
  setShowComponents: (show: boolean) => void;
  setShowElementManager: (show: boolean) => void;
  setShowDesignKit: (show: boolean) => void;
  setShowConditions: (show: boolean) => void;
  setShowPopupTriggers: (show: boolean) => void;
  setShowRevisions: (show: boolean) => void;
  setShowStructure: (show: boolean) => void;
}

/**
 * Comandos del Finder global: páginas, plantillas, widgets, ajustes y
 * acciones. Se registran en `finderRegistry` al cambiar sus dependencias.
 */
export function useFinderCommands({
  pages,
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
}: UseFinderCommandsOptions) {
  const finderCommands = useMemo<FinderCommand[]>(() => {
    const commands: FinderCommand[] = [];
    const typeLabels: Record<string, string> = {
      page: "Página",
      post: "Entrada",
      velocita_layout: "Plantilla de tema",
      velocita_loop_item: "Loop Item",
      velocita_popup: "Popup",
    };

    pages.forEach((page) => {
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
    pages,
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
  ]);

  useEffect(() => {
    finderRegistry.setCommands(finderCommands);
  }, [finderCommands]);

  return finderCommands;
}
