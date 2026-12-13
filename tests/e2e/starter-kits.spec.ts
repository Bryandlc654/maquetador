import { test, expect, type Locator, type Page } from "@playwright/test";
import { ensureAuthenticated, skipReason } from "./support/env";

/**
 * Kits de arranque del editor.
 *
 * Se preparan para cuando UX despliegue las tarjetas `[data-vb-kit]`. Si el
 * editor todavía no las muestra, los tests se omiten con un motivo explícito
 * (no rompen la suite) y el informe deja constancia.
 *
 * Con WooCommerce activo hay 4 kits base + 4 kits Woo; sin Woo solo los 4
 * base. Los tests de Woo se omiten si el sitio no tiene WooCommerce.
 *
 * Toda la interacción ocurre en una página LOCAL de Page Manager: no se pulsa
 * Publicar/Actualizar ni se escribe en WordPress.
 */

const reason = skipReason();
const BASE_KIT_IDS = ["saas", "corporate", "blog", "store"] as const;
const WOO_KIT_IDS = ["woo-store", "woo-product", "woo-cart", "woo-checkout"] as const;
const EXPECTED_BASE_KITS = BASE_KIT_IDS.length;
const EXPECTED_WOO_KITS = WOO_KIT_IDS.length;
const MIN_KIT_NODES = 11;
const MIN_WOO_NODES = 10;
const MAX_WOO_NODES = 20;

export async function createLocalPage(page: Page, title: string): Promise<void> {
  await page.locator('#velocita-header [title="Gestionar paginas"]').click();
  await page.getByRole("button", { name: /nueva pagina/i }).click();
  await page.getByPlaceholder("Nueva pagina").fill(title);
  await page.getByRole("button", { name: /crear pagina/i }).click();
  await expect(page.getByText("Arrastra widgets aqui")).toBeVisible();
  await page.waitForTimeout(400);
}

async function openEditor(page: Page): Promise<void> {
  await page.goto("/wp-admin/admin.php?page=velocity-builder", { waitUntil: "domcontentloaded" });
  await expect(page.locator("#app-root.vbe-shell")).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(800);
}

/** Misma lógica que App: sin configuración WP se asume Woo activo (demo). */
async function wooCommerceActive(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const config = (window as any).velocita_wp_config;
    return !config || config.woocommerce_active !== false;
  });
}

async function skipIfKitsMissing(page: Page): Promise<boolean> {
  const kits = page.locator("[data-vb-kit]");
  const count = await kits.count();
  test.skip(count === 0, "Kits de arranque aún no desplegados: 0 tarjetas [data-vb-kit].");

  const wooActive = await wooCommerceActive(page);
  const expected = wooActive ? EXPECTED_BASE_KITS + EXPECTED_WOO_KITS : EXPECTED_BASE_KITS;
  await expect(kits).toHaveCount(expected);
  return wooActive;
}

async function insertKitCard(page: Page, card: Locator): Promise<void> {
  await card.scrollIntoViewIfNeeded();

  const namedButton = card
    .getByRole("button", { name: /insertar|usar|aplicar|elegir|empezar/i })
    .first();
  if ((await namedButton.count()) > 0) {
    await namedButton.click();
  } else {
    await card.click();
  }
  await page.waitForTimeout(400);

  // Algunos diseños abren una vista previa y piden confirmar la inserción.
  if ((await page.locator(".velocita-canvas-node").count()) === 0) {
    const confirm = page.getByRole("button", { name: /insertar|usar|aplicar/i }).first();
    if ((await confirm.count()) > 0) {
      await confirm.click();
      await page.waitForTimeout(500);
    }
  }
}

async function insertKit(page: Page, index: number): Promise<void> {
  await insertKitCard(page, page.locator("[data-vb-kit]").nth(index));
}

async function nodeCount(page: Page): Promise<number> {
  return page.locator(".velocita-canvas-node").count();
}

async function openMoreMenu(page: Page): Promise<void> {
  const toggle = page.locator("[data-vbe-theme-toggle]");
  if (await toggle.isVisible().catch(() => false)) return;
  await page.getByRole("button", { name: /^más$/i }).click();
  await expect(toggle).toBeVisible();
}

async function overflowMetrics(page: Page) {
  return page.evaluate(() => {
    const header = document.querySelector<HTMLElement>(".vbe-header")!;
    const sidebar = document.querySelector<HTMLElement>(".vbe-sidebar")!;
    return {
      innerWidth: window.innerWidth,
      doc: document.documentElement.scrollWidth,
      headerClient: header.clientWidth,
      headerScroll: header.scrollWidth,
      sidebarClient: sidebar.clientWidth,
      sidebarScroll: sidebar.scrollWidth,
    };
  });
}

test.describe("Kits de arranque", () => {
  test.skip(reason !== "", reason);

  test.beforeEach(async ({ page }) => {
    await ensureAuthenticated(page);
    await openEditor(page);
  });

  test("muestra los kits base y cada uno inserta un layout completo que undo revierte", async ({ page }) => {
    const saveRequests: string[] = [];
    page.on("request", (request) => {
      if (request.method() === "POST" && /velocita_save_page|velocita_autosave|wp\/v2\/pages/.test(`${request.url()} ${request.postData() || ""}`)) {
        saveRequests.push(request.url());
      }
    });

    await createLocalPage(page, "QA Kits Local");
    const wooActive = await skipIfKitsMissing(page);

    const kits = page.locator("[data-vb-kit]");
    await expect(kits).toHaveCount(wooActive ? EXPECTED_BASE_KITS + EXPECTED_WOO_KITS : EXPECTED_BASE_KITS);
    expect(await nodeCount(page)).toBe(0);

    for (const id of BASE_KIT_IDS) {
      await insertKitCard(page, page.locator(`[data-vb-kit="${id}"]`));
      expect(await nodeCount(page), `El kit ${id} no insertó nodos`).toBeGreaterThanOrEqual(MIN_KIT_NODES);

      await page.keyboard.press("Control+z");
      await page.waitForTimeout(500);
      expect(await nodeCount(page), `El undo del kit ${id} no volvió al estado vacío`).toBe(0);
    }

    expect(saveRequests, "La inserción de kits no debe guardar/publicar").toEqual([]);
  });

  test("inserta y deshace los 4 kits WooCommerce cuando Woo está activo", async ({ page }) => {
    await createLocalPage(page, "QA Kits WooCommerce");
    const wooActive = await skipIfKitsMissing(page);
    test.skip(!wooActive, "WooCommerce no está activo en este sitio: se omiten los kits Woo.");

    await expect(page.locator('[data-vb-kit="woo-store"]')).toBeVisible();

    for (const id of WOO_KIT_IDS) {
      const card = page.locator(`[data-vb-kit="${id}"]`);
      await expect(card, `Falta la tarjeta del kit ${id}`).toHaveCount(1);
      await expect(card).toHaveAttribute("data-vb-kit-requires", "woocommerce");

      await insertKitCard(page, card);
      const inserted = await nodeCount(page);
      expect(inserted, `El kit ${id} insertó ${inserted} nodos (esperado ${MIN_WOO_NODES}-${MAX_WOO_NODES})`).toBeGreaterThanOrEqual(MIN_WOO_NODES);
      expect(inserted, `El kit ${id} insertó ${inserted} nodos (esperado ${MIN_WOO_NODES}-${MAX_WOO_NODES})`).toBeLessThanOrEqual(MAX_WOO_NODES);

      await page.keyboard.press("Control+z");
      await page.waitForTimeout(500);
      expect(await nodeCount(page), `El undo del kit ${id} no volvió al estado vacío`).toBe(0);
    }
  });

  test("los kits no desbordan en claro/oscuro a 360×800", async ({ page }) => {
    await createLocalPage(page, "QA Kits Responsive");
    await skipIfKitsMissing(page);

    await insertKit(page, 0);
    expect(await nodeCount(page)).toBeGreaterThanOrEqual(MIN_KIT_NODES);

    await page.setViewportSize({ width: 360, height: 800 });
    await page.waitForTimeout(400);
    let metrics = await overflowMetrics(page);
    expect(metrics.doc).toBeLessThanOrEqual(metrics.innerWidth);
    expect(metrics.headerScroll).toBeLessThanOrEqual(metrics.headerClient + 1);
    expect(metrics.sidebarScroll).toBeLessThanOrEqual(metrics.sidebarClient + 1);

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.waitForTimeout(300);
    await openMoreMenu(page);
    await page.locator("[data-vbe-theme-toggle]").click();
    await expect(page.locator("html")).toHaveAttribute("data-vbe-theme", "dark");

    await page.setViewportSize({ width: 360, height: 800 });
    await page.waitForTimeout(400);
    metrics = await overflowMetrics(page);
    expect(metrics.doc).toBeLessThanOrEqual(metrics.innerWidth);
    expect(metrics.headerScroll).toBeLessThanOrEqual(metrics.headerClient + 1);
    expect(metrics.sidebarScroll).toBeLessThanOrEqual(metrics.sidebarClient + 1);

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.waitForTimeout(300);
    await openMoreMenu(page);
    await page.locator("[data-vbe-theme-toggle]").click();
    await expect(page.locator("html")).toHaveAttribute("data-vbe-theme", "light");
  });
});
