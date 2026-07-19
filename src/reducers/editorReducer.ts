import { PageElement } from "../types";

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
  | { type: "SET_HISTORY"; past: PageElement[][]; future: PageElement[][] }
  | { type: "UNDO"; elements: PageElement[] }
  | { type: "REDO"; elements: PageElement[] }
  | { type: "SET_DIRTY"; dirty: boolean };

export interface EditorState {
  activeElement: PageElement | null;
  device: "desktop" | "tablet" | "mobile";
  activeTab: "editor" | "dashboard" | "audit" | "exporter";
  isGeneratingAI: boolean;
  aiReportMessage: string | null;
  showKeyAlert: boolean;
  isSaving: boolean;
  saveStatus: string | null;
  isDirty: boolean;
  historyPast: PageElement[][];
  historyFuture: PageElement[][];
}

export const initialEditorState: EditorState = {
  activeElement: null,
  device: "desktop",
  activeTab: "editor",
  isGeneratingAI: false,
  aiReportMessage: null,
  showKeyAlert: false,
  isSaving: false,
  saveStatus: null,
  isDirty: false,
  historyPast: [],
  historyFuture: [],
};

function updateElementRecursive(
  list: PageElement[],
  id: string,
  updated: Partial<PageElement>
): PageElement[] {
  return list.map((el) => {
    if (el.id === id) return { ...el, ...updated };
    if (el.children)
      return { ...el, children: updateElementRecursive(el.children, id, updated) };
    return el;
  });
}

function deleteElementRecursive(
  list: PageElement[],
  id: string
): PageElement[] {
  return list
    .filter((el) => el.id !== id)
    .map((el) =>
      el.children
        ? { ...el, children: deleteElementRecursive(el.children, id) }
        : el
    );
}

function moveElementRecursive(
  list: PageElement[],
  id: string,
  direction: "up" | "down"
): { list: PageElement[]; moved: boolean } {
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
      const res = moveElementRecursive(el.children, id, direction);
      if (res.moved) {
        moved = true;
        return { ...el, children: res.list };
      }
    }
    return el;
  });

  return { list: updated, moved };
}

function duplicateElementRecursive(
  list: PageElement[],
  id: string
): { list: PageElement[]; duplicated: PageElement | null } {
  let duplicated: PageElement | null = null;

  function cloneWithNewIds(el: PageElement): PageElement {
    const newId = `el-${crypto.randomUUID().replace(/-/g, "").substring(0, 12)}`;
    return {
      ...el,
      id: newId,
      children: el.children?.map(cloneWithNewIds),
    };
  }

  const result = list.flatMap((el) => {
    if (el.id === id) {
      const clone = cloneWithNewIds(el);
      duplicated = clone;
      return [el, clone];
    }
    if (el.children) {
      const childResult = duplicateElementRecursive(el.children, id);
      if (childResult.duplicated) {
        duplicated = childResult.duplicated;
        return [{ ...el, children: childResult.list }];
      }
    }
    return [el];
  });

  return { list: result, duplicated };
}

export function editorReducer(
  state: EditorState,
  action: EditorAction
): EditorState {
  switch (action.type) {
    case "SELECT_ELEMENT":
      return { ...state, activeElement: action.element };

    case "UPDATE_ELEMENT":
      return {
        ...state,
        activeElement:
          state.activeElement?.id === action.id
            ? { ...state.activeElement, ...action.updated }
            : state.activeElement,
      };

    case "DELETE_ELEMENT":
      return {
        ...state,
        activeElement:
          state.activeElement?.id === action.id ? null : state.activeElement,
      };

    case "MOVE_ELEMENT": {
      return state;
    }

    case "DUPLICATE_ELEMENT": {
      return state;
    }

    case "SET_DEVICE":
      return { ...state, device: action.device };

    case "SET_TAB":
      return { ...state, activeTab: action.tab };

    case "SET_AI_GENERATING":
      return { ...state, isGeneratingAI: action.generating };

    case "SET_AI_REPORT":
      return { ...state, aiReportMessage: action.message };

    case "SET_SHOW_KEY_ALERT":
      return { ...state, showKeyAlert: action.show };

    case "SET_SAVING":
      return { ...state, isSaving: action.saving };

    case "SET_SAVE_STATUS":
      return { ...state, saveStatus: action.status };

    case "SET_DIRTY":
      return { ...state, isDirty: action.dirty };

    case "SET_HISTORY":
      return {
        ...state,
        historyPast: action.past,
        historyFuture: action.future,
      };

    case "UNDO":
      return state;

    case "REDO":
      return state;

    default:
      return state;
  }
}

export {
  updateElementRecursive,
  deleteElementRecursive,
  moveElementRecursive,
  duplicateElementRecursive,
};
