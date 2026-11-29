import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import type { AxeResults, ImpactValue, Result } from "axe-core";
import { ensureAuthenticated, skipReason } from "./support/env";

/**
 * Accesibilidad automatizada con axe.
 *
 * Solo falla en impactos `serious` o `critical`: el objetivo del gate es no
 * romper el release por matices de `moderate` (se revisan en el informe WCAG).
 * Se limita el análisis al marcado propio de Velocita para no atribuir al
 * plugin problemas del chrome de WordPress ni de otros plugins.
 */

const reason = skipReason();
const BLOCKING_IMPACTS: ImpactValue[] = ["serious", "critical"];

function blocking(results: AxeResults): Result[] {
  return results.violations.filter(
    (violation) => violation.impact && BLOCKING_IMPACTS.includes(violation.impact),
  );
}

function summary(label: string, results: AxeResults): string {
  const lines = [`[axe] ${label}: ${results.violations.length} violación(es), ${blocking(results).length} grave(s)/crítica(s).`];
  for (const violation of results.violations) {
    lines.push(`  - [${violation.impact ?? "unknown"}] ${violation.id}: ${violation.help} (${violation.nodes.length} nodo/s)`);
  }
  return lines.join("\n");
}

test.describe("Accesibilidad del admin", () => {
  test.skip(reason !== "", reason);

  test.beforeEach(async ({ page }) => {
    await ensureAuthenticated(page);
  });

  test("dashboard de Velocita sin violaciones graves", async ({ page }) => {
    await page.goto("/wp-admin/admin.php?page=velocita-home", { waitUntil: "domcontentloaded" });
    await expect(page.locator("#velocita-dashboard")).toBeVisible({ timeout: 60_000 });

    const results = await new AxeBuilder({ page })
      .include("#velocita-dashboard")
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();

    const report = summary("dashboard", results);
    console.log(report);

    expect(blocking(results), report).toEqual([]);
  });

  test("editor sin violaciones graves", async ({ page }) => {
    await page.goto("/wp-admin/admin.php?page=velocita-builder", { waitUntil: "domcontentloaded" });
    await expect(page.locator("#app-root.vbe-shell")).toBeVisible({ timeout: 60_000 });

    const results = await new AxeBuilder({ page })
      .include("#app-root")
      // El contenido de la página (canvas) es del usuario, no chrome del
      // editor; su contraste se revisa en la auditoría de contenido.
      .exclude("#canvas-inner")
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();

    const report = summary("editor", results);
    console.log(report);

    expect(blocking(results), report).toEqual([]);
  });
});
