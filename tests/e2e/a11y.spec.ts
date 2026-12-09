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

interface BlockingNode {
  rule: string;
  impact: string;
  target: string;
  html: string;
}

/**
 * Separa los nodos graves/críticos en conocidos (baseline documentada en el
 * informe) y nuevos. El gate sigue fallando ante cualquier nodo no baseline.
 */
function collectBlocking(results: AxeResults, knownSelectors: string[] = []): {
  unknown: BlockingNode[];
  known: BlockingNode[];
} {
  const unknown: BlockingNode[] = [];
  const known: BlockingNode[] = [];

  for (const violation of results.violations) {
    if (!violation.impact || !BLOCKING_IMPACTS.includes(violation.impact)) continue;
    for (const node of violation.nodes) {
      const entry: BlockingNode = {
        rule: violation.id,
        impact: violation.impact,
        target: node.target.join(" "),
        html: node.html,
      };
      const isKnown = knownSelectors.some((selector) =>
        node.target.some((target) => typeof target === "string" && (target === selector || target.startsWith(`${selector} `))),
      );
      (isKnown ? known : unknown).push(entry);
    }
  }
  return { unknown, known };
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

const ADMIN_SCREENS = [
  { slug: "velocita-site-settings", name: "Ajustes del sitio", emptyState: false, known: [] },
  { slug: "velocita-roles", name: "Roles y permisos", emptyState: false, known: [] },
  { slug: "velocita-breakpoints", name: "Breakpoints", emptyState: false, known: [] },
  { slug: "velocita-form-submissions", name: "Envíos de formularios", emptyState: true, known: [] },
  { slug: "velocita-crm-settings", name: "Integraciones CRM", emptyState: false, known: [] },
  { slug: "velocita-audit", name: "Auditoría", emptyState: true, known: [] },
] as const;

/**
 * Sin baseline de contraste: `.vb-page-desc` y `.description` ya cumplen AA
 * tras el ajuste de `--vb-slate-500` en admin-ui.css. Cualquier nodo
 * serious/critical debe hacer fallar el gate.
 */
const KNOWN_CONTRAST_SELECTORS: string[] = [];

test.describe("Accesibilidad de administración", () => {
  test.skip(reason !== "", reason);

  test.beforeEach(async ({ page }) => {
    await ensureAuthenticated(page);
  });

  for (const screen of ADMIN_SCREENS) {
    test(`${screen.name} sin violaciones graves`, async ({ page }) => {
      await page.goto(`/wp-admin/admin.php?page=${screen.slug}`, { waitUntil: "domcontentloaded" });

      const admin = page.locator(".velocita-admin").first();
      await expect(admin).toBeVisible({ timeout: 60_000 });
      await expect(admin.locator("h1").first()).toBeVisible();

      if (screen.emptyState) {
        const rows = admin.locator("table tbody tr");
        if ((await rows.count()) === 0) {
          const empty = admin.locator(".vb-empty");
          await expect(empty).toBeVisible();
          await expect(empty.locator("h2, h3").first()).toBeVisible();
          console.log(`[axe] ${screen.name}: empty state validado.`);
        }
      }

      const results = await new AxeBuilder({ page })
        .include(".velocita-admin")
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();

      const knownSelectors = [...KNOWN_CONTRAST_SELECTORS, ...screen.known];
      const { unknown, known } = collectBlocking(results, knownSelectors);
      const report = summary(screen.slug, results);
      console.log(report);
      if (known.length > 0) {
        console.log(`[axe] ${screen.slug}: baseline conocida (no bloquea): ${known.map((node) => `${node.rule} ${node.target}`).join(", ")}`);
      }

      expect(unknown, `${report}\nNuevos nodos graves: ${JSON.stringify(unknown, null, 2)}`).toEqual([]);
    });
  }
});
