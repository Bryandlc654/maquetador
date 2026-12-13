import { describe, expect, it } from "vitest";
import { CURRENT_SCHEMA_VERSION, ElementType, type PageElement } from "../../src/types";
import {
  appendChildrenRecursive,
  cloneWithNewIds,
  collectAllIds,
  collectTopLevelSelected,
  deleteElementsRecursive,
  duplicateElementsRecursive,
  isNestableElement,
  moveElementsRecursive,
  normalizeImportedElements,
} from "../../src/utils/elementTree";
import { migrateElements } from "../../src/utils/migrations";

function el(
  id: string,
  children: PageElement[] = [],
  type: ElementType = ElementType.SECTION,
): PageElement {
  return { id, type, content: {}, style: {}, children } as unknown as PageElement;
}

describe("migrateElements", () => {
  it("devuelve la misma referencia si ya está en la versión actual", () => {
    const elements = [el("a")];
    (elements[0] as PageElement).schemaVersion = CURRENT_SCHEMA_VERSION;
    expect(migrateElements(elements)).toBe(elements);
  });

  it("migra de v0 a v1 de forma recursiva", () => {
    const elements = [el("a", [el("a-1", [el("a-1-1")])])];
    const migrated = migrateElements(elements);

    expect(migrated[0].schemaVersion).toBe(1);
    expect(migrated[0].children?.[0].schemaVersion).toBe(1);
    expect(migrated[0].children?.[0].children?.[0].schemaVersion).toBe(1);
    expect(migrated[0].id).toBe("a");
    expect(migrated[0].children?.[0].children?.[0].id).toBe("a-1-1");
  });

  it("no toca arrays vacíos ni entradas inválidas", () => {
    const empty: PageElement[] = [];
    expect(migrateElements(empty)).toBe(empty);
    expect(migrateElements(undefined as unknown as PageElement[])).toBeUndefined();
    expect(migrateElements(null as unknown as PageElement[])).toBeNull();
  });
});

describe("normalizeImportedElements", () => {
  it("devuelve [] si la entrada no es un array", () => {
    expect(normalizeImportedElements(null)).toEqual([]);
    expect(normalizeImportedElements({})).toEqual([]);
  });

  it("rellena id, tipo, contenido, estilo y descendientes", () => {
    const result = normalizeImportedElements([
      {
        type: "heading",
        style: { textColor: "#111111" },
        children: [{ id: "child", type: "paragraph", content: { text: "Hola" } }],
      },
    ]);

    expect(result).toHaveLength(1);
    expect(result[0].id).toMatch(/^el-/);
    expect(result[0].type).toBe("heading");
    expect(result[0].content).toEqual({});
    expect(result[0].style.textColor).toBe("#111111");
    expect(result[0].children).toHaveLength(1);
    expect(result[0].children?.[0].id).toBe("child");
    expect(result[0].children?.[0].type).toBe("paragraph");
  });

  it("aplica el tipo por defecto a elementos incompletos", () => {
    const [item] = normalizeImportedElements([{}]);
    expect(item.type).toBe("section");
    expect(item.content).toEqual({});
    expect(item.children).toBeUndefined();
  });
});

describe("operaciones de árbol", () => {
  const tree = () => [
    el("section", [el("child-1"), el("child-2")]),
    el("heading", [], ElementType.HEADING),
  ];

  it("clona con ids nuevos, incluidos los descendientes", () => {
    const original = el("parent", [el("child")]);
    const clone = cloneWithNewIds(original);

    expect(clone.id).not.toBe("parent");
    expect(clone.children?.[0].id).not.toBe("child");
    expect(clone.children?.[0].id).toMatch(/^el-/);
    expect(original.children?.[0].id).toBe("child");
  });

  it("identifica solo contenedores anidables", () => {
    expect(isNestableElement(el("s"))).toBe(true);
    expect(isNestableElement(el("c", [], ElementType.CONTAINER))).toBe(true);
    expect(isNestableElement(el("h", [], ElementType.HEADING))).toBe(false);
  });

  it("elimina en profundidad sin mutar el original", () => {
    const input = tree();
    const result = deleteElementsRecursive(input, new Set(["child-1"]));
    expect(result[0].children?.map((item) => item.id)).toEqual(["child-2"]);
    expect(input[0].children).toHaveLength(2);
  });

  it("duplica en profundidad y registra los clones", () => {
    const clones: PageElement[] = [];
    const result = duplicateElementsRecursive(tree(), new Set(["child-2"]), clones);
    expect(result).toHaveLength(2);
    expect(result[0].children).toHaveLength(3);
    expect(clones).toHaveLength(1);
    expect(clones[0].id).not.toBe("child-2");
  });

  it("mueve elementos arriba y abajo dentro de su nivel", () => {
    const up = moveElementsRecursive(tree(), new Set(["heading"]), "up");
    expect(up.map((item) => item.id)).toEqual(["heading", "section"]);

    const down = moveElementsRecursive(tree(), new Set(["section"]), "down");
    expect(down.map((item) => item.id)).toEqual(["heading", "section"]);
  });

  it("añade hijos al contenedor indicado", () => {
    const result = appendChildrenRecursive(tree(), "section", [el("nuevo")]);
    expect(result[0].children?.map((item) => item.id)).toEqual(["child-1", "child-2", "nuevo"]);
  });

  it("colecciona ids y selecciones de nivel superior", () => {
    expect(collectAllIds(tree())).toEqual(["section", "child-1", "child-2", "heading"]);
    const top = collectTopLevelSelected(tree(), new Set(["section", "child-1"]));
    expect(top.map((item) => item.id)).toEqual(["section"]);
  });
});
