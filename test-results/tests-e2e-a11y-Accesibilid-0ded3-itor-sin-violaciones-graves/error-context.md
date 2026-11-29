# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: tests\e2e\a11y.spec.ts >> Accesibilidad del admin >> editor sin violaciones graves
- Location: tests\e2e\a11y.spec.ts:54:3

# Error details

```
Error: page.goto: Protocol error (Page.navigate): Cannot navigate to invalid URL
Call log:
  - navigating to "/wp-login.php", waiting until "domcontentloaded"

```

# Test source

```ts
  1  | import { existsSync } from "node:fs";
  2  | import { resolve } from "node:path";
  3  | import type { Page } from "@playwright/test";
  4  | 
  5  | /**
  6  |  * Configuración del arnés E2E, leída solo de variables de entorno.
  7  |  *
  8  |  * - `VB_E2E_BASE_URL`: URL raíz del WordPress de pruebas (obligatoria).
  9  |  * - `VB_E2E_STORAGE_STATE`: JSON de sesión ya autenticada (opcional).
  10 |  * - `VB_E2E_USER` + `VB_E2E_PASS`: login por formulario si no hay storage state.
  11 |  *
  12 |  * Sin URL, o sin ninguna forma de autenticación, los specs se saltan. Así el
  13 |  * arnés puede versionarse sin romper `npm test` ni la CI de quien no tenga
  14 |  * un WordPress de pruebas.
  15 |  */
  16 | 
  17 | export const baseURL = (process.env.VB_E2E_BASE_URL || "").trim().replace(/\/+$/, "");
  18 | 
  19 | const rawStorageState = (process.env.VB_E2E_STORAGE_STATE || "").trim();
  20 | 
  21 | /** Ruta absoluta del storage state (relativa al directorio desde el que se lanza). */
  22 | export const storageStatePath = rawStorageState ? resolve(rawStorageState) : "";
  23 | 
  24 | export const storageStateExists = storageStatePath !== "" && existsSync(storageStatePath);
  25 | 
  26 | export const username = (process.env.VB_E2E_USER || "").trim();
  27 | export const password = process.env.VB_E2E_PASS || "";
  28 | export const hasCredentials = username !== "" && password !== "";
  29 | 
  30 | /** Motivo por el que el arnés no puede ejecutarse; cadena vacía si está listo. */
  31 | export function skipReason(): string {
  32 |   if (!baseURL) {
  33 |     return "E2E omitido: define VB_E2E_BASE_URL con la URL del WordPress de pruebas.";
  34 |   }
  35 |   if (rawStorageState && !storageStateExists) {
  36 |     return `E2E omitido: VB_E2E_STORAGE_STATE apunta a un archivo que no existe (${storageStatePath}).`;
  37 |   }
  38 |   if (!storageStateExists && !hasCredentials) {
  39 |     return "E2E omitido: define VB_E2E_STORAGE_STATE o VB_E2E_USER + VB_E2E_PASS.";
  40 |   }
  41 |   return "";
  42 | }
  43 | 
  44 | function isLoggedInCookie(name: string): boolean {
  45 |   return name.startsWith("wordpress_logged_in") || name.startsWith("wordpress_sec");
  46 | }
  47 | 
  48 | /**
  49 |  * Inicia sesión solo cuando se han pasado credenciales y no hay storage state.
  50 |  * Si ya hay una cookie de WordPress, no hace nada.
  51 |  */
  52 | export async function ensureAuthenticated(page: Page): Promise<void> {
  53 |   if (!hasCredentials) return;
  54 | 
  55 |   const cookies = await page.context().cookies();
  56 |   if (cookies.some((cookie) => isLoggedInCookie(cookie.name))) return;
  57 | 
> 58 |   await page.goto("/wp-login.php", { waitUntil: "domcontentloaded" });
     |              ^ Error: page.goto: Protocol error (Page.navigate): Cannot navigate to invalid URL
  59 |   await page.fill("#user_login", username);
  60 |   await page.fill("#user_pass", password);
  61 |   await Promise.all([
  62 |     page.waitForURL(/\/wp-admin(\/|$|\?)/, { timeout: 30_000 }),
  63 |     page.click("#wp-submit"),
  64 |   ]);
  65 | }
  66 | 
  67 | /** Ruido conocido que no debe hacer fallar la comprobación de consola. */
  68 | export function isIgnorableConsoleError(text: string): boolean {
  69 |   return (
  70 |     /favicon\.ico/i.test(text) ||
  71 |     /net::ERR_ABORTED/i.test(text) ||
  72 |     /Download the React DevTools/i.test(text)
  73 |   );
  74 | }
  75 | 
```