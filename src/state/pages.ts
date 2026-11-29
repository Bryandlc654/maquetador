import type { PageElement, AbExperiment } from "../types";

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
  /** Etapa 3: SEO por pagina/entrada (post meta _velocita_seo_*). */
  seoTitle?: string;
  seoDescription?: string;
  seoCanonical?: string;
  seoImageUrl?: string;
  seoNoindex?: boolean;
  /** P2-08: experimento A/B opt-in; undefined en summaries no cargados. */
  abExperiment?: AbExperiment;
  /** P2-05/1.3: summary ligero; el detalle se carga al activar la pagina. */
  elementCount?: number;
  modified?: string;
  /** false = solo summary (elements aun no cargados); undefined/true = cargada. */
  loaded?: boolean;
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
