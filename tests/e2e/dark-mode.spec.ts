import { test, expect } from "@playwright/test";
import { ensureAuthenticated, skipReason } from "./support/env";

/**
 * Persistencia del tema oscuro del editor.
 *
 * La preferencia vive en localStorage (`velocita-editor-theme`) y el tema
 * resuelto en `<html data-vbe-theme>`. El test comprueba que un reload no
 * pierde ni el atributo ni el fondo oscuro del shell, y deja el editor en claro.
 */

const reason = skipReason();

test.use({ colorScheme: "light" });

function isDarkRgb(value: string): boolean {
  const match = value.match(/rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/i);
  if (!match) return false;
  return [Number(match[1]), Number(match[2]), Number(match[3])].every((channel) => channel <= 80);
}

async function openMoreMenu(page: import("@playwright/test").Page): Promise<void> {
  await page.getByRole("button", { name: /^más$/i }).click();
  await expect(page.locator("[data-vbe-theme-toggle]")).toBeVisible();
}

test.describe("Tema oscuro del editor", () => {
  test.skip(reason !== "", reason);

  test.beforeEach(async ({ page }) => {
    await ensureAuthenticated(page);
  });

  test("persiste tras recargar y vuelve a claro", async ({ page }) => {
    await page.goto("/wp-admin/admin.php?page=velocita-builder", { waitUntil: "domcontentloaded" });
    await expect(page.locator("#app-root.vbe-shell")).toBeVisible({ timeout: 60_000 });

    const root = page.locator("html");
    const shell = page.locator("#app-root");

    // Punto de partida controlado: colorScheme light ⇒ preferencia system = claro.
    if ((await root.getAttribute("data-vbe-theme")) === "dark") {
      await openMoreMenu(page);
      await page.locator("[data-vbe-theme-toggle]").click();
    }
    await expect(root).toHaveAttribute("data-vbe-theme", "light");

    await openMoreMenu(page);
    await expect(page.locator("[data-vbe-theme-toggle]")).toHaveAttribute("data-vbe-theme-resolved", "light");
    await page.locator("[data-vbe-theme-toggle]").click();

    await expect(root).toHaveAttribute("data-vbe-theme", "dark");
    expect(isDarkRgb(await shell.evaluate((node) => getComputedStyle(node).backgroundColor))).toBe(true);
    expect(await page.evaluate(() => localStorage.getItem("velocita-editor-theme"))).toBe("dark");

    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.locator("#app-root.vbe-shell")).toBeVisible({ timeout: 60_000 });

    await expect(page.locator("html")).toHaveAttribute("data-vbe-theme", "dark");
    expect(isDarkRgb(await shell.evaluate((node) => getComputedStyle(node).backgroundColor))).toBe(true);
    expect(isDarkRgb(await page.locator("header.vbe-header").evaluate((node) => getComputedStyle(node).backgroundColor))).toBe(true);

    // Limpieza: volver a claro desde la UI.
    await openMoreMenu(page);
    await page.locator("[data-vbe-theme-toggle]").click();
    await expect(page.locator("html")).toHaveAttribute("data-vbe-theme", "light");
    expect(await page.evaluate(() => localStorage.getItem("velocita-editor-theme"))).toBe("light");
  });
});
