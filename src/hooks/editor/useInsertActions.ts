import { useCallback } from "react";
import { generateId } from "../../data";
import { getTemplate, type TemplateName } from "../../templates";
import { getStarterKit, type StarterKitId } from "../../templates/starterKits";
import type { MarketplaceTemplate } from "../../templates/marketplace";
import { ElementType, type PageElement } from "../../types";
import { cloneWithNewIds } from "../../utils/elementTree";
import { getDefaultStyle } from "../../utils/styleBuilder";
import { notifyWarning } from "../../utils/notify";
import { __ } from "../../i18n";
import type {
  EditorDispatch,
  PushHistory,
  SetElementsForActivePage,
} from "./types";

export interface UseInsertActionsOptions {
  woocommerceActive: boolean;
  pushHistory: PushHistory;
  setElementsForActivePage: SetElementsForActivePage;
  setActiveElement: (element: PageElement | null, multi?: boolean) => void;
  setSelectedIds: (ids: string[], active?: PageElement | null) => void;
  editorDispatch: EditorDispatch;
}

/** Inserciones de layouts, plantillas, starter kits y secciones del marketplace. */
export function useInsertActions({
  woocommerceActive,
  pushHistory,
  setElementsForActivePage,
  setActiveElement,
  setSelectedIds,
  editorDispatch,
}: UseInsertActionsOptions) {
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

  return {
    handleAddSectionWithLayout,
    handleImportTemplate,
    handleUseStarterKit,
    handleUseMarketplaceTemplate,
  };
}
