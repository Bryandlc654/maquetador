import { defineConfig, devices } from "@playwright/test";
import { baseURL, effectiveStorageStatePath } from "./support/env";

/**
 * Arnés E2E de Velocita Builder.
 *
 * No arranca servidores ni descarga navegadores: apunta a un WordPress de
 * pruebas ya existente. Sin `VB_E2E_BASE_URL` los specs se marcan como
 * omitidos (ver `support/env.ts`), de modo que `npx playwright test --list`
 * funciona en cualquier máquina.
 */
export default defineConfig({
  testDir: ".",
  testMatch: "**/*.spec.ts",
  outputDir: "test-results",
  globalSetup: "./support/global-setup.ts",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"]],
  use: {
    baseURL: baseURL || undefined,
    storageState: effectiveStorageStatePath || undefined,
    locale: "es-ES",
    timezoneId: "Europe/Madrid",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "off",
    ignoreHTTPSErrors: true,
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
