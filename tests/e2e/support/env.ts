import { existsSync } from "node:fs";
import { resolve } from "node:path";
import type { Page } from "@playwright/test";

/**
 * Configuración del arnés E2E, leída solo de variables de entorno.
 *
 * - `VB_E2E_BASE_URL`: URL raíz del WordPress de pruebas (obligatoria).
 * - `VB_E2E_STORAGE_STATE`: JSON de sesión ya autenticada (opcional).
 * - `VB_E2E_USER` + `VB_E2E_PASS`: login por formulario si no hay storage state.
 *
 * Sin URL, o sin ninguna forma de autenticación, los specs se saltan. Así el
 * arnés puede versionarse sin romper `npm test` ni la CI de quien no tenga
 * un WordPress de pruebas.
 */

export const baseURL = (process.env.VB_E2E_BASE_URL || "").trim().replace(/\/+$/, "");

const rawStorageState = (process.env.VB_E2E_STORAGE_STATE || "").trim();

/** Ruta absoluta del storage state (relativa al directorio desde el que se lanza). */
export const storageStatePath = rawStorageState ? resolve(rawStorageState) : "";

export const storageStateExists = storageStatePath !== "" && existsSync(storageStatePath);

export const username = (process.env.VB_E2E_USER || "").trim();
export const password = process.env.VB_E2E_PASS || "";
export const hasCredentials = username !== "" && password !== "";

/** Estado de sesión generado por `support/global-setup.ts` cuando hay credenciales. */
export const generatedStorageStatePath = resolve("tests/e2e/.auth/state.json");

/** Storage state que debe usar Playwright (explícito o generado en el setup). */
export const effectiveStorageStatePath = storageStateExists
  ? storageStatePath
  : hasCredentials
    ? generatedStorageStatePath
    : "";

/**
 * Motivo para los specs que solo necesitan una URL pública (sin sesión).
 * Cadena vacía cuando `VB_E2E_BASE_URL` está definida.
 */
export function baseUrlSkipReason(): string {
  if (!baseURL) {
    return "E2E omitido: define VB_E2E_BASE_URL con la URL del WordPress de pruebas.";
  }
  return "";
}

/** Motivo por el que el arnés no puede ejecutarse; cadena vacía si está listo. */
export function skipReason(): string {
  if (!baseURL) {
    return baseUrlSkipReason();
  }
  if (rawStorageState && !storageStateExists) {
    return `E2E omitido: VB_E2E_STORAGE_STATE apunta a un archivo que no existe (${storageStatePath}).`;
  }
  if (!storageStateExists && !hasCredentials) {
    return "E2E omitido: define VB_E2E_STORAGE_STATE o VB_E2E_USER + VB_E2E_PASS.";
  }
  return "";
}

function isLoggedInCookie(name: string): boolean {
  return name.startsWith("wordpress_logged_in") || name.startsWith("wordpress_sec");
}

/**
 * Inicia sesión solo cuando se han pasado credenciales y no hay storage state.
 * Si ya hay una cookie de WordPress, no hace nada.
 */
export async function ensureAuthenticated(page: Page): Promise<void> {
  if (!hasCredentials) return;

  const cookies = await page.context().cookies();
  if (cookies.some((cookie) => isLoggedInCookie(cookie.name))) return;

  await page.goto("/wp-login.php", { waitUntil: "domcontentloaded" });
  await page.fill("#user_login", username);
  await page.fill("#user_pass", password);
  await Promise.all([
    page.waitForURL(/\/wp-admin(\/|$|\?)/, { timeout: 30_000 }),
    page.click("#wp-submit"),
  ]);
}

/** Ruido conocido que no debe hacer fallar la comprobación de consola. */
export function isIgnorableConsoleError(text: string): boolean {
  return (
    /favicon\.ico/i.test(text) ||
    /net::ERR_ABORTED/i.test(text) ||
    /Download the React DevTools/i.test(text)
  );
}
