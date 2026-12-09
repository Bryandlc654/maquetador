import { test, expect, type Page } from "@playwright/test";
import { ensureAuthenticated, isIgnorableConsoleError, skipReason } from "./support/env";

/**
 * Interacciones de widgets en el editor real.
 *
 * Cada test crea una página LOCAL desde Page Manager (no se guarda en
 * WordPress: `handleCreatePage` solo añade la página al estado del editor).
 * No se pulsa Publicar/Actualizar ni se tocan páginas existentes.
 */

const reason = skipReason();

interface Diagnostics {
  errors: string[];
}

function watchDiagnostics(page: Page): Diagnostics {
  const diagnostics: Diagnostics = { errors: [] };
  page.on("console", (message) => {
    if (message.type() === "error" && !isIgnorableConsoleError(message.text())) {
      diagnostics.errors.push(`console: ${message.text()}`);
    }
  });
  page.on("pageerror", (error) => diagnostics.errors.push(`pageerror: ${error.message}`));
  return diagnostics;
}

async function openEditor(page: Page): Promise<void> {
  await page.goto("/wp-admin/admin.php?page=velocita-builder", { waitUntil: "domcontentloaded" });
  await expect(page.locator("#app-root.vbe-shell")).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(500);
}

async function newLocalPage(page: Page, title: string): Promise<void> {
  await page.locator('#velocita-header [title="Gestionar paginas"]').click();
  await page.getByRole("button", { name: /nueva pagina/i }).click();
  await page.getByPlaceholder("Nueva pagina").fill(title);
  await page.getByRole("button", { name: /crear pagina/i }).click();
  await expect(page.getByText("Arrastra widgets aqui")).toBeVisible();
  await page.waitForTimeout(300);
}

/** Índice del tile cuyo dragstart declara el tipo real (evita etiquetas duplicadas). */
async function tileIndexByType(page: Page, type: string): Promise<number> {
  return page.evaluate((widgetType) => {
    const tiles = Array.from(document.querySelectorAll<HTMLElement>(".vbe-tile"));
    return tiles.findIndex((tile) => {
      const probe = new DataTransfer();
      tile.dispatchEvent(new DragEvent("dragstart", { bubbles: true, dataTransfer: probe }));
      return probe.getData("text/plain") === widgetType;
    });
  }, type);
}

async function clickTile(page: Page, type: string): Promise<void> {
  const index = await tileIndexByType(page, type);
  expect(index, `No se encontró el tile ${type}`).toBeGreaterThanOrEqual(0);
  await page.locator(".vbe-tile").nth(index).click();
  await page.waitForTimeout(300);
}

async function dragTileTo(page: Page, type: string, targetSelector: string): Promise<void> {
  await page.evaluate(
    ({ widgetType, selector }) => {
      const tiles = Array.from(document.querySelectorAll<HTMLElement>(".vbe-tile"));
      let tile: HTMLElement | null = null;
      for (const candidate of tiles) {
        const probe = new DataTransfer();
        candidate.dispatchEvent(new DragEvent("dragstart", { bubbles: true, dataTransfer: probe }));
        if (probe.getData("text/plain") === widgetType) {
          tile = candidate;
          break;
        }
      }
      const target = document.querySelector<HTMLElement>(selector);
      if (!tile || !target) throw new Error(`No se encontró tile ${widgetType} o destino ${selector}`);

      const data = new DataTransfer();
      data.setData("text/plain", widgetType);
      target.dispatchEvent(new DragEvent("dragover", { bubbles: true, cancelable: true, dataTransfer: data }));
      target.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: data }));
      tile.dispatchEvent(new DragEvent("dragend", { bubbles: true, dataTransfer: data }));
    },
    { widgetType: type, selector: targetSelector },
  );
  await page.waitForTimeout(300);
}

async function dragNodeTo(page: Page, sourceId: string, targetSelector: string): Promise<void> {
  await page.evaluate(
    ({ id, selector }) => {
      const source = document.querySelector<HTMLElement>(`[data-el-id="${id}"]`);
      const target = document.querySelector<HTMLElement>(selector);
      if (!source || !target) throw new Error(`No se encontró nodo ${id} o destino ${selector}`);
      const data = new DataTransfer();
      data.setData("text/plain", `reorder:${id}`);
      source.dispatchEvent(new DragEvent("dragstart", { bubbles: true, dataTransfer: data }));
      target.dispatchEvent(new DragEvent("dragover", { bubbles: true, cancelable: true, dataTransfer: data }));
      target.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: data }));
      source.dispatchEvent(new DragEvent("dragend", { bubbles: true, dataTransfer: data }));
    },
    { id: sourceId, selector: targetSelector },
  );
  await page.waitForTimeout(300);
}

async function allNodeIds(page: Page): Promise<string[]> {
  return page
    .locator(".velocita-canvas-node[data-el-id]")
    .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("data-el-id") || ""));
}

async function topLevelIds(page: Page): Promise<string[]> {
  return page
    .locator("#velocita-canvas-content > .velocita-canvas-node[data-el-id]")
    .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("data-el-id") || ""));
}

async function childIdsOf(page: Page, parentId: string): Promise<string[]> {
  return page.evaluate((id) => {
    const parent = document.querySelector<HTMLElement>(`[data-el-id="${id}"]`);
    const container = parent?.querySelector<HTMLElement>(".vb-drop-container");
    if (!container) return [];
    return Array.from(container.children)
      .map((child) => child.querySelector<HTMLElement>("[data-el-id]"))
      .filter((child): child is HTMLElement => child !== null)
      .map((child) => child.getAttribute("data-el-id") || "");
  }, parentId);
}

async function parentIdOf(page: Page, id: string): Promise<string | null> {
  return page.evaluate((nodeId) => {
    const node = document.querySelector<HTMLElement>(`[data-el-id="${nodeId}"]`);
    const parent = node?.parentElement?.closest<HTMLElement>("[data-el-id]");
    return parent?.getAttribute("data-el-id") || null;
  }, id);
}

async function selectNode(page: Page, id: string): Promise<void> {
  await page.locator(`[data-el-id="${id}"]`).first().click({ position: { x: 8, y: 8 } });
  await page.waitForTimeout(200);
}

async function selectNodeAndInspector(page: Page, id: string): Promise<void> {
  await selectNode(page, id);
  await page.getByRole("tab", { name: /^inspector$/i }).click();
  await page.waitForTimeout(250);
}

function expectUniqueIds(ids: string[]): void {
  expect(new Set(ids).size, `ids repetidos: ${ids.join(", ")}`).toBe(ids.length);
}

test.describe("Interacciones de widgets", () => {
  test.skip(reason !== "", reason);

  test.beforeEach(async ({ page }) => {
    await ensureAuthenticated(page);
    await openEditor(page);
  });

  test("click en tile inserta exactamente un nodo", async ({ page }) => {
    const diagnostics = watchDiagnostics(page);
    await newLocalPage(page, "QA Click");

    for (const [type, className] of [
      ["section", "vb-type-section"],
      ["container", "vb-type-container"],
      ["heading", "vb-type-heading"],
      ["price_list", "vb-type-price_list"],
    ] as const) {
      await clickTile(page, type);
      await expect(page.locator(`#velocita-canvas-content > .${className}`)).toHaveCount(1);

      const ids = await allNodeIds(page);
      expect(ids).toHaveLength(1);
      expectUniqueIds(ids);

      await page.keyboard.press("Control+z");
      await page.waitForTimeout(250);
      await expect(page.locator(".velocita-canvas-node")).toHaveCount(0);
    }

    expect(diagnostics.errors).toEqual([]);
  });

  test("la toolbar del primer nodo no se recorta por arriba", async ({ page }) => {
    const diagnostics = watchDiagnostics(page);
    await newLocalPage(page, "QA Toolbar");

    await clickTile(page, "section");
    const node = page.locator("#velocita-canvas-content > .velocita-canvas-node").first();
    const toolbar = node.locator(".vb-node-toolbar").first();
    await expect(toolbar).toHaveCount(1);

    const nodeBox = await node.boundingBox();
    const toolbarBox = await toolbar.boundingBox();
    expect(nodeBox).not.toBeNull();
    expect(toolbarBox).not.toBeNull();
    expect(toolbarBox!.y).toBeGreaterThanOrEqual(nodeBox!.y - 1);

    expect(diagnostics.errors).toEqual([]);
  });

  test("drag de Heading dentro de una Section crea un solo hijo con el padre correcto", async ({ page }) => {
    const diagnostics = watchDiagnostics(page);
    await newLocalPage(page, "QA Drag Hijo");

    await clickTile(page, "section");
    const [sectionId] = await topLevelIds(page);
    expect(sectionId).toBeTruthy();

    await dragTileTo(page, "heading", `[data-el-id="${sectionId}"] .vb-drop-container`);

    const ids = await allNodeIds(page);
    expect(ids).toHaveLength(2);
    expectUniqueIds(ids);

    const headingId = ids.find((id) => id !== sectionId);
    expect(headingId).toBeTruthy();
    expect(await parentIdOf(page, headingId!)).toBe(sectionId);
    expect(await childIdsOf(page, sectionId)).toEqual([headingId]);

    expect(diagnostics.errors).toEqual([]);
  });

  test("drag entre contenedores mueve el elemento sin duplicarlo ni perderlo", async ({ page }) => {
    const diagnostics = watchDiagnostics(page);
    await newLocalPage(page, "QA Drag Entre");

    await clickTile(page, "section");
    await clickTile(page, "section");
    const sections = await topLevelIds(page);
    expect(sections).toHaveLength(2);
    const [first, second] = sections;

    await dragTileTo(page, "heading", `[data-el-id="${first}"] .vb-drop-container`);
    const initialIds = await allNodeIds(page);
    expect(initialIds).toHaveLength(3);
    const headingId = initialIds.find((id) => id !== first && id !== second);
    expect(headingId).toBeTruthy();
    expect(await parentIdOf(page, headingId!)).toBe(first);

    await dragNodeTo(page, headingId!, `[data-el-id="${second}"] .vb-drop-container`);

    const finalIds = await allNodeIds(page);
    expect(finalIds.sort()).toEqual(initialIds.sort());
    expect(finalIds).toHaveLength(3);
    expect(await parentIdOf(page, headingId!)).toBe(second);
    expect(await childIdsOf(page, first)).toEqual([]);
    expect(await childIdsOf(page, second)).toEqual([headingId]);

    expect(diagnostics.errors).toEqual([]);
  });

  test("reparentado por teclado saca del contenedor y undo lo revierte", async ({ page }) => {
    const diagnostics = watchDiagnostics(page);
    await newLocalPage(page, "QA Reparent Teclado");

    await clickTile(page, "section");
    const [sectionId] = await topLevelIds(page);

    await dragTileTo(page, "container", `[data-el-id="${sectionId}"] .vb-drop-container`);

    // Al soltar, el editor cambia la sidebar a Inspector; vuelve a Bloques.
    const blocksTab = page.getByRole("tab", { name: /^bloques$/i });
    if ((await blocksTab.getAttribute("aria-selected")) !== "true") {
      await blocksTab.click();
      await page.waitForTimeout(250);
    }

    const [containerId] = await childIdsOf(page, sectionId);
    expect(containerId).toBeTruthy();
    await dragTileTo(page, "heading", `[data-el-id="${containerId}"] .vb-drop-container`);

    const [headingId] = await childIdsOf(page, containerId);
    expect(headingId).toBeTruthy();
    expect(await parentIdOf(page, headingId)).toBe(containerId);

    await page.getByRole("button", { name: /^estructura$/i }).click();
    await page.locator(`[data-treeitem-id="${headingId}"] .velocita-tree-row`).click();
    await page.waitForTimeout(250);
    await page.evaluate(() => {
      window.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "ArrowLeft",
          ctrlKey: true,
          shiftKey: true,
          bubbles: true,
        }),
      );
    });
    await page.waitForTimeout(400);
    expect(await parentIdOf(page, headingId)).toBe(sectionId);

    await page.keyboard.press("Control+z");
    await page.waitForTimeout(400);
    expect(await parentIdOf(page, headingId)).toBe(containerId);

    expect(diagnostics.errors).toEqual([]);
  });

  test("duplicar una Section clona hijos una sola vez y sin ids repetidos", async ({ page }) => {
    const diagnostics = watchDiagnostics(page);
    await newLocalPage(page, "QA Duplicar");

    await clickTile(page, "section");
    const [sectionId] = await topLevelIds(page);
    await dragTileTo(page, "heading", `[data-el-id="${sectionId}"] .vb-drop-container`);
    await expect(page.locator(".velocita-canvas-node")).toHaveCount(2);

    await selectNode(page, sectionId);
    await page.locator('.vbe-inspector [aria-label="Duplicar"]').click();
    await page.waitForTimeout(300);

    const tops = await topLevelIds(page);
    expect(tops).toHaveLength(2);
    const ids = await allNodeIds(page);
    expect(ids).toHaveLength(4);
    expectUniqueIds(ids);

    expect(await childIdsOf(page, tops[0])).toHaveLength(1);
    expect(await childIdsOf(page, tops[1])).toHaveLength(1);
    expect(await childIdsOf(page, tops[0])).not.toEqual(await childIdsOf(page, tops[1]));

    expect(diagnostics.errors).toEqual([]);
  });

  test("duplicar un hijo se deshace en un solo paso", async ({ page }) => {
    const diagnostics = watchDiagnostics(page);
    await newLocalPage(page, "QA Undo Duplicar Hijo");

    await clickTile(page, "section");
    const [sectionId] = await topLevelIds(page);
    await dragTileTo(page, "heading", `[data-el-id="${sectionId}"] .vb-drop-container`);
    await expect(page.locator(".velocita-canvas-node")).toHaveCount(2);

    const [headingId] = (await allNodeIds(page)).filter((id) => id !== sectionId);
    await selectNodeAndInspector(page, headingId);
    await page.locator('.vbe-inspector [aria-label="Duplicar"]').click();
    await expect(page.locator(".velocita-canvas-node")).toHaveCount(3);

    // Un solo undo debe quitar el clon; el segundo deshace la inserción
    // original. Antes había un snapshot extra y el segundo undo no hacía nada.
    await page.keyboard.press("Control+z");
    await page.waitForTimeout(300);
    await expect(page.locator(".velocita-canvas-node")).toHaveCount(2);

    await page.keyboard.press("Control+z");
    await page.waitForTimeout(300);
    await expect(page.locator(".velocita-canvas-node")).toHaveCount(1);

    expect(diagnostics.errors).toEqual([]);
  });

  test("borrar, undo restaura y redo vuelve a borrar", async ({ page }) => {
    const diagnostics = watchDiagnostics(page);
    await newLocalPage(page, "QA Undo Borrar");

    await clickTile(page, "heading");
    const [headingId] = await allNodeIds(page);
    expect(headingId).toBeTruthy();

    await selectNodeAndInspector(page, headingId);
    await page.locator('.vbe-inspector [aria-label="Eliminar"]').click();
    await expect(page.locator(".velocita-canvas-node")).toHaveCount(0);

    await page.keyboard.press("Control+z");
    await page.waitForTimeout(300);
    await expect(page.locator(".velocita-canvas-node")).toHaveCount(1);

    await page.keyboard.press("Control+y");
    await page.waitForTimeout(300);
    await expect(page.locator(".velocita-canvas-node")).toHaveCount(0);

    expect(diagnostics.errors).toEqual([]);
  });

  test("insertar + undo/redo no deja nodos fantasma", async ({ page }) => {
    const diagnostics = watchDiagnostics(page);
    await newLocalPage(page, "QA Undo Insertar");

    await clickTile(page, "container");
    await expect(page.locator(".velocita-canvas-node")).toHaveCount(1);

    await page.keyboard.press("Control+z");
    await page.waitForTimeout(250);
    await expect(page.locator(".velocita-canvas-node")).toHaveCount(0);

    await page.keyboard.press("Control+y");
    await page.waitForTimeout(250);
    await expect(page.locator(".velocita-canvas-node")).toHaveCount(1);

    await page.keyboard.press("Control+z");
    await page.waitForTimeout(250);
    await expect(page.locator(".velocita-canvas-node")).toHaveCount(0);

    expect(diagnostics.errors).toEqual([]);
  });

  test("Price List añade y quita filas", async ({ page }) => {
    const diagnostics = watchDiagnostics(page);
    await newLocalPage(page, "QA Price List");

    await clickTile(page, "price_list");
    const [nodeId] = await allNodeIds(page);
    await selectNodeAndInspector(page, nodeId);

    const nameInputs = page.locator('input[aria-label="Nombre del elemento"]');
    await expect(nameInputs).toHaveCount(3);
    await expect(page.locator(".vb-price-list li")).toHaveCount(3);

    await page.getByRole("button", { name: /añadir elemento/i }).click();
    await expect(nameInputs).toHaveCount(4);
    await expect(page.locator(".vb-price-list li")).toHaveCount(4);

    await page.getByRole("button", { name: /quitar elemento/i }).last().click();
    await expect(nameInputs).toHaveCount(3);
    await expect(page.locator(".vb-price-list li")).toHaveCount(3);

    expect(diagnostics.errors).toEqual([]);
  });

  test("Hotspot añade un punto y guarda sus coordenadas", async ({ page }) => {
    const diagnostics = watchDiagnostics(page);
    await newLocalPage(page, "QA Hotspot");

    await clickTile(page, "hotspot");
    const [nodeId] = await allNodeIds(page);
    await selectNodeAndInspector(page, nodeId);

    const points = page.locator('.vb-hotspot [role="img"]');
    await expect(points).toHaveCount(3);

    await page.getByRole("button", { name: /añadir punto/i }).click();
    await expect(points).toHaveCount(4);

    const lastX = page.locator('input[aria-label="Posicion X (0-100)"]').last();
    const lastY = page.locator('input[aria-label="Posicion Y (0-100)"]').last();
    await lastX.fill("80");
    await lastY.fill("20");
    await lastY.blur();
    await page.waitForTimeout(300);

    const position = await points.last().evaluate((point) => {
      const element = point as HTMLElement;
      return { left: element.style.left, top: element.style.top };
    });
    expect(position).toEqual({ left: "80%", top: "20%" });

    await page.getByRole("button", { name: /quitar punto/i }).last().click();
    await expect(points).toHaveCount(3);

    expect(diagnostics.errors).toEqual([]);
  });

  test("SoundCloud rechaza URL inválida y previsualiza una válida", async ({ page }) => {
    const diagnostics = watchDiagnostics(page);
    await newLocalPage(page, "QA SoundCloud");

    await clickTile(page, "soundcloud");
    const [nodeId] = await allNodeIds(page);
    await selectNodeAndInspector(page, nodeId);

    const urlInput = page.locator('input[id^="vb-soundcloud-url-"]');
    await urlInput.fill("https://example.com/no-es-soundcloud");
    await page.waitForTimeout(300);

    await expect(page.getByText(/La URL no es valida/i)).toBeVisible();
    await expect(page.locator(".vb-soundcloud")).toContainText(/URL no valida/i);

    await urlInput.fill("https://soundcloud.com/artista/tema");
    await page.waitForTimeout(300);

    await expect(page.getByText(/La URL no es valida/i)).toHaveCount(0);
    await expect(page.locator(".vb-soundcloud")).not.toContainText(/URL no valida/i);
    await expect(page.locator(".vb-soundcloud")).toContainText(/iframe se inserta en el frontend/i);

    expect(diagnostics.errors).toEqual([]);
  });

  test("Testimonial Carousel añade y quita testimonios", async ({ page }) => {
    const diagnostics = watchDiagnostics(page);
    await newLocalPage(page, "QA Testimonios");

    await clickTile(page, "testimonial_carousel");
    const [nodeId] = await allNodeIds(page);
    await selectNodeAndInspector(page, nodeId);

    const quotes = page.locator('textarea[aria-label="Cita del testimonio"]');
    await expect(quotes).toHaveCount(3);

    await page.getByRole("button", { name: /añadir testimonio/i }).click();
    await expect(quotes).toHaveCount(4);

    await page.getByRole("button", { name: /quitar testimonio/i }).last().click();
    await expect(quotes).toHaveCount(3);

    expect(diagnostics.errors).toEqual([]);
  });

  test("Progress Tracker añade y quita pasos", async ({ page }) => {
    const diagnostics = watchDiagnostics(page);
    await newLocalPage(page, "QA Progreso");

    await clickTile(page, "progress_tracker");
    const [nodeId] = await allNodeIds(page);
    await selectNodeAndInspector(page, nodeId);

    const labels = page.locator('input[aria-label="Titulo del paso"]');
    await expect(labels).toHaveCount(3);

    await page.getByRole("button", { name: /añadir paso/i }).click();
    await expect(labels).toHaveCount(4);

    await page.getByRole("button", { name: /quitar paso/i }).last().click();
    await expect(labels).toHaveCount(3);

    expect(diagnostics.errors).toEqual([]);
  });
});
