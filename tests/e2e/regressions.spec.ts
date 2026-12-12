import {
  test,
  expect,
  request as playwrightRequest,
  type APIRequestContext,
} from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import {
  baseURL,
  baseUrlSkipReason,
  ensureAuthenticated,
  skipReason,
} from "./support/env";

/**
 * Regresiones de los defectos detectados en Velocita Builder 1.9.0.
 *
 * Los tests son de solo lectura:
 * - No crean ni publican contenido.
 * - No generan Application Passwords ni activan MCP.
 * - No guardan páginas existentes.
 *
 * Si el escenario no existe en el sitio de pruebas (por ejemplo, ninguna
 * página publicada con `form.vb-form`), el test se omite con un motivo
 * explícito en lugar de fallar. Sin `VB_E2E_BASE_URL` se omiten todos.
 */

const publicReason = baseUrlSkipReason();
const authReason = skipReason();

const HOME_BUDGET_BYTES = 500 * 1024;
const MAX_INLINE_BASE64_CHARS = 100 * 1024;

/** Contexto de API sin cookies: simula a un visitante anónimo. */
async function withCleanApi<T>(fn: (api: APIRequestContext) => Promise<T>): Promise<T> {
  const api = await playwrightRequest.newContext({
    baseURL,
    ignoreHTTPSErrors: true,
  });
  try {
    return await fn(api);
  } finally {
    await api.dispose();
  }
}

interface FormPage {
  url: string;
  html: string;
}

/**
 * Busca una página publicada que ya renderice un formulario de Velocita.
 *
 * No crea contenido: usa la home, los sitemaps de WordPress y el listado REST
 * de páginas publicadas. Devuelve `null` si no encuentra ninguna.
 */
async function findPublishedForm(): Promise<FormPage | null> {
  const api = await playwrightRequest.newContext({
    baseURL,
    ignoreHTTPSErrors: true,
  });

  try {
    const urls = new Set<string>(["/"]);

    for (const path of ["/wp-sitemap-posts-page-1.xml", "/wp-sitemap-posts-post-1.xml"]) {
      const response = await api.get(path, { failOnStatusCode: false });
      if (!response.ok()) continue;
      const xml = await response.text();
      for (const match of xml.matchAll(/<loc>([^<]+)<\/loc>/gi)) {
        urls.add(match[1].trim());
      }
    }

    try {
      const response = await api.get("/wp-json/wp/v2/pages?per_page=20&_fields=link", {
        failOnStatusCode: false,
      });
      if (response.ok()) {
        const items = (await response.json()) as Array<{ link?: string }>;
        for (const item of items) {
          if (item.link) urls.add(item.link);
        }
      }
    } catch {
      // REST restringido: seguimos con home + sitemaps.
    }

    const origin = new URL(baseURL).origin;
    const candidates = [...urls]
      .filter((url) => url.startsWith("/") || url.startsWith(origin))
      .slice(0, 15);

    for (const url of candidates) {
      const response = await api.get(url, { failOnStatusCode: false, maxRedirects: 5 });
      if (!response.ok()) continue;

      const contentType = response.headers()["content-type"] || "";
      if (!/text\/html/i.test(contentType)) continue;

      const html = await response.text();
      if (/<form\b[^>]*class=["'][^"']*\bvb-form\b/i.test(html)) {
        return { url, html };
      }
    }

    return null;
  } finally {
    await api.dispose();
  }
}

test.describe("Regresión · plantillas privadas sin sesión", () => {
  test.skip(publicReason !== "", publicReason);

  test("la API REST pública no expone velocita_layout", async () => {
    await withCleanApi(async (api) => {
      const response = await api.get("/wp-json/wp/v2/velocita_layout", {
        failOnStatusCode: false,
      });

      expect(
        [401, 403, 404],
        `GET /wp-json/wp/v2/velocita_layout devolvió ${response.status()}; las plantillas deben ser privadas.`,
      ).toContain(response.status());
    });
  });

  test("el listado por query y el sitemap de WordPress no publican plantillas", async () => {
    await withCleanApi(async (api) => {
      // Sin sesión, `?post_type=velocita_layout` debe dar 404, redirección o
      // una página que no enumere plantillas.
      const listing = await api.get("/?post_type=velocita_layout", {
        failOnStatusCode: false,
        maxRedirects: 0,
      });
      expect(
        [200, 301, 302, 303, 307, 308, 401, 403, 404],
        `Estado inesperado del listado: ${listing.status()}`,
      ).toContain(listing.status());

      if (listing.status() === 200) {
        const html = await listing.text();
        expect(html, "La query no debe renderizar el archivo del CPT").not.toMatch(
          /post-type-archive-velocita_layout/i,
        );
        expect(
          html,
          "La query no debe enlazar plantillas individuales",
        ).not.toMatch(/href=["'][^"']*\/velocita_layout\//i);
      }

      // El índice de sitemaps no debe anunciar el proveedor del CPT privado.
      const index = await api.get("/wp-sitemap.xml", { failOnStatusCode: false });
      if (index.status() === 200) {
        const xml = await index.text();
        expect(xml).not.toContain("wp-sitemap-posts-velocita_layout");
      }

      // Y el sub-sitemap directo del CPT no debe existir públicamente.
      const direct = await api.get("/wp-sitemap-posts-velocita_layout-1.xml", {
        failOnStatusCode: false,
      });
      expect(
        [401, 403, 404],
        `El sitemap del CPT privado devolvió ${direct.status()}`,
      ).toContain(direct.status());
    });
  });
});

test.describe("Regresión · peso de la home y base64", () => {
  test.skip(publicReason !== "", publicReason);

  test("la home está por debajo del presupuesto y no embebe base64 gigante", async () => {
    await withCleanApi(async (api) => {
      const response = await api.get("/", { failOnStatusCode: false });
      test.skip(response.status() !== 200, `Home no disponible (HTTP ${response.status()}).`);

      const contentType = response.headers()["content-type"] || "";
      test.skip(
        !/text\/html/i.test(contentType),
        `La home no devuelve HTML (${contentType || "sin content-type"}).`,
      );

      const html = await response.text();
      test.skip(
        html.trim().length < 200,
        "La home está vacía o es un shell dinámico: no hay payload que medir.",
      );

      const bytes = Buffer.byteLength(html, "utf8");
      expect(
        bytes,
        `HTML de la home: ${(bytes / 1024).toFixed(1)} KB (presupuesto ${HOME_BUDGET_BYTES / 1024} KB)`,
      ).toBeLessThan(HOME_BUDGET_BYTES);

      // Cualquier imagen embebida como data URI cuenta; se compara el payload
      // base64 (sin espacios) con el límite de 100 KB.
      const embedded = [...html.matchAll(/data:image\/[a-z0-9.+-]+;base64,([^"'\s\\]+)/gi)];
      const oversized = embedded.filter(
        (match) => match[1].replace(/\s+/g, "").length > MAX_INLINE_BASE64_CHARS,
      );

      expect(
        oversized.map((match) => match[0].slice(0, 80)),
        `${oversized.length} imagen(es) base64 superan los 100 KB`,
      ).toEqual([]);
    });
  });
});

test.describe("Regresión · editor", () => {
  test.skip(authReason !== "", authReason);

  test.beforeEach(async ({ page }) => {
    await ensureAuthenticated(page);
    await page.goto("/wp-admin/admin.php?page=velocita-builder", {
      waitUntil: "domcontentloaded",
    });
    await expect(page.locator("#app-root.vbe-shell")).toBeVisible({ timeout: 60_000 });
  });

  test("wp.media está disponible para la biblioteca de medios", async ({ page }) => {
    const mediaType = await page.evaluate(
      () => typeof (window as unknown as { wp?: { media?: unknown } }).wp?.media,
    );

    expect(
      mediaType,
      "El editor debe encolar wp_enqueue_media(): wp.media no está definido.",
    ).toBe("function");
  });

  test("el plugin de demostración ya no se inyecta en el editor", async ({ page }) => {
    await page.waitForTimeout(800);
    const bodyText = await page.locator("body").innerText();

    expect(bodyText, "Sigue apareciendo el widget del plugin demo").not.toContain(
      "Plugin Widget",
    );
    expect(bodyText, "Sigue apareciendo el contenido del plugin demo").not.toContain(
      "Hola desde Plugin",
    );
  });

  // Los 15 tools MCP ya se validan en `mcp.spec.ts` (con omisión explícita si
  // el sitio todavía sirve 13). No se duplica aquí ni se generan credenciales.
});

test.describe("Regresión · formularios accesibles", () => {
  test.skip(publicReason !== "", publicReason);

  test("los campos de un formulario publicado tienen etiqueta asociada", async ({ page }) => {
    const found = await findPublishedForm();
    test.skip(
      found === null,
      "No hay ninguna página publicada con form.vb-form: no se crea contenido en el sitio de pruebas.",
    );

    const { url } = found as FormPage;
    await page.goto(url, { waitUntil: "domcontentloaded" });

    const form = page.locator("form.vb-form").first();
    await expect(form).toBeVisible({ timeout: 15_000 });

    const controlCount = await form
      .locator('input:not([type="hidden"]), textarea, select')
      .count();
    test.skip(
      controlCount === 0,
      "El formulario encontrado no tiene campos de entrada visibles.",
    );

    const results = await new AxeBuilder({ page })
      .include("form.vb-form")
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();

    const blockingLabels = results.violations.filter(
      (violation) =>
        violation.id === "label" &&
        (violation.impact === "serious" || violation.impact === "critical"),
    );

    expect(
      blockingLabels.map((violation) => ({
        id: violation.id,
        impact: violation.impact,
        nodes: violation.nodes.map((node) => node.target.join(" ")),
      })),
      `[axe] ${url}: etiquetas graves/críticas en form.vb-form`,
    ).toEqual([]);

    // Refuerzo estructural: los controles que no van envueltos en <label> ni
    // tienen aria-label deben declarar id + label[for]. Checkbox y radio
    // envueltos en <label> siguen siendo válidos.
    const offenders = await form.evaluate((element) => {
      const formElement = element as HTMLFormElement;
      const controls = Array.from(
        formElement.querySelectorAll<HTMLElement>("input, textarea, select"),
      );
      const invalid: string[] = [];

      for (const control of controls) {
        const tag = control.tagName.toLowerCase();
        const type = (control.getAttribute("type") || "").toLowerCase();

        if (
          tag === "input" &&
          ["hidden", "submit", "button", "reset", "image"].includes(type)
        ) {
          continue;
        }
        // Honeypot y campos ocultos deliberadamente fuera del árbol de a11y.
        if (control.getAttribute("aria-hidden") === "true") continue;
        if (
          control.hasAttribute("aria-label") ||
          control.hasAttribute("aria-labelledby")
        ) {
          continue;
        }
        if (control.closest("label")) continue;

        const id = control.getAttribute("id") || "";
        const hasMatchingLabel =
          id !== "" &&
          formElement.querySelector(`label[for="${CSS.escape(id)}"]`) !== null;

        if (!hasMatchingLabel) {
          invalid.push(control.outerHTML.slice(0, 180));
        }
      }

      return invalid;
    });

    expect(
      offenders,
      `[${url}] Controles sin id + label[for] ni etiqueta envolvente`,
    ).toEqual([]);
  });
});
