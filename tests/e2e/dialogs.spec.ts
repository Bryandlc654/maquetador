import { test, expect, type Page } from "@playwright/test";
import { ensureAuthenticated, skipReason } from "./support/env";

/**
 * Diálogos accesibles del editor.
 *
 * Comprueba que las acciones destructivas y los prompts usan `DialogHost`
 * (role="dialog", aria-modal, foco y Escape) en lugar de `window.confirm` /
 * `window.prompt`. No pulsa Publicar ni modifica contenido publicado: el
 * borrado se cancela y la página usada es local.
 */

const reason = skipReason();

async function openEditor(page: Page): Promise<void> {
  await page.goto("/wp-admin/admin.php?page=velocity-builder", { waitUntil: "domcontentloaded" });
  await expect(page.locator("#app-root.vbe-shell")).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(500);
}

async function createLocalPage(page: Page, title: string): Promise<void> {
  await page.locator('#velocita-header [title="Gestionar paginas"]').click();
  await page.getByRole("button", { name: /nueva pagina/i }).click();
  await page.getByPlaceholder("Nueva pagina").fill(title);
  await page.getByRole("button", { name: /crear pagina/i }).click();
  await expect(page.getByText("Arrastra widgets aqui")).toBeVisible();
  await page.waitForTimeout(300);
}

test.describe("Diálogos del editor", () => {
  test.skip(reason !== "", reason);

  let nativeDialogs = 0;

  test.beforeEach(async ({ page }) => {
    nativeDialogs = 0;
    page.on("dialog", async (dialog) => {
      nativeDialogs += 1;
      await dialog.dismiss();
    });
    await ensureAuthenticated(page);
  });

  test("la papelera del Page Manager usa un diálogo accesible y cancelar no borra", async ({ page }) => {
    await openEditor(page);
    const title = `Dialogo E2E ${Date.now()}`;
    await createLocalPage(page, title);

    // Crear cierra el Page Manager; lo reabrimos manteniendo la página activa.
    await page.locator('#velocita-header [title="Gestionar paginas"]').click();
    const row = page.locator(".vbe-page-row").filter({ hasText: title }).first();
    await expect(row).toBeVisible();
    await row.getByRole("button", { name: "Enviar a papelera" }).click();

    const overlay = page.locator('[data-vb-dialog="confirm"]');
    await expect(overlay).toBeVisible();
    const dialog = overlay.locator('[role="dialog"]');
    await expect(dialog).toHaveAttribute("aria-modal", "true");
    await expect(dialog).toHaveAttribute("aria-labelledby", /.+/);
    await expect(dialog).toContainText(title);

    await dialog.getByRole("button", { name: "Cancelar" }).click();
    await expect(overlay).toBeHidden();

    // Cancelar no envía la página a la papelera (sigue en la lista).
    await expect(page.locator(".vbe-page-row").filter({ hasText: title })).toBeVisible();
    expect(nativeDialogs).toBe(0);
  });

  test("importar JSON abre un prompt accesible y Escape cancela", async ({ page }) => {
    await openEditor(page);

    const more = page.getByRole("button", { name: /Más/i });
    test.skip((await more.count()) === 0, "El menú «Más» no está disponible para este rol.");

    await more.click();
    const importItem = page.getByRole("button", { name: /Importar JSON \/ Kit/i });
    test.skip((await importItem.count()) === 0, "La importación no está disponible para este rol.");
    await importItem.click();

    const overlay = page.locator('[data-vb-dialog="prompt"]');
    await expect(overlay).toBeVisible();
    const dialog = overlay.locator('[role="dialog"]');
    await expect(dialog).toHaveAttribute("aria-modal", "true");
    await expect(dialog.locator("input")).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(overlay).toBeHidden();
    expect(nativeDialogs).toBe(0);
  });
});
