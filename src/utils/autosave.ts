import type { PageElement } from "../types";
import type { Page } from "../state/pages";

/**
 * Persistencia local y utilidades puras del autoguardado.
 *
 * Reglas que centraliza este modulo:
 * - Solo las paginas nuevas/no publicadas (`page-*`, `default-home`) viven en
 *   localStorage. Las paginas de WordPress se guardan por REST/AJAX.
 * - Las paginas temporales `component-*` / `template-*` nunca se persisten.
 * - `velocita-published-pages` relaciona el id local de una pagina con el post
 *   id real para que una copia local no resucite tras publicarla.
 *
 * No importa React ni toca el DOM: es consumible desde el editor y desde
 * pruebas unitarias.
 */

export const PAGES_STATE_KEY = "velocita-pages-state";
export const ELEMENTS_KEY_PREFIX = "velocita-elements-";
export const PUBLISHED_PAGES_KEY = "velocita-published-pages";

export interface StoredPagesState {
  pages: Page[];
  activePageId: string;
}

function getStorage(): Storage | null {
  try {
    if (typeof window === "undefined" || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

/**
 * JSON estable: el orden de las claves no cambia la huella. Se usa para
 * comparar el snapshot actual con el ultimo guardado confirmado.
 */
export function stableStringify(value: unknown): string {
  if (value === null || value === undefined) return String(value);
  const type = typeof value;
  if (type === "number" || type === "boolean") return String(value);
  if (type === "string") return JSON.stringify(value);
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(",")}]`;
  }
  if (type === "object") {
    const record = value as Record<string, unknown>;
    const keys = Object.keys(record).sort();
    return `{${keys
      .map((key) => `${JSON.stringify(key)}:${stableStringify(record[key])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value) ?? "null";
}

export function isLocalPageId(pageId: string): boolean {
  return pageId.startsWith("page-") || pageId === "default-home";
}

/** Paginas temporales de edicion: no forman parte del arbol persistente. */
export function isNonPersistablePageId(pageId: string): boolean {
  return pageId.startsWith("component-") || pageId.startsWith("template-");
}

export function readPublishedPages(): Record<string, string> {
  const storage = getStorage();
  if (!storage) return {};
  try {
    const raw = storage.getItem(PUBLISHED_PAGES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const map: Record<string, string> = {};
    for (const [localId, postId] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof postId === "string" || typeof postId === "number") {
        map[localId] = String(postId);
      }
    }
    return map;
  } catch {
    return {};
  }
}

export function writePublishedPages(map: Record<string, string>): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(PUBLISHED_PAGES_KEY, JSON.stringify(map));
  } catch (error) {
    console.warn("[Velocita] No se pudo registrar la pagina publicada:", error);
  }
}

/** Registra id local -> post id para no restaurar una copia ya publicada. */
export function registerPublishedPage(localId: string, postId: string | number): void {
  const post = String(postId ?? "");
  if (!localId || !post || localId === post) return;
  const map = readPublishedPages();
  if (map[localId] === post) return;
  map[localId] = post;
  writePublishedPages(map);
}

export function isPublishedLocalPage(localId: string): boolean {
  return Object.prototype.hasOwnProperty.call(readPublishedPages(), localId);
}

export function readStoredPagesState(): StoredPagesState | null {
  const storage = getStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(PAGES_STATE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const pages = Array.isArray(parsed.pages) ? (parsed.pages as Page[]) : [];
    if (!pages.length) return null;
    return {
      pages,
      activePageId: typeof parsed.activePageId === "string" ? parsed.activePageId : "",
    };
  } catch {
    return null;
  }
}

export function writePagesState(state: StoredPagesState): boolean {
  const storage = getStorage();
  if (!storage) return false;
  try {
    storage.setItem(PAGES_STATE_KEY, JSON.stringify(state));
    return true;
  } catch (error) {
    console.warn("[Velocita] No se pudo guardar el estado de paginas:", error);
    return false;
  }
}

export function readStoredElements(pageId: string): PageElement[] | null {
  const storage = getStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(`${ELEMENTS_KEY_PREFIX}${pageId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PageElement[]) : null;
  } catch {
    return null;
  }
}

export function writeStoredElements(pageId: string, elements: PageElement[]): boolean {
  const storage = getStorage();
  if (!storage) return false;
  try {
    storage.setItem(`${ELEMENTS_KEY_PREFIX}${pageId}`, JSON.stringify(elements));
    return true;
  } catch (error) {
    console.warn("[Velocita] No se pudo guardar la copia local de la pagina:", error);
    return false;
  }
}

export function removeStoredElements(pageId: string): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(`${ELEMENTS_KEY_PREFIX}${pageId}`);
  } catch {
    /* ignore */
  }
}

/**
 * Huella del estado que debe persistirse para una pagina.
 *
 * - Paginas locales: elementos + metadatos, porque todo se guarda en
 *   localStorage (no hay REST que reciba el resto).
 * - Paginas de WordPress: solo elementos; el endpoint de autosave no escribe
 *   titulo/slug/layout, asi que marcarlas como guardadas por un cambio de
 *   metadatos seria un falso "Guardado".
 */
export function createPageSnapshot(page: Page): string {
  if (!isLocalPageId(page.id)) return stableStringify(page.elements);
  return stableStringify({
    elements: page.elements,
    title: page.title,
    slug: page.slug,
    status: page.status,
    type: page.type,
    layout: page.layout,
    hideTitle: page.hideTitle,
    pageTemplate: page.pageTemplate,
    customCss: page.customCss,
    customJsHead: page.customJsHead,
    customJsBody: page.customJsBody,
    seoTitle: page.seoTitle,
    seoDescription: page.seoDescription,
    seoCanonical: page.seoCanonical,
    seoImageUrl: page.seoImageUrl,
    seoNoindex: page.seoNoindex,
    popup_triggers: page.popup_triggers,
    popup_enabled: page.popup_enabled,
  });
}

/**
 * Fusiona las paginas locales no publicadas guardadas en localStorage con las
 * paginas base (WordPress o demo). Evita duplicados por id o slug y descarta
 * las que ya se publicaron (mapa `velocita-published-pages`).
 */
export function restoreStoredLocalPages(basePages: Page[]): Page[] {
  const stored = readStoredPagesState();
  if (!stored || !stored.pages.length) return basePages;

  const published = readPublishedPages();
  const pages = [...basePages];

  for (const storedPage of stored.pages) {
    if (!storedPage || typeof storedPage.id !== "string") continue;
    const pageId = storedPage.id;
    if (!isLocalPageId(pageId) || isNonPersistablePageId(pageId)) continue;
    if (Object.prototype.hasOwnProperty.call(published, pageId)) continue;

    const restoredElements = readStoredElements(pageId);
    const elements = restoredElements ?? (Array.isArray(storedPage.elements) ? storedPage.elements : []);
    const candidate: Page = { ...storedPage, elements };

    const byId = pages.findIndex((page) => page.id === pageId);
    if (byId !== -1) {
      // La copia local es la ultima version editada: sustituye al contenido
      // base de esa misma pagina, sin crear una entrada duplicada.
      if (isLocalPageId(pages[byId].id)) pages[byId] = candidate;
      continue;
    }

    const slug = typeof candidate.slug === "string" ? candidate.slug.trim() : "";
    if (slug && pages.some((page) => (page.slug || "").trim() === slug)) continue;

    pages.push(candidate);
  }

  return pages;
}
