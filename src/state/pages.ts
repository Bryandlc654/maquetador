import type { PageElement } from "../types";

/**
 * Modelo unico de pagina compartido por el store de Zustand y la fachada de
 * compatibilidad (AppContext). Antes vivia duplicado en pagesStore y en el
 * reducer sin usar.
 */
export interface Page {
  id: string;
  title: string;
  slug: string;
  status: "publish" | "draft" | "private" | "pending";
  type?: string;
  elements: PageElement[];
  permalink: string;
  template_type?: string;
  template_conditions?: Array<{ type: string; rule: string; label: string }>;
  layout?: "default" | "canvas" | "full_width";
  hideTitle?: boolean;
  pageTemplate?: string;
  featuredImageId?: number;
  featuredImageUrl?: string;
  popup_triggers?: Record<string, unknown>;
  popup_enabled?: boolean;
  customCss?: string;
  customJsHead?: string;
  customJsBody?: string;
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
