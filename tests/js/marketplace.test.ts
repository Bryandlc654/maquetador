import { describe, expect, it } from "vitest";
import type { PageElement } from "../../src/types";
import {
  MARKETPLACE_CATEGORIES,
  MARKETPLACE_TEMPLATES,
  getMarketplaceTemplate,
  marketplaceNodeCount,
} from "../../src/templates/marketplace";

function collectIds(elements: PageElement[], ids: string[] = []): string[] {
  for (const element of elements) {
    ids.push(element.id);
    if (element.children?.length) collectIds(element.children, ids);
  }
  return ids;
}

function collectElements(elements: PageElement[], all: PageElement[] = []): PageElement[] {
  for (const element of elements) {
    all.push(element);
    if (element.children?.length) collectElements(element.children, all);
  }
  return all;
}

describe("biblioteca de secciones", () => {
  it("publica al menos 12 plantillas con IDs unicos", () => {
    expect(MARKETPLACE_TEMPLATES.length).toBeGreaterThanOrEqual(12);

    const ids = MARKETPLACE_TEMPLATES.map((template) => template.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("cubre todas las categorias declaradas", () => {
    const declared = new Set(MARKETPLACE_CATEGORIES.map((category) => category.id));
    const used = new Set(MARKETPLACE_TEMPLATES.map((template) => template.category));

    expect(declared.size).toBeGreaterThanOrEqual(8);
    for (const category of used) expect(declared.has(category)).toBe(true);
    for (const category of declared) expect(used.has(category)).toBe(true);
  });

  it("cada plantilla tiene metadatos completos y al menos 2 nodos", () => {
    let total = 0;
    for (const template of MARKETPLACE_TEMPLATES) {
      expect(template.name.length).toBeGreaterThan(2);
      expect(template.description.length).toBeGreaterThan(10);
      expect(template.tags.length).toBeGreaterThan(0);
      expect(template.elements.length).toBeGreaterThan(0);
      const nodes = marketplaceNodeCount(template.elements);
      expect(nodes).toBeGreaterThanOrEqual(2);
      total += nodes;
    }
    expect(total).toBeGreaterThanOrEqual(80);
  });

  it("no repite IDs dentro de una plantilla ni entre plantillas", () => {
    const global = new Set<string>();
    for (const template of MARKETPLACE_TEMPLATES) {
      const ids = collectIds(template.elements);
      expect(new Set(ids).size, `IDs repetidos en ${template.id}`).toBe(ids.length);
      for (const id of ids) {
        expect(id.startsWith("mkt-"), `${id} no usa el prefijo mkt-`).toBe(true);
        expect(global.has(id), `ID duplicado entre plantillas: ${id}`).toBe(false);
        global.add(id);
      }
    }
  });

  it("cuenta los nodos igual que el arbol", () => {
    for (const template of MARKETPLACE_TEMPLATES) {
      expect(marketplaceNodeCount(template.elements)).toBe(
        collectElements(template.elements).length,
      );
    }
  });

  it("usa tokens del tema y no recursos externos", () => {
    for (const template of MARKETPLACE_TEMPLATES) {
      for (const element of collectElements(template.elements)) {
        for (const value of Object.values(element.style || {})) {
          if (typeof value !== "string") continue;
          if (/^https?:\/\//i.test(value)) {
            throw new Error(
              `${template.id}/${element.id} usa una URL externa en estilos: ${value}`,
            );
          }
        }
        const content = element.content || {};
        const url = content.url || content.linkUrl || "";
        if (url && url !== "#" && !url.startsWith("/") && !/^mailto:|^tel:/i.test(url)) {
          throw new Error(`${template.id}/${element.id} usa una URL externa: ${url}`);
        }
      }

      const colors = collectElements(template.elements)
        .flatMap((element) => [
          element.style?.backgroundColor,
          element.style?.textColor,
          element.style?.borderColor,
        ])
        .filter((value): value is string => typeof value === "string" && value !== "transparent");
      expect(colors.some((value) => value.includes("var(--velocita-"))).toBe(true);
    }
  });

  it("getMarketplaceTemplate devuelve la plantilla o undefined", () => {
    const first = MARKETPLACE_TEMPLATES[0];
    expect(getMarketplaceTemplate(first.id)).toBe(first);
    expect(getMarketplaceTemplate("no-existe")).toBeUndefined();
  });
});
