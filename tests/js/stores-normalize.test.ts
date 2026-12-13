import { describe, expect, it } from "vitest";
import { normalizeComponents } from "../../src/store/componentsStore";
import { normalizeGlobals } from "../../src/store/globalsStore";
import { normalizeLoopItems } from "../../src/store/loopItemsStore";
import { normalizeTemplates } from "../../src/store/templatesStore";
import {
  normalizeVariables,
  sanitizeVariableId,
  sanitizeVariableValue,
  variableCssName,
  variableReference,
  variablesCSS,
} from "../../src/store/variablesStore";
import type { PageElement } from "../../src/types";

function el(id: string): PageElement {
  return { id, type: "section", content: {}, style: {} } as unknown as PageElement;
}

describe("normalizeTemplates", () => {
  it("descarta entradas inválidas y duplicadas", () => {
    const result = normalizeTemplates([
      null,
      "texto",
      { id: "", elements: [el("a")] },
      { id: "uno", elements: [el("a")], name: "Primera" },
      { id: "uno", elements: [el("b")], name: "Duplicada" },
      { id: "resumen", elements: [], elementsLoaded: false, elementCount: 4 },
    ]);

    expect(result).toHaveLength(2);
    const first = result.find((template) => template.id === "uno");
    expect(first?.name).toBe("Primera");
    expect(first?.elements[0].id).toBe("a");
    const summary = result.find((template) => template.id === "resumen");
    expect(summary?.elementsLoaded).toBe(false);
    expect(summary?.elementCount).toBe(4);
  });

  it("normaliza tipo, etiquetas y longitudes", () => {
    const [template] = normalizeTemplates([
      {
        id: "t1",
        name: "N".repeat(200),
        elements: [el("a")],
        kind: "inventado",
        tags: "uno, dos, ,tres",
        category: "C".repeat(100),
        description: "D".repeat(300),
      },
    ]);

    expect(template.kind).toBe("section");
    expect(template.tags).toEqual(["uno", "dos", "tres"]);
    expect(template.name).toHaveLength(120);
    expect(template.category).toHaveLength(80);
    expect(template.description).toHaveLength(240);
    expect(template.createdAt).toBeTruthy();
  });

  it("clona los elementos en lugar de compartir la referencia", () => {
    const source = [el("a")];
    const [template] = normalizeTemplates([{ id: "t", elements: source }]);
    expect(template.elements).not.toBe(source);
    expect(template.elements[0]).toEqual(source[0]);
  });

  it("devuelve [] para entradas que no son array", () => {
    expect(normalizeTemplates(undefined)).toEqual([]);
    expect(normalizeTemplates({})).toEqual([]);
  });
});

describe("normalizeLoopItems", () => {
  it("filtra sin id y completa nombres", () => {
    const result = normalizeLoopItems([
      null,
      { id: "  " },
      { id: "a", name: "  " },
      { id: "b", name: "Items", elements: [el("x")], createdAt: 123 },
    ]);

    expect(result).toHaveLength(2);
    expect(result[0]).toEqual({ id: "a", name: "Loop Item a", elements: [], createdAt: undefined });
    expect(result[1]).toEqual({ id: "b", name: "Items", elements: [el("x")], createdAt: "123" });
  });

  it("devuelve [] para entradas que no son array", () => {
    expect(normalizeLoopItems(null)).toEqual([]);
  });
});

describe("normalizeComponents y normalizeGlobals", () => {
  it("normaliza componentes sin elementos repetidos", () => {
    const result = normalizeComponents([
      { id: "c1", title: "Uno", elements: [el("a")] },
      { id: "c1", title: "Dup", elements: [el("b")] },
      { id: "c2", elements: [] },
      { elements: [el("c")] },
    ]);
    expect(result).toHaveLength(1);
    expect(result[0].title).toBe("Uno");
  });

  it("normaliza widgets globales exigiéndoles elemento y globalId", () => {
    const result = normalizeGlobals([
      { globalId: "g0", element: { id: "x", type: "section", globalId: "g0" } },
      { id: "g1", element: { id: "y", type: "heading", globalId: "g1" } },
      { id: "g2", element: { id: "z", type: "section", globalId: "g2" } },
      { id: "g3", element: { id: "w", type: "section", globalId: "g2" } },
      { id: "g4", element: null },
    ]);

    expect(result.map((item) => item.globalId)).toEqual(["g0", "g1", "g2"]);
    expect(result[0].title).toBe("section");
    expect(result[1].id).toBe("g1");
    expect(result[1].title).toBe("heading");
  });
});

describe("normalizeVariables", () => {
  it("valida tipos y valores y resuelve ids duplicados", () => {
    const result = normalizeVariables([
      { id: "Color Principal", name: "Color Principal", type: "color", value: "#FF0000" },
      { id: "color-principal", type: "color", value: "rgb(0, 0, 0)" },
      { type: "color", value: "javascript:alert(1)" },
      { type: "desconocido", value: "x" },
      { type: "spacing", value: "16px" },
      { type: "radius", value: "mucho" },
      { type: "shadow", value: "0 1px 2px rgba(0,0,0,.2)" },
    ]);

    expect(result.map((item) => item.id)).toEqual([
      "color-principal",
      "color-principal-2",
      "var-3",
      "var-4",
    ]);
    expect(result[0].value).toBe("#FF0000");
    expect(result[1].value).toBe("rgb(0, 0, 0)");
    expect(result[2].name).toBe("var-3");
    expect(result[2].value).toBe("16px");
    expect(result[3].value).toBe("0 1px 2px rgba(0,0,0,.2)");
  });

  it("genera ids y valores CSS seguros", () => {
    expect(sanitizeVariableId("Árbol  de Marca!")).toBe("arbol-de-marca");
    expect(sanitizeVariableId("---")).toBe("");
    expect(sanitizeVariableValue("spacing", "calc(100% - 2rem)")).toBe("calc(100% - 2rem)");
    expect(sanitizeVariableValue("color", "expression(x)")).toBe("");
    expect(variableCssName("Color Principal")).toBe("--vb-color-principal");
    expect(variableReference("Color Principal")).toBe("var(--vb-color-principal)");
    expect(variablesCSS([{ id: "a", name: "A", type: "color", value: "#fff" }])).toBe(
      ":root{--vb-a:#fff;}",
    );
    expect(variablesCSS([])).toBe("");
  });
});
