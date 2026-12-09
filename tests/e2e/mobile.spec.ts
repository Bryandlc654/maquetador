import { test, expect, type Page } from "@playwright/test";
import { ensureAuthenticated, skipReason } from "./support/env";

/**
 * Editor en viewport móvil (360×800). Solo se inspecciona el chrome: no se
 * publica, no se guarda y no se modifica ninguna página.
 */

const reason = skipReason();

test.use({ viewport: { width: 360, height: 800 } });

async function openEditor(page: Page): Promise<void> {
  await page.goto("/wp-admin/admin.php?page=velocita-builder", { waitUntil: "domcontentloaded" });
  await expect(page.locator("#app-root.vbe-shell")).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(500);
}

test.describe("Editor en móvil", () => {
  test.skip(reason !== "", reason);

  test.beforeEach(async ({ page }) => {
    await ensureAuthenticated(page);
    await openEditor(page);
  });

  test("shell, cabecera y sidebar caben sin overflow horizontal", async ({ page }) => {
    await expect(page.locator("header.vbe-header")).toBeVisible();
    await expect(page.locator(".vbe-sidebar")).toBeVisible();
    await expect(page.locator("#velocita-canvas-container")).toBeVisible();

    const metrics = await page.evaluate(() => {
      const header = document.querySelector<HTMLElement>(".vbe-header")!;
      const sidebar = document.querySelector<HTMLElement>(".vbe-sidebar")!;
      const shell = document.querySelector<HTMLElement>("#app-root")!;
      return {
        innerWidth: window.innerWidth,
        docScrollWidth: document.documentElement.scrollWidth,
        bodyScrollWidth: document.body.scrollWidth,
        headerClient: header.clientWidth,
        headerScroll: header.scrollWidth,
        sidebarClient: sidebar.clientWidth,
        sidebarScroll: sidebar.scrollWidth,
        shellClient: shell.clientWidth,
        shellScroll: shell.scrollWidth,
      };
    });

    expect(metrics.docScrollWidth).toBeLessThanOrEqual(metrics.innerWidth);
    expect(metrics.bodyScrollWidth).toBeLessThanOrEqual(metrics.innerWidth);
    expect(metrics.headerScroll).toBeLessThanOrEqual(metrics.headerClient + 1);
    expect(metrics.sidebarScroll).toBeLessThanOrEqual(metrics.sidebarClient + 1);
    expect(metrics.shellScroll).toBeLessThanOrEqual(metrics.shellClient + 1);
  });

  test("la sidebar es usable y filtra widgets", async ({ page }) => {
    const sidebar = page.locator(".vbe-sidebar");
    const search = sidebar.getByRole("searchbox", { name: /buscar bloque o widget/i });
    await expect(search).toBeVisible();
    await expect(search).toBeEnabled();
    await expect(sidebar.getByRole("tab", { name: /bloques/i })).toBeVisible();
    await expect(sidebar.getByRole("tab", { name: /ia/i })).toBeVisible();

    await search.fill("precio");
    await expect(sidebar.getByText("Lista de precios", { exact: true })).toBeVisible();
    await search.fill("");

    await sidebar.getByRole("tab", { name: /ia/i }).click();
    await expect(sidebar.getByRole("tab", { name: /ia/i })).toHaveAttribute("aria-selected", "true");
    await sidebar.getByRole("tab", { name: /bloques/i }).click();
    await expect(sidebar.getByRole("tab", { name: /bloques/i })).toHaveAttribute("aria-selected", "true");
  });

  test("los botones del chrome respetan el mínimo táctil de 24 px", async ({ page }) => {
    const small = await page.evaluate(() => {
      const nodes = Array.from(document.querySelectorAll<HTMLElement>(
        ".vbe-header button, .vbe-sidebar button",
      ));
      return nodes.flatMap((node) => {
        if (node.offsetParent === null) return [];
        const rect = node.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return [];
        if (rect.width >= 24 && rect.height >= 24) return [];
        return [{
          label: (node.getAttribute("aria-label") || node.textContent || node.tagName).trim().slice(0, 50),
          width: Math.round(rect.width),
          height: Math.round(rect.height),
        }];
      });
    });

    expect(small, `Controles del chrome por debajo de 24 px: ${JSON.stringify(small)}`).toEqual([]);
  });

  test("el Page Manager no queda bajo la barra de WordPress", async ({ page }) => {
    await page.locator('#velocita-header [title="Gestionar paginas"]').click();

    const dialog = page.getByRole("dialog", { name: /^paginas$/i });
    await expect(dialog).toBeVisible();

    const button = dialog.getByRole("button", { name: /nueva pagina/i });
    const box = await button.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.y).toBeGreaterThan(46);

    const hit = await page.evaluate(({ x, y }) => {
      const element = document.elementFromPoint(x, y);
      return element?.closest("button")?.textContent?.trim() || "";
    }, { x: box!.x + box!.width / 2, y: box!.y + box!.height / 2 });
    expect(hit.toLowerCase()).toContain("nueva pagina");

    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
  });

  test("la command palette abre, cabe en el viewport y cierra con Escape", async ({ page }) => {
    await page.locator('#velocita-header [title^="Buscador global"]').click();

    const finder = page.getByRole("dialog", { name: /buscador global/i });
    await expect(finder).toBeVisible();
    await expect(finder.getByRole("combobox", { name: /buscar en velocita/i })).toBeFocused();

    const box = await finder.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.width).toBeLessThanOrEqual(360);

    await page.keyboard.press("Escape");
    await expect(finder).toHaveCount(0);
  });
});
