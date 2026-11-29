import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import {
  baseURL,
  generatedStorageStatePath,
  hasCredentials,
  password,
  storageStateExists,
  username,
} from "./env";

/**
 * Inicia sesión una sola vez por ejecución y guarda el storage state.
 * Evita 8+ logins por spec (lento y con riesgo de rate limit en staging).
 * Si el usuario pasa VB_E2E_STORAGE_STATE, se respeta y no se toca.
 */
export default async function globalSetup(): Promise<void> {
  if (!baseURL || storageStateExists || !hasCredentials) return;

  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({ ignoreHTTPSErrors: true, locale: "es-ES" });
    const page = await context.newPage();

    let lastError: unknown = null;
    for (let attempt = 1; attempt <= 2; attempt += 1) {
      try {
        await page.goto(`${baseURL}/wp-login.php`, { waitUntil: "domcontentloaded" });
        await page.fill("#user_login", username);
        await page.fill("#user_pass", password);
        await Promise.all([
          page.waitForURL(/\/wp-admin(\/|$|\?)/, { timeout: 45_000, waitUntil: "domcontentloaded" }),
          page.click("#wp-submit"),
        ]);
        lastError = null;
        break;
      } catch (error) {
        lastError = error;
        await page.waitForTimeout(1500);
      }
    }
    if (lastError) throw lastError;

    mkdirSync(dirname(generatedStorageStatePath), { recursive: true });
    await context.storageState({ path: generatedStorageStatePath });
  } finally {
    await browser.close();
  }
}
