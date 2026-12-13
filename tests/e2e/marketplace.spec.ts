import { test, expect, type Page } from "@playwright/test";
import { ensureAuthenticated, skipReason } from "./support/env";

/**
 * Biblioteca de secciones (marketplace local).
 *
 * Se ejecuta en una pagina LOCAL de Page Manager: no se pulsa Publicar ni se
 * escribe en WordPress. Los tests se omiten con motivo si el sitio no tiene el
 * editor desplegado.
 */

const reason = skipReason();
const MIN_TEMPLATES = 12;

async function openEditor(page: Page): Promise<void> {
  await page.goto("/wp-admin/admin.php?page=velocity-builder", { waitUntil: "domcontentloaded" });
  await expect(page.locator("#app-root.vbe-shell")).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(800);
}

async function createLocalPage(page: Page, title: string): Promise<void> {
  await page.locator('#velocita-header [title="Gestionar paginas"]').click();
  await page.getByRole("button", { name: /nueva pagina/i }).click();
  await page.getByPlaceholder("Nueva pagina").fill(title);
  await page.getByRole("button", { name: /crear pagina/i }).click();
  await expect(page.getByText("Arrastra widgets aqui")).toBeVisible();
  await page.waitForTimeout(400);
}

async function openMarketplace(page: Page): Promise<void> {
  const trigger = page.locator("[data-vb-marketplace-open]").first();
  await expect(trigger).toBeVisible({ timeout: 15_000 });
  await trigger.click();
  const dialog = page.locator('[data-vb-marketplace] [role="dialog"]').first();
  await expect(dialog).toBeVisible();
}

test.describe("Biblioteca de secciones", () => {
  test.skip(reason !== "", reason);

  test.beforeEach(async ({ page }) => {
    await ensureAuthenticated(page);
    await openEditor(page);
  });

  test("abre desde el canvas, lista todas y filtra por categoria y busqueda", async ({ page }) => {
    await createLocalPage(page, "QA Biblioteca Filtros");
    await openMarketplace(page);

    const cards = page.locator("[data-vb-marketplace-template]");
    expect(await cards.count()).toBeGreaterThanOrEqual(MIN_TEMPLATES);

    await page.getByRole("button", { name: /^Precios$/ }).click();
    await expect(cards).toHaveCount(1);
    await expect(cards.first()).toHaveAttribute("data-vb-marketplace-category", "pricing");

    await page.getByRole("button", { name: /^Todas$/ }).click();
    await page.getByRole("searchbox", { name: /buscar secciones/i }).fill("faq");
    await expect(cards).toHaveCount(1);
    await expect(cards.first()).toHaveAttribute("data-vb-marketplace-template", "faq");

    await page.getByRole("searchbox", { name: /buscar secciones/i }).fill("zzzz-no-existe");
    await expect(cards).toHaveCount(0);
    await expect(page.getByText(/no hay secciones con estos filtros/i)).toBeVisible();
  });

  test("inserta una seccion con ids nuevos y undo la revierte sin guardar", async ({ page }) => {
    const saveRequests: string[] = [];
    page.on("request", (request) => {
      if (
        request.method() === "POST" &&
        /velocita_save_page|velocita_autosave|wp\/v2\/pages/.test(
          `${request.url()} ${request.postData() || ""}`,
        )
      ) {
        saveRequests.push(request.url());
      }
    });

    await createLocalPage(page, "QA Biblioteca Insercion");
    expect(await page.locator(".velocita-canvas-node").count()).toBe(0);

    await openMarketplace(page);
    const card = page.locator('[data-vb-marketplace-template="hero-split"]');
    await expect(card).toHaveCount(1);
    await card.getByRole("button", { name: /insertar seccion/i }).click();

    await expect(page.locator("[data-vb-marketplace]")).toHaveCount(0);
    const inserted = await page.locator(".velocita-canvas-node").count();
    expect(inserted).toBeGreaterThanOrEqual(8);

    await page.keyboard.press("Control+z");
    await page.waitForTimeout(500);
    expect(await page.locator(".velocita-canvas-node").count()).toBe(0);
    expect(saveRequests, "Insertar una seccion no debe guardar ni publicar").toEqual([]);
  });

  test("la vista previa se abre y Escape cierra primero la vista y luego la biblioteca", async ({
    page,
  }) => {
    await createLocalPage(page, "QA Biblioteca Preview");
    await openMarketplace(page);

    const firstCard = page.locator("[data-vb-marketplace-template]").first();
    await firstCard
      .getByRole("button", { name: /vista previa/i })
      .first()
      .click();

    const previewDialog = page.locator('[data-vb-marketplace] [role="dialog"]').nth(1);
    await expect(previewDialog).toBeVisible();
    await expect(previewDialog.getByRole("button", { name: /insertar seccion/i })).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(previewDialog).toHaveCount(0);

    await page.keyboard.press("Escape");
    await expect(page.locator("[data-vb-marketplace]")).toHaveCount(0);
  });

  test("en 360 px el modal no desborda horizontalmente", async ({ page }) => {
    await createLocalPage(page, "QA Biblioteca Movil");
    await page.setViewportSize({ width: 360, height: 800 });
    await page.waitForTimeout(300);
    await openMarketplace(page);

    const metrics = await page.evaluate(() => {
      const dialog = document.querySelector<HTMLElement>('[data-vb-marketplace] [role="dialog"]');
      return {
        innerWidth: window.innerWidth,
        doc: document.documentElement.scrollWidth,
        dialogClient: dialog?.clientWidth || 0,
        dialogScroll: dialog?.scrollWidth || 0,
      };
    });

    expect(metrics.doc).toBeLessThanOrEqual(metrics.innerWidth);
    expect(metrics.dialogScroll).toBeLessThanOrEqual(metrics.dialogClient + 1);
  });
});
