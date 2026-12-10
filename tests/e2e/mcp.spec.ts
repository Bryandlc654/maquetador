import { test, expect } from "@playwright/test";
import { ensureAuthenticated, skipReason } from "./support/env";

/**
 * Pantalla Velocita > MCP. Solo lectura: no genera application passwords ni
 * cambia opciones, para no dejar credenciales en el sitio de pruebas.
 */

const reason = skipReason();

test.describe("Administración MCP", () => {
  test.skip(reason !== "", reason);

  test.beforeEach(async ({ page }) => {
    await ensureAuthenticated(page);
  });

  test("muestra el endpoint propio, las 13 tools y la seguridad por defecto", async ({ page }) => {
    await page.goto("/wp-admin/admin.php?page=velocita-mcp", { waitUntil: "domcontentloaded" });

    const admin = page.locator(".velocita-admin").first();
    await expect(admin).toBeVisible({ timeout: 60_000 });
    await expect(admin.locator("h1")).toHaveText(/mcp/i);

    await expect(admin.getByText(/wp-json\/velocita\/v1\/mcp/).first()).toBeVisible();

    const tools = admin.locator("code", { hasText: /^velocita-/ });
    await expect(tools).toHaveCount(13);
    await expect(admin.locator("code", { hasText: "velocita-get-site-info" })).toBeVisible();
    await expect(admin.locator("code", { hasText: "velocita-manage-elements" })).toBeVisible();
    await expect(admin.locator("code", { hasText: "velocita-delete-document" })).toBeVisible();

    const readOnly = admin.getByRole("checkbox", { name: /solo lectura/i });
    await expect(readOnly).toBeChecked();
    const allowPublish = admin.getByRole("checkbox", { name: /permitir publicar/i });
    await expect(allowPublish).not.toBeChecked();

    await admin.locator("summary", { hasText: /application password/i }).click();
    await expect(
      admin.getByRole("button", { name: /generar application password/i }),
    ).toBeVisible();
    await expect(
      admin.getByRole("button", { name: /revocar application passwords/i }),
    ).toBeVisible();
  });
});
