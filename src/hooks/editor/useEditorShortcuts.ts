import { useEffect, useRef, type Dispatch, type SetStateAction } from "react";
import type { PageElement } from "../../types";

export interface UseEditorShortcutsOptions {
  activeElement: PageElement | null;
  selectedIds: string[];
  onDeleteSelection: (ids?: string[]) => void;
  onSelectAll: () => void;
  onDuplicateSelection: () => void;
  onDuplicateElement: (id: string) => void;
  onCopySelection: () => void | Promise<void>;
  onPasteElements: () => void | Promise<void>;
  onMoveSelection: (direction: "up" | "down") => void;
  onReparentSelection: (direction: "into" | "out") => void;
  onCopyStyle: () => void;
  onPasteStyle: () => void;
  setActiveElement: (element: PageElement | null, multi?: boolean) => void;
  setShowFinder: Dispatch<SetStateAction<boolean>>;
}

/**
 * Atajos de teclado del editor (borrar, duplicar, copiar/pegar, mover,
 * reparentar, estilos y Ctrl/Cmd+K del Finder). Ignora inputs y arrastres.
 */
export function useEditorShortcuts({
  activeElement,
  selectedIds,
  onDeleteSelection,
  onSelectAll,
  onDuplicateSelection,
  onDuplicateElement,
  onCopySelection,
  onPasteElements,
  onMoveSelection,
  onReparentSelection,
  onCopyStyle,
  onPasteStyle,
  setActiveElement,
  setShowFinder,
}: UseEditorShortcutsOptions) {
  const activeElementRef = useRef(activeElement);
  activeElementRef.current = activeElement;
  const selectedIdsRef = useRef(selectedIds);
  selectedIdsRef.current = selectedIds;
  const draggingRef = useRef(false);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && (e.key === "k" || e.key === "K")) {
        e.preventDefault();
        setShowFinder((open) => !open);
        return;
      }
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || document.activeElement?.getAttribute("contenteditable") === "true") return;
      if (draggingRef.current) return; // Skip during drag operations
      const el = activeElementRef.current;
      const ids = selectedIdsRef.current;

      if ((e.key === "Delete" || e.key === "Backspace") && ids && ids.length > 0) {
        e.preventDefault();
        onDeleteSelection(ids);
      }
      if (e.key === "Escape") {
        setActiveElement(null);
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a") {
        e.preventDefault();
        onSelectAll();
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "d" && el) {
        e.preventDefault();
        if (ids.length > 1) onDuplicateSelection();
        else onDuplicateElement(el.id);
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "c" && !e.shiftKey) {
        e.preventDefault();
        void onCopySelection();
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "v" && !e.shiftKey) {
        e.preventDefault();
        void onPasteElements();
      }
      if (e.ctrlKey && e.shiftKey && (e.key === "ArrowRight" || e.key === "ArrowLeft") && ids.length > 0) {
        e.preventDefault();
        onReparentSelection(e.key === "ArrowRight" ? "into" : "out");
      }
      if (e.altKey && e.key === "ArrowUp" && ids.length > 0) {
        e.preventDefault();
        onMoveSelection("up");
      }
      if (e.altKey && e.key === "ArrowDown" && ids.length > 0) {
        e.preventDefault();
        onMoveSelection("down");
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "c" && e.shiftKey) { e.preventDefault(); onCopyStyle(); }
      if ((e.ctrlKey || e.metaKey) && e.key === "v" && e.shiftKey) { e.preventDefault(); onPasteStyle(); }
    }
    const onDragStart = () => { draggingRef.current = true; };
    const onDragEnd = () => { draggingRef.current = false; };
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("dragstart", onDragStart);
    window.addEventListener("dragend", onDragEnd);
    return () => { window.removeEventListener("keydown", handleKeyDown); window.removeEventListener("dragstart", onDragStart); window.removeEventListener("dragend", onDragEnd); };
  }, [
    onDeleteSelection,
    onCopyStyle,
    onPasteStyle,
    onDuplicateElement,
    onDuplicateSelection,
    onCopySelection,
    onPasteElements,
    onMoveSelection,
    onReparentSelection,
    onSelectAll,
    setActiveElement,
    setShowFinder,
  ]);
}
