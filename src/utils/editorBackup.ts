import type { PageElement } from "../types";
import { __ } from "../i18n";
import { notifyWarning } from "./notify";

/**
 * Copia local de seguridad del editor, aislada por sitio, usuario y página.
 *
 * - La clave incluye una huella del sitio y el id de usuario para que dos
 *   instalaciones o dos usuarios del mismo navegador no mezclen contenido.
 * - `saveEditorBackup` aplica debounce (750 ms): editar rápido no escribe en
 *   localStorage en cada pulsación.
 * - El límite es 4 MB de JSON; por encima no se guarda y se avisa una sola vez
 *   por sesión. Ninguna función lanza: el editor nunca debe romperse por una
 *   copia local.
 */

export const BACKUP_KEY_PREFIX = "velocita-backup";
export const BACKUP_DEBOUNCE_MS = 750;
export const MAX_BACKUP_BYTES = 4 * 1024 * 1024;

interface WriterConfig {
  site_url?: unknown;
  user_id?: unknown;
}

interface SaveOptions {
  /** Escribe ahora y descarta el debounce pendiente de esa página. */
  immediate?: boolean;
}

function getStorage(): Storage | null {
  try {
    if (typeof window === "undefined" || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

function getConfig(): WriterConfig {
  try {
    if (typeof window === "undefined") return {};
    const config = (window as unknown as { velocita_wp_config?: unknown }).velocita_wp_config;
    return config && typeof config === "object" ? (config as WriterConfig) : {};
  } catch {
    return {};
  }
}

function readSiteUrl(): string {
  const config = getConfig();
  if (typeof config.site_url === "string" && config.site_url.trim()) {
    return config.site_url.trim();
  }
  try {
    if (typeof window !== "undefined" && window.location?.origin) return window.location.origin;
  } catch {
    /* location puede no estar disponible en entornos de prueba */
  }
  try {
    // `location` global (navegador) cuando no hay `window` simulado.
    if (typeof location !== "undefined" && location.origin) return location.origin;
  } catch {
    /* ignore */
  }
  return "";
}

/** FNV-1a en base 36: huella corta y estable para usar dentro de una clave. */
function hashSite(value: string): string {
  const normalized = value.trim().toLowerCase().replace(/\/+$/, "");
  if (!normalized) return "local";
  let hash = 2166136261;
  for (let index = 0; index < normalized.length; index += 1) {
    hash ^= normalized.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

function readUserId(): string {
  const config = getConfig();
  const id = Number(config.user_id);
  return Number.isFinite(id) && id > 0 ? String(Math.trunc(id)) : "0";
}

/** Clave de la copia local para una página concreta de este sitio/usuario. */
export function editorBackupKey(pageId: string): string {
  const safePageId = String(pageId ?? "").trim() || "sin-pagina";
  return `${BACKUP_KEY_PREFIX}:${hashSite(readSiteUrl())}:${readUserId()}:${safePageId}`;
}

function byteLength(value: string): number {
  if (typeof TextEncoder !== "undefined") return new TextEncoder().encode(value).length;
  return value.length * 2;
}

let warnedThisSession = false;

function warnOnce(): void {
  if (warnedThisSession) return;
  warnedThisSession = true;
  try {
    notifyWarning(
      __("No se pudo guardar la copia local de esta página. Revisa el espacio disponible del navegador."),
      10000,
    );
  } catch {
    /* una notificación nunca debe romper el guardado */
  }
}

const pending = new Map<string, string>();
let timer: ReturnType<typeof setTimeout> | null = null;

function writeNow(pageId: string, json: string): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(editorBackupKey(pageId), json);
  } catch {
    warnOnce();
  }
}

function flushPending(): void {
  timer = null;
  const entries = Array.from(pending.entries());
  pending.clear();
  for (const [pageId, json] of entries) writeNow(pageId, json);
}

function schedule(): void {
  if (timer !== null) clearTimeout(timer);
  timer = setTimeout(flushPending, BACKUP_DEBOUNCE_MS);
}

/**
 * Programa la copia local de `elements` para `pageId`.
 * Serializa en el momento de la llamada para capturar el estado actual.
 */
export function saveEditorBackup(
  elements: PageElement[],
  pageId: string,
  options: SaveOptions = {},
): void {
  if (!pageId || !Array.isArray(elements)) return;
  try {
    const json = JSON.stringify(elements);
    if (typeof json !== "string") return;
    if (byteLength(json) > MAX_BACKUP_BYTES) {
      pending.delete(pageId);
      warnOnce();
      return;
    }
    if (options.immediate) {
      pending.delete(pageId);
      writeNow(pageId, json);
      return;
    }
    pending.set(pageId, json);
    schedule();
  } catch {
    warnOnce();
  }
}

/** Vuelca ya las copias pendientes (beforeunload o desmontaje del editor). */
export function flushEditorBackup(): void {
  if (timer !== null) {
    clearTimeout(timer);
    timer = null;
  }
  if (!pending.size) return;
  flushPending();
}

/** Lee la copia local de una página concreta; `null` si no existe o no es válida. */
export function readEditorBackup(pageId: string): PageElement[] | null {
  const storage = getStorage();
  if (!storage || !pageId) return null;
  try {
    const raw = storage.getItem(editorBackupKey(pageId));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PageElement[]) : null;
  } catch {
    return null;
  }
}

/** Descarta la copia local de una página. */
export function clearEditorBackup(pageId: string): void {
  if (!pageId) return;
  pending.delete(pageId);
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(editorBackupKey(pageId));
  } catch {
    /* ignore */
  }
}
