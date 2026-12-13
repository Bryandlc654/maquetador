import { useCallback, useRef, useState } from "react";
import { ClipboardEngine } from "../../core/clipboard/ClipboardEngine";
import { UpdateElementCommand } from "../../core/commands/UpdateElementCommand";
import { useCanvasStore } from "../../store/canvasStore";
import { useHistoryStore } from "../../store/historyStore";
import { usePagesStore } from "../../store/pagesStore";
import { useSelectionStore } from "../../store/selectionStore";
import { useUIStore } from "../../store/uiStore";
import { deleteElementRecursive } from "../../state/editor";
import { ElementType, type PageElement } from "../../types";
import { saveEditorBackup } from "../../utils/editorBackup";
import {
  appendChildrenRecursive,
  cloneWithNewIds,
  collectAllIds,
  collectTopLevelSelected,
  deleteElementsRecursive,
  duplicateElementsRecursive,
  isNestableElement,
  moveElementsRecursive,
  reparentElement,
} from "../../utils/elementTree";
import { doAction } from "../../utils/hooks";
import { mergeLocalOverrides } from "../../utils/styleBuilder";
import { __ } from "../../i18n";
import { buildNewElement } from "../../components/editor/elementDefaults";
import {
  findElementById,
  findParentId,
  insertElementAt,
  moveElementTo,
  moveElementWithinList,
} from "../../components/editor/elementTreeOps";
import type {
  EditorDispatch,
  PushHistory,
  SetElementsForActivePage,
} from "./types";

export interface UseElementActionsOptions {
  activeElements: PageElement[];
  activeElement: PageElement | null;
  /** Elemento activo resuelto contra el árbol vivo (para copiar estilos). */
  treeActiveElement: PageElement | null;
  activePageId: string;
  canUseCodeWidgets: boolean;
  pushHistory: PushHistory;
  setElementsForActivePage: SetElementsForActivePage;
  editorDispatch: EditorDispatch;
  setActiveElement: (element: PageElement | null, multi?: boolean) => void;
  setSelectedIds: (ids: string[], active?: PageElement | null) => void;
}

/**
 * CRUD de elementos, selección múltiple, portapapeles y movimientos.
 *
 * Cada callback conserva el orden exacto de operaciones del código original:
 * backup local -> historial -> mutación -> selección/avisos.
 */
export function useElementActions({
  activeElements,
  activeElement,
  treeActiveElement,
  activePageId,
  canUseCodeWidgets,
  pushHistory,
  setElementsForActivePage,
  editorDispatch,
  setActiveElement,
  setSelectedIds,
}: UseElementActionsOptions) {
  const [clipboardCount, setClipboardCount] = useState(() => ClipboardEngine.getMemoryCount());
  const copiedStyleRef = useRef<Partial<PageElement["style"]> | null>(null);

  const handleAddElement = useCallback((type: ElementType, parentId?: string, insertIndex?: number) => {
    // Etapa 2D: Shortcode solo para usuarios con capacidad `code`.
    if (type === ElementType.SHORTCODE && !canUseCodeWidgets) return;
    pushHistory(activeElements);
    const newEl = buildNewElement(type, {
      nested: type === ElementType.SECTION && !!parentId,
    });
    setElementsForActivePage((prev) =>
      insertElementAt(prev, newEl, { parentId, index: insertIndex }),
    );
    editorDispatch({ type: "SELECT_ELEMENT", element: newEl });
    doAction("velocita/element/created", newEl);
  }, [activeElements, canUseCodeWidgets, pushHistory, setElementsForActivePage, editorDispatch]);

  const handleUpdateElement = useCallback((id: string, updated: Partial<PageElement>) => {
    saveEditorBackup(useCanvasStore.getState().elements, usePagesStore.getState().activePageId);

    // Capture the previous values of every updated key from the *live* tree,
    // including nested children (the old lookup only covered two levels).
    const prevEl = findElementById(useCanvasStore.getState().elements, id);
    const previous: Partial<PageElement> = {};
    if (prevEl) {
      for (const key of Object.keys(updated) as Array<keyof PageElement>) {
        (previous as Record<string, unknown>)[key as string] = prevEl[key];
      }
    }

    useHistoryStore.getState().executeCommand(new UpdateElementCommand(id, previous, updated));
    useUIStore.getState().setDirty(true);
  }, []);

  const handleDeleteElement = useCallback((id: string) => {
    saveEditorBackup(useCanvasStore.getState().elements, usePagesStore.getState().activePageId);
    pushHistory();
    setElementsForActivePage((prev) => deleteElementRecursive(prev, id));
    editorDispatch({ type: "DELETE_ELEMENT", id });
    setActiveElement(null);
  }, [pushHistory, setElementsForActivePage, editorDispatch, setActiveElement]);

  const handleDuplicateElement = useCallback((id: string) => {
    saveEditorBackup(useCanvasStore.getState().elements, usePagesStore.getState().activePageId);
    const el = findElementById(useCanvasStore.getState().elements, id);
    if (!el) return;
    const clone = cloneWithNewIds(el);
    const parentId = findParentId(useCanvasStore.getState().elements, el.id);
    if (parentId) {
      const parent = findElementById(useCanvasStore.getState().elements, parentId);
      if (parent) {
        const children = [...(parent.children || [])];
        const idx = children.findIndex((c) => c.id === el.id);
        children.splice(idx + 1, 0, clone);
        // `handleUpdateElement` ya registra un unico UpdateElementCommand.
        // El pushHistory previo anadia un segundo paso y hacia falta pulsar
        // undo dos veces (la segunda no cambiaba nada) tras duplicar un hijo.
        handleUpdateElement(parentId, { children });
      }
    } else {
      pushHistory();
      setElementsForActivePage((prev) => {
        const copy = [...prev];
        const idx = copy.findIndex((c) => c.id === el.id);
        if (idx === -1) return prev;
        copy.splice(idx + 1, 0, clone);
        return copy;
      });
    }
    setActiveElement(clone);
  }, [pushHistory, handleUpdateElement, setElementsForActivePage, setActiveElement]);

  const handleDeleteSelection = useCallback((idsArg?: string[]) => {
    const ids = idsArg || useSelectionStore.getState().selectedIds;
    if (!ids.length) return;
    const current = useCanvasStore.getState().elements;
    const deletable = new Set(
      ids.filter((id) => {
        const element = findElementById(current, id);
        return !!element && !element.isLocked;
      }),
    );
    if (!deletable.size) return;
    saveEditorBackup(current, usePagesStore.getState().activePageId);
    pushHistory();
    setElementsForActivePage((prev) => deleteElementsRecursive(prev, deletable));
    deletable.forEach((id) => editorDispatch({ type: "DELETE_ELEMENT", id }));
    setActiveElement(null);
    editorDispatch({ type: "SET_DIRTY", dirty: true });
  }, [pushHistory, setElementsForActivePage, editorDispatch, setActiveElement]);

  const handleDuplicateSelection = useCallback(() => {
    const selection = new Set(useSelectionStore.getState().selectedIds);
    const current = useCanvasStore.getState().elements;
    let topLevel = collectTopLevelSelected(current, selection);
    if (!topLevel.length && activeElement) {
      const single = findElementById(current, activeElement.id);
      if (single) topLevel = [single];
    }
    if (!topLevel.length) return;
    const ids = new Set(topLevel.map((element) => element.id));
    const clones: PageElement[] = [];
    const result = duplicateElementsRecursive(current, ids, clones);
    if (!clones.length) return;
    pushHistory();
    setElementsForActivePage(result);
    setSelectedIds(clones.map((element) => element.id), clones[0] || null);
    editorDispatch({ type: "SET_DIRTY", dirty: true });
  }, [activeElement, pushHistory, setElementsForActivePage, setSelectedIds, editorDispatch]);

  const handleMoveSelection = useCallback((direction: "up" | "down") => {
    const selection = new Set(useSelectionStore.getState().selectedIds);
    const current = useCanvasStore.getState().elements;
    const topLevel = collectTopLevelSelected(current, selection);
    if (!topLevel.length) return;
    const ids = new Set(topLevel.map((element) => element.id));
    pushHistory();
    setElementsForActivePage(moveElementsRecursive(current, ids, direction));
    editorDispatch({ type: "SET_DIRTY", dirty: true });
  }, [pushHistory, setElementsForActivePage, editorDispatch]);

  /**
   * Reparentado accesible (WCAG 2.5.7): mete el elemento en el contenedor
   * hermano anterior ("into") o lo saca un nivel ("out"). Mantiene la
   * selección, el foco y anuncia el resultado en la región aria-live.
   */
  const handleReparentSelection = useCallback((direction: "into" | "out", elementId?: string) => {
    const selection = useSelectionStore.getState();
    // Si el foco está en Estructura, ese treeitem manda: el store puede
    // conservar una selección anterior tras un drag. Después, selección
    // explícita y activeElement como fallback.
    const treeFocus = typeof document !== "undefined"
      ? document.activeElement?.closest?.("[data-treeitem-id]")?.getAttribute("data-treeitem-id") || ""
      : "";
    const id = elementId || treeFocus || selection.selectedIds[0] || selection.activeElement?.id;
    if (!id) return;
    const current = useCanvasStore.getState().elements;
    const result = reparentElement(current, id, direction);
    if (!result.moved) return;

    const focusWasInTree = typeof document !== "undefined"
      && document.activeElement instanceof Element
      && !!document.activeElement.closest(".velocita-structure-tree");

    pushHistory();
    setElementsForActivePage(result.elements);
    const moved = findElementById(result.elements, id) || null;
    setSelectedIds([id], moved);
    editorDispatch({ type: "SET_DIRTY", dirty: true });

    const destination = direction === "into"
      ? findElementById(result.elements, result.parentId || "")
      : findElementById(result.elements, result.fromParentId || "");
    const typeLabel = destination ? destination.type.replace(/_/g, " ") : __("la raíz");
    editorDispatch({
      type: "SET_SAVE_STATUS",
      status: direction === "into"
        ? `${__("Elemento movido dentro de")} ${typeLabel}`
        : `${__("Elemento movido fuera de")} ${typeLabel}`,
    });
    window.setTimeout(() => editorDispatch({ type: "SET_SAVE_STATUS", status: null }), 2600);

    // Devuelve el foco al elemento movido (canvas o árbol de estructura).
    window.setTimeout(() => {
      const selector = focusWasInTree ? `[data-treeitem-id="${id}"]` : `[data-el-id="${id}"]`;
      document.querySelector<HTMLElement>(selector)?.focus();
    }, 60);
  }, [pushHistory, setElementsForActivePage, setSelectedIds, editorDispatch]);

  const handleCopySelection = useCallback(async () => {
    const current = useCanvasStore.getState().elements;
    const selection = new Set(useSelectionStore.getState().selectedIds);
    let elements = collectTopLevelSelected(current, selection);
    if (!elements.length && activeElement) {
      const single = findElementById(current, activeElement.id);
      if (single) elements = [single];
    }
    if (!elements.length) return;
    const copied = await ClipboardEngine.copyElements(elements, activePageId);
    if (!copied) return;
    setClipboardCount(elements.length);
    editorDispatch({ type: "SET_SAVE_STATUS", status: `${elements.length} elemento${elements.length === 1 ? "" : "s"} copiado${elements.length === 1 ? "" : "s"}` });
    setTimeout(() => editorDispatch({ type: "SET_SAVE_STATUS", status: null }), 2500);
  }, [activeElement, editorDispatch, activePageId]);

  const handlePasteElements = useCallback(async () => {
    const pasted = await ClipboardEngine.pasteElements();
    if (!pasted.length) {
      editorDispatch({ type: "SET_SAVE_STATUS", status: "El portapapeles no contiene elementos de Velocity" });
      setTimeout(() => editorDispatch({ type: "SET_SAVE_STATUS", status: null }), 2500);
      return;
    }
    const current = useCanvasStore.getState().elements;
    const active = useSelectionStore.getState().activeElement;
    const target = active ? findElementById(current, active.id) : undefined;
    const result = target && isNestableElement(target)
      ? appendChildrenRecursive(current, target.id, pasted)
      : [...current, ...pasted];

    pushHistory();
    setElementsForActivePage(result);
    setSelectedIds(pasted.map((element) => element.id), pasted[0] || null);
    setClipboardCount(ClipboardEngine.getMemoryCount());
    editorDispatch({ type: "SET_DIRTY", dirty: true });
    editorDispatch({ type: "SET_SAVE_STATUS", status: `${pasted.length} elemento${pasted.length === 1 ? "" : "s"} pegado${pasted.length === 1 ? "" : "s"}` });
    setTimeout(() => editorDispatch({ type: "SET_SAVE_STATUS", status: null }), 2500);
  }, [pushHistory, setElementsForActivePage, setSelectedIds, editorDispatch]);

  const handleSelectAll = useCallback(() => {
    const current = useCanvasStore.getState().elements;
    const ids = collectAllIds(current);
    if (!ids.length) return;
    setSelectedIds(ids, findElementById(current, ids[0]) || null);
  }, [setSelectedIds]);

  const handleMoveElement = useCallback((id: string, direction: "up" | "down") => {
    pushHistory();
    setElementsForActivePage((prev) => moveElementWithinList(prev, id, direction));
  }, [pushHistory, setElementsForActivePage]);

  const handleMoveElementTo = useCallback((elementId: string, targetParentId: string | undefined, insertIndex: number) => {
    const current = useCanvasStore.getState().elements;
    const result = moveElementTo(current, elementId, targetParentId, insertIndex);
    if (!result.moved) return;
    pushHistory();
    saveEditorBackup(current, usePagesStore.getState().activePageId);
    setElementsForActivePage(result.elements);
    editorDispatch({ type: "SELECT_ELEMENT", element: result.source });
  }, [pushHistory, setElementsForActivePage, editorDispatch]);

  const handleClearAll = useCallback(() => {
    pushHistory(activeElements);
    setElementsForActivePage([]);
    editorDispatch({ type: "SELECT_ELEMENT", element: null });
  }, [activeElements, pushHistory, setElementsForActivePage, editorDispatch]);

  const handleCopyStyle = useCallback(() => {
    const el = treeActiveElement;
    if (!el) return;
    // Copiar solo propiedades visuales: las clases, la clase local y los ids
    // no deben viajar con el estilo.
    const {
      classes: _classes,
      localClass: _localClass,
      localOverrides: _localOverrides,
      responsive: _responsive,
      hover: _hover,
      active: _active,
      focus: _focus,
      visited: _visited,
      checked: _checked,
      customClass: _customClass,
      customCss: _customCss,
      cssId: _cssId,
      htmlTag: _htmlTag,
      ...visual
    } = el.style;
    copiedStyleRef.current = visual;
  }, [treeActiveElement]);

  const handlePasteStyle = useCallback(() => {
    const style = copiedStyleRef.current;
    const el = treeActiveElement;
    if (style && el) {
      pushHistory(activeElements);
      handleUpdateElement(el.id, {
        style: {
          ...el.style,
          ...style,
          localOverrides: mergeLocalOverrides(el.style, style),
        },
      });
    }
  }, [treeActiveElement, activeElements, pushHistory, handleUpdateElement]);

  return {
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
    handleSelectAll,
    handleMoveElement,
    handleMoveElementTo,
    handleClearAll,
    handleCopyStyle,
    handlePasteStyle,
  };
}
