import type { Command } from "../core/commands/Command";
import type { PageElement } from "../types";

/**
 * Acciones y estado del editor. El estado real vive en los stores de Zustand
 * (selection, ui, history, canvas); estas acciones se mantienen como contrato
 * de compatibilidad para los consumidores existentes.
 */
export type EditorAction =
  | { type: "SELECT_ELEMENT"; element: PageElement | null }
  | { type: "UPDATE_ELEMENT"; id: string; updated: Partial<PageElement> }
  | { type: "DELETE_ELEMENT"; id: string }
  | { type: "MOVE_ELEMENT"; id: string; direction: "up" | "down" }
  | { type: "DUPLICATE_ELEMENT"; id: string }
  | { type: "SET_DEVICE"; device: "desktop" | "tablet" | "mobile" }
  | { type: "SET_TAB"; tab: "editor" | "dashboard" | "audit" | "exporter" }
  | { type: "SET_AI_GENERATING"; generating: boolean }
  | { type: "SET_AI_REPORT"; message: string | null }
  | { type: "SET_SHOW_KEY_ALERT"; show: boolean }
  | { type: "SET_SAVING"; saving: boolean }
  | { type: "SET_SAVE_STATUS"; status: string | null }
  | { type: "SET_HISTORY"; past: Command[]; future: Command[] }
  | { type: "UNDO"; elements: PageElement[] }
  | { type: "REDO"; elements: PageElement[] }
  | { type: "SET_DIRTY"; dirty: boolean };

export interface EditorState {
  activeElement: PageElement | null;
  selectedIds?: string[];
  device: "desktop" | "tablet" | "mobile";
  activeTab: "editor" | "dashboard" | "audit" | "exporter";
  isGeneratingAI: boolean;
  aiReportMessage: string | null;
  showKeyAlert: boolean;
  isSaving: boolean;
  saveStatus: string | null;
  isDirty: boolean;
  historyPast: Command[];
  historyFuture: Command[];
}

export function updateElementRecursive(
  list: PageElement[],
  id: string,
  updated: Partial<PageElement>,
): PageElement[] {
  return list.map((el) => {
    if (el.id === id) return { ...el, ...updated };
    if (el.children) {
      return { ...el, children: updateElementRecursive(el.children, id, updated) };
    }
    return el;
  });
}

export function deleteElementRecursive(list: PageElement[], id: string): PageElement[] {
  return list
    .filter((el) => el.id !== id)
    .map((el) =>
      el.children ? { ...el, children: deleteElementRecursive(el.children, id) } : el,
    );
}
