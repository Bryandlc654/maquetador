import type { Page, PageStatus } from "../../types";

/**
 * Convierte un summary del servidor (listado de páginas) en `Page` sin pedir
 * el detalle. Los elementos llegan vacíos y `loaded: false` marca que aún hay
 * que hidratar la página antes de editarla.
 */
export interface PageSummaryPayload {
  [key: string]: unknown;
}

export function summaryToPage(raw: PageSummaryPayload | null | undefined): Page {
  const status = (raw?.status as PageStatus | undefined) || "publish";
  return {
    id: String(raw?.id ?? ""),
    title: String(raw?.title ?? ""),
    slug: String(raw?.slug ?? ""),
    status,
    type: (raw?.type as string | undefined) || "page",
    elements: [],
    permalink: String(raw?.permalink ?? ""),
    modified: typeof raw?.modified === "string" ? raw.modified : undefined,
    elementCount: typeof raw?.elementCount === "number" ? raw.elementCount : undefined,
    loaded: false,
    template_type: raw?.template_type as string | undefined,
    popup_enabled: raw?.popup_enabled as boolean | undefined,
  };
}
