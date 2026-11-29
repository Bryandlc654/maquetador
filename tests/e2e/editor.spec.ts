import { test, expect } from "@playwright/test";
import { ensureAuthenticated, isIgnorableConsoleError, skipReason } from "./support/env";

/**
 * Humo del editor real en wp-admin. No publica ni guarda contenido: solo
 * comprueba que el shell monta y que los paneles globales abren y cierran.
 */

const reason = skipReason();

test.describe("Editor Velocita", () => {
  test.skip(reason !== "", reason);

  test.beforeEach(async ({ page }) => {
    await ensureAuthenticated(page);
  });

  test("monta shell, cabecera, paleta y canvas sin errores de consola", async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error" && !isIgnorableConsoleError(message.text())) {
        consoleErrors.push(message.text());
      }
    });
    page.on("pageerror", (error) => consoleErrors.push(error.message));

    await page.goto("/wp-admin/admin.php?page=velocita-builder", { waitUntil: "domcontentloaded" });

    await expect(page.locator("#app-root.vbe-shell")).toBeVisible({ timeout: 60_000 });
    await expect(page.locator("header.vbe-header")).toBeVisible();
    await expect(page.locator(".vbe-sidebar")).toBeVisible();
    await expect(page.locator("#velocita-canvas-container")).toBeVisible();
    await expect(page.getByRole("searchbox", { name: /buscar bloque o widget/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /^actualizar$|^publicar$/i })).toBeVisible();

    expect(consoleErrors, `Errores de consola:\n${consoleErrors.join("\n")}`).toEqual([]);
  });

  test("abre la command palette desde Buscar y cierra con Escape", async ({ page }) => {
    await page.goto("/wp-admin/admin.php?page=velocita-builder", { waitUntil: "domcontentloaded" });
    await expect(page.locator("#app-root.vbe-shell")).toBeVisible({ timeout: 60_000 });
    await page.waitForTimeout(800);

    // Se usa el botón real de la cabecera (Chrome intercepta Ctrl+K como atajo
    // del navegador). El atajo de la app queda cubierto por la prueba manual.
    await page.locator('#velocita-header [title^="Buscador global"]').click();

    const finder = page.getByRole("dialog", { name: /buscador global/i });
    await expect(finder).toBeVisible();
    await expect(finder.getByRole("combobox", { name: /buscar en velocita/i })).toBeFocused();
    await page.waitForTimeout(300);

    await page.keyboard.press("Escape");
    await expect(finder).toHaveCount(0);
  });

  test("abre el Design kit desde Global y lo cierra", async ({ page }) => {
    await page.goto("/wp-admin/admin.php?page=velocita-builder", { waitUntil: "domcontentloaded" });
    await expect(page.locator("#app-root.vbe-shell")).toBeVisible({ timeout: 60_000 });

    await page.getByRole("button", { name: /^global$/i }).click();
    await page.getByRole("button", { name: /design kit/i }).click();

    const dialog = page.getByRole("dialog", { name: /design kit/i });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: /^cerrar$/i }).click();
    await expect(dialog).toHaveCount(0);
  });

  test("arrastrar una sección al lienzo vacío inserta una sola", async ({ page }) => {
    await page.goto("/wp-admin/admin.php?page=velocita-builder", { waitUntil: "domcontentloaded" });
    await expect(page.locator("#app-root.vbe-shell")).toBeVisible({ timeout: 60_000 });
    await page.waitForTimeout(800);

    await page.locator('#velocita-header [title="Gestionar paginas"]').click();
    await page.getByRole("button", { name: /nueva pagina/i }).click();
    await page.getByPlaceholder("Nueva pagina").fill("QA Drag");
    await page.getByRole("button", { name: /crear pagina/i }).click();
    await expect(page.getByText("Arrastra widgets aqui")).toBeVisible();

    const countNodes = () => page.locator(".velocita-canvas-node").count();
    expect(await countNodes()).toBe(0);

    // Drop sintético sobre la zona vacía: el evento burbujea por los tres
    // ancestros con onDrop y antes insertaba el widget tres veces.
    const dropWidget = async (type: string, label: string) => {
      await page.evaluate(({ type, label }) => {
        const tile = [...document.querySelectorAll(".vbe-tile")].find((el) =>
          (el.textContent || "").includes(label),
        ) as HTMLElement | undefined;
        const dropZone = document.querySelector("[data-vb-dropzone]") as HTMLElement | null;
        if (!tile || !dropZone) throw new Error("No se encontró el tile o la zona de drop");
        const data = new DataTransfer();
        data.setData("text/plain", type);
        tile.dispatchEvent(new DragEvent("dragstart", { bubbles: true, dataTransfer: data }));
        dropZone.dispatchEvent(new DragEvent("dragover", { bubbles: true, dataTransfer: data }));
        dropZone.dispatchEvent(new DragEvent("drop", { bubbles: true, dataTransfer: data }));
      }, { type, label });
      await page.waitForTimeout(400);
      const count = await countNodes();
      await page.keyboard.press("Control+z");
      await page.waitForTimeout(400);
      return count;
    };

    expect(await dropWidget("section", "Seccion")).toBe(1);
    expect(await dropWidget("container", "Container")).toBe(1);
  });

  test("abre la estructura y la cierra desde su botón", async ({ page }) => {
    await page.goto("/wp-admin/admin.php?page=velocita-builder", { waitUntil: "domcontentloaded" });
    await expect(page.locator("#app-root.vbe-shell")).toBeVisible({ timeout: 60_000 });

    await page.getByRole("button", { name: /^estructura$/i }).click();

    const tree = page.getByRole("tree", { name: /estructura de la pagina/i });
    await expect(tree).toBeVisible();

    await page.getByRole("button", { name: /cerrar estructura/i }).click();
    await expect(tree).toHaveCount(0);
  });
});
