import { useCallback, useRef, useState } from "react";
import { expandComponentInstance, useComponentsStore } from "../../store/componentsStore";
import { useGlobalsStore } from "../../store/globalsStore";
import { useCanvasStore } from "../../store/canvasStore";
import { useHistoryStore } from "../../store/historyStore";
import { usePagesStore } from "../../store/pagesStore";
import { useTemplatesStore } from "../../store/templatesStore";
import { CURRENT_SCHEMA_VERSION, ElementType, type Page, type PageElement, type SavedTemplate } from "../../types";
import { defaultStyles, generateId } from "../../data";
import { getDefaultStyle } from "../../utils/styleBuilder";
import { notifyError } from "../../utils/notify";
import { findElementById } from "../../components/editor/elementTreeOps";
import type {
  EditorDispatch,
  PagesDispatch,
  PushHistory,
  SetElementsForActivePage,
} from "./types";

export interface ComponentEditing {
  id: string;
  title: string;
  returnPageId: string;
}

export interface TemplateEditing {
  id: string;
  title: string;
  returnPageId: string;
}

export interface UseLinkedEntitiesOptions {
  activeElements: PageElement[];
  /** Elemento activo resuelto contra el árbol vivo (editorState.activeElement). */
  treeActiveElement: PageElement | null;
  selectedIds: string[];
  activePageId: string;
  pagesDispatch: PagesDispatch;
  editorDispatch: EditorDispatch;
  pushHistory: PushHistory;
  setElementsForActivePage: SetElementsForActivePage;
  setActiveElement: (element: PageElement | null, multi?: boolean) => void;
  setShowComponents: (show: boolean) => void;
  setShowTemplates: (show: boolean) => void;
  updateElement: (id: string, updated: Partial<PageElement>) => void;
}

/**
 * Componentes reutilizables, widgets globales y plantillas enlazadas:
 * inserción, desvinculación, sincronización y edición en páginas temporales.
 */
export function useLinkedEntities({
  activeElements,
  treeActiveElement,
  selectedIds,
  activePageId,
  pagesDispatch,
  editorDispatch,
  pushHistory,
  setElementsForActivePage,
  setActiveElement,
  setShowComponents,
  setShowTemplates,
  updateElement,
}: UseLinkedEntitiesOptions) {
  const [componentEditing, setComponentEditing] = useState<ComponentEditing | null>(null);
  const [templateEditing, setTemplateEditing] = useState<TemplateEditing | null>(null);
  const componentEditingRef = useRef<ComponentEditing | null>(null);
  componentEditingRef.current = componentEditing;
  const componentSaveRef = useRef<() => Promise<void>>(async () => {});
  const templateEditingRef = useRef<TemplateEditing | null>(null);
  templateEditingRef.current = templateEditing;
  const templateSaveRef = useRef<() => Promise<void>>(async () => {});

  const getSelectedElements = useCallback((): PageElement[] => {
    const ids = selectedIds?.length
      ? selectedIds
      : treeActiveElement
        ? [treeActiveElement.id]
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
  }, [selectedIds, treeActiveElement, activeElements]);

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
    const parent = treeActiveElement;
    const canNest = parent && [ElementType.SECTION, ElementType.CONTAINER, ElementType.COMPONENT].includes(parent.type);
    if (canNest && parent) {
      const parentEl = findElementById(activeElements, parent.id);
      updateElement(parent.id, { children: [...(parentEl?.children || []), element] });
    } else {
      setElementsForActivePage((prev) => [...prev, element]);
    }
    editorDispatch({ type: "SELECT_ELEMENT", element });
  }, [activeElements, treeActiveElement, pushHistory, updateElement, setElementsForActivePage, editorDispatch]);

  const handleInsertComponent = useCallback((componentId: string) => {
    const component = useComponentsStore.getState().components.find((item) => item.id === componentId);
    if (!component) return;
    insertElementIntoCanvas(makeComponentInstance(component.id, component.title));
    setShowComponents(false);
  }, [insertElementIntoCanvas, makeComponentInstance, setShowComponents]);

  const handleInsertGlobal = useCallback((globalId: string) => {
    const global = useGlobalsStore.getState().globals.find((item) => item.globalId === globalId);
    if (!global) return;
    const element: PageElement = JSON.parse(JSON.stringify(global.element));
    element.id = `el-${generateId()}`;
    element.globalId = globalId;
    insertElementIntoCanvas(element);
    setShowComponents(false);
  }, [insertElementIntoCanvas, setShowComponents]);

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
  }, [activeElements, editorDispatch, getSelectedElements, makeComponentInstance, pushHistory, replaceSelectionWithInstance, setActiveElement, setElementsForActivePage, setShowComponents]);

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
    const returnPageId = activePageId;
    pagesDispatch({ type: "ADD_PAGE", page: pseudoPage });
    setComponentEditing({ id: component.id, title: component.title, returnPageId });
    setActiveElement(null);
    setShowComponents(false);
  }, [pagesDispatch, activePageId, setActiveElement, setShowComponents]);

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
    const returnPageId = activePageId;
    pagesDispatch({ type: "ADD_PAGE", page: pseudoPage });
    setTemplateEditing({ id: template.id, title: template.name, returnPageId });
    setActiveElement(null);
    setShowTemplates(false);
  }, [pagesDispatch, activePageId, setActiveElement, setShowTemplates]);

  /** true si hay una plantilla/componente abierta en edición. */
  const isEditingLinkedEntity = useCallback(
    () => !!(templateEditingRef.current || componentEditingRef.current),
    [],
  );

  /** Guarda la entidad enlazada activa; false si no había ninguna en edición. */
  const saveActiveLinkedEntity = useCallback(async (): Promise<boolean> => {
    if (templateEditingRef.current) {
      await templateSaveRef.current();
      return true;
    }
    if (componentEditingRef.current) {
      await componentSaveRef.current();
      return true;
    }
    return false;
  }, []);

  return {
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
  };
}
