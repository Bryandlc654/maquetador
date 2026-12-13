import { describe, expect, it } from "vitest";
import {
  CUSTOM_ATTRIBUTE_NAME_RE,
  customAttributesToProps,
  isValidCustomAttributeName,
  isReservedCustomAttribute,
  normalizeCustomAttributeName,
  sanitizePageCss,
} from "../../src/utils/customAttributes";
import {
  sanitizeEmail,
  sanitizeHTML,
  sanitizePluginName,
  sanitizeRichText,
  sanitizeText,
} from "../../src/utils/sanitize";

describe("sanitizeHTML", () => {
  it("conserva etiquetas permitidas y elimina las desconocidas", () => {
    expect(sanitizeHTML("<p>Hola <strong>mundo</strong></p>")).toBe(
      "<p>Hola <strong>mundo</strong></p>",
    );
    expect(sanitizeHTML('<iframe src="x"></iframe>')).toBe("");
  });

  it("elimina manejadores de eventos y atributos no permitidos", () => {
    expect(sanitizeHTML('<p class="ok" onclick="alert(1)" data-x="1">Texto</p>')).toBe(
      '<p class="ok">Texto</p>',
    );
    expect(
      sanitizeHTML('<a href="https://example.com" target="_blank" rel="noopener">Ir</a>'),
    ).toBe('<a href="https://example.com" target="_blank" rel="noopener">Ir</a>');
  });

  it("neutraliza URLs y estilos peligrosos", () => {
    expect(sanitizeHTML('<a href="javascript:alert(1)">x</a>')).toBe("<a>x</a>");
    expect(sanitizeHTML('<img src="vbscript:msgbox" />')).toBe("<img />");
    expect(sanitizeHTML('<div style="color:red;background:expression(evil)">x</div>')).toBe(
      '<div style="color:red">x</div>',
    );
  });

  it("decodifica entidades y respeta el cierre automático", () => {
    expect(sanitizeHTML("&lt;p&gt;Hola &amp; adiós&lt;/p&gt;")).toBe("<p>Hola & adiós</p>");
    expect(sanitizeHTML("<br/>")).toBe("<br />");
    expect(sanitizeHTML("<!-- comentario --><p>x</p>")).toBe("<p>x</p>");
  });

  it("devuelve cadena vacía con entradas no textuales", () => {
    expect(sanitizeHTML("")).toBe("");
    expect(sanitizeHTML(null as unknown as string)).toBe("");
  });
});

describe("sanitizeRichText (fallback sin DOM)", () => {
  it("elimina etiquetas peligrosas y atributos", () => {
    const result = sanitizeRichText('<p>Hola <span onmouseover="x">mundo</span></p>');
    expect(result).not.toContain("<span onmouseover");
  });

  it("puede desactivar listas y bloques", () => {
    const result = sanitizeRichText("<p>a</p><ul><li>b</li></ul>", false);
    expect(result).not.toMatch(/<\/?(?:ul|ol|li|p|div|blockquote)\b/i);
  });
});

describe("sanitizeText y utilidades", () => {
  it("escapa los caracteres HTML", () => {
    expect(sanitizeText('<a href="x">Tom & Jerry\'s</a>')).toBe(
      "&lt;a href=&quot;x&quot;&gt;Tom &amp; Jerry&#39;s&lt;/a&gt;",
    );
    expect(sanitizeText("")).toBe("");
  });

  it("limpia nombres de plugin y valida emails", () => {
    expect(sanitizePluginName('  <Mi> "plugin";  ')).toBe("Mi plugin");
    expect(sanitizePluginName("x".repeat(200))).toHaveLength(100);
    expect(sanitizeEmail("user@example.com")).toBe(true);
    expect(sanitizeEmail("no-es-email")).toBe(false);
  });
});

describe("atributos personalizados", () => {
  it("normaliza y valida solo data-*/aria-*", () => {
    expect(CUSTOM_ATTRIBUTE_NAME_RE.test("data-test")).toBe(true);
    expect(normalizeCustomAttributeName("  Data-Test ")).toBe("data-test");
    expect(isValidCustomAttributeName("data-test")).toBe(true);
    expect(isValidCustomAttributeName("aria-label")).toBe(true);
    expect(isValidCustomAttributeName("onclick")).toBe(false);
    expect(isValidCustomAttributeName("data-")).toBe(false);
  });

  it("descarta nombres reservados y convierte a props", () => {
    expect(isReservedCustomAttribute("data-el-id")).toBe(true);
    expect(isReservedCustomAttribute("data-vb-x")).toBe(true);
    expect(isReservedCustomAttribute("data-qa")).toBe(false);

    expect(
      customAttributesToProps([
        { id: "1", name: "data-qa", value: "uno" },
        { id: "2", name: "aria-label", value: "dos" },
        { id: "3", name: "onclick", value: "alert(1)" },
        { id: "4", name: "data-el-id", value: "x" },
      ]),
    ).toEqual({ "data-qa": "uno", "aria-label": "dos" });
  });

  it("sanea CSS de página y limita su longitud", () => {
    expect(sanitizePageCss("<style>.a{color:red}</style>")).not.toMatch(/<\/?style/i);
    expect(sanitizePageCss("<style>.a{color:red}</style>")).toContain(".a{color:red}");
    expect(sanitizePageCss("<script>x</script>.b{}")).not.toMatch(/<\/?script/i);
    expect(sanitizePageCss("<script>x</script>.b{}")).toContain(".b{}");
    expect(sanitizePageCss("x".repeat(60000))).toHaveLength(50000);
    expect(sanitizePageCss("")).toBe("");
  });
});
