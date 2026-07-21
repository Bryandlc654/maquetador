import { PageElement } from "../types";

export interface Page {
  id: string;
  title: string;
  slug: string;
  status: "publish" | "draft";
  type?: string;
  elements: PageElement[];
  permalink: string;
  template_type?: string;
  template_conditions?: Array<{ type: string; rule: string; label: string }>;
}

export type PagesAction =
  | { type: "SET_PAGES"; pages: Page[] }
  | { type: "ADD_PAGE"; page: Page }
  | { type: "DELETE_PAGE"; pageId: string }
  | { type: "UPDATE_PAGE"; pageId: string; updates: Partial<Page> }
  | { type: "SET_ACTIVE_PAGE"; pageId: string }
  | { type: "SET_PAGE_ELEMENTS"; pageId: string; elements: PageElement[] };

export interface PagesState {
  pages: Page[];
  activePageId: string;
}

export function pagesReducer(state: PagesState, action: PagesAction): PagesState {
  switch (action.type) {
    case "SET_PAGES":
      return { ...state, pages: action.pages };

    case "ADD_PAGE":
      return {
        ...state,
        pages: [...state.pages, action.page],
        activePageId: action.page.id,
      };

    case "DELETE_PAGE": {
      const filtered = state.pages.filter((p) => p.id !== action.pageId);
      if (filtered.length === 0) return state;
      const needsNewActive = state.activePageId === action.pageId;
      return {
        ...state,
        pages: filtered,
        activePageId: needsNewActive ? filtered[0].id : state.activePageId,
      };
    }

    case "UPDATE_PAGE":
      return {
        ...state,
        pages: state.pages.map((p) =>
          p.id === action.pageId ? { ...p, ...action.updates } : p
        ),
      };

    case "SET_ACTIVE_PAGE":
      return { ...state, activePageId: action.pageId };

    case "SET_PAGE_ELEMENTS":
      return {
        ...state,
        pages: state.pages.map((p) =>
          p.id === action.pageId ? { ...p, elements: action.elements } : p
        ),
      };

    default:
      return state;
  }
}
