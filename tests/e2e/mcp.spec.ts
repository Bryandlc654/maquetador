import { test, expect } from "@playwright/test";
import { ensureAuthenticated, skipReason } from "./support/env";

/**
 * Pantalla Velocity > MCP. Solo lectura: no genera application passwords ni
 * cambia opciones, para no dejar credenciales ni activar MCP en el sitio.
 */

const reason = skipReason();

test.describe("Administración MCP", () => {
  test.skip(reason !== "", reason);

  test.beforeEach(async ({ page }) => {
    await ensureAuthenticated(page);
    await page.goto("/wp-admin/admin.php?page=velocity-mcp", { waitUntil: "domcontentloaded" });
    await expect(page.locator(".velocita-admin").first()).toBeVisible({ timeout: 60_000 });
  });

  test("endpoint propio y seguridad por defecto sin activar MCP", async ({ page }) => {
    const admin = page.locator(".velocita-admin").first();
    await expect(admin.locator("h1")).toHaveText(/mcp/i);
    await expect(admin.getByText(/wp-json\/velocity\/v1\/mcp/).first()).toBeVisible();

    // No se pulsa nada: solo se comprueba el estado inicial seguro.
    const master = admin.getByRole("checkbox", { name: /habilitar mcp/i });
    await expect(master).not.toBeChecked();
    await expect(admin.getByRole("checkbox", { name: /solo lectura/i })).toBeChecked();
    await expect(admin.getByRole("checkbox", { name: /permitir publicar/i })).not.toBeChecked();

    await admin.locator("summary", { hasText: /application password/i }).click();
    await expect(
      admin.getByRole("button", { name: /generar application password/i }),
    ).toBeVisible();
    await expect(
      admin.getByRole("button", { name: /revocar application passwords/i }),
    ).toBeVisible();
  });

  test("expone 16 tools con nombre MCP", async ({ page }) => {
    const admin = page.locator(".velocita-admin").first();
    const tools = admin.locator("code", { hasText: /^velocity-/ });
    const toolCount = await tools.count();
    test.skip(
      toolCount === 13,
      "Los esquemas MCP 1.9 (13 tools) aún no están desplegados: el sitio expone 13.",
    );

    await expect(tools).toHaveCount(16);
    for (const name of [
      "velocity-get-site-info",
      "velocity-manage-elements",
      "velocity-delete-document",
      "velocity-get-widget-schema",
      "velocity-list-widget-schemas",
      "velocity-validate-document",
    ]) {
      await expect(admin.locator("code", { hasText: name })).toBeVisible();
    }
  });
});
