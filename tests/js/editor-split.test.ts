import { describe, expect, it } from "vitest";
import { ElementType, type PageElement } from "../../src/types";
import {
  findElementById,
  findElementLocation,
  findParentId,
  insertElementAt,
  moveElementTo,
  moveElementWithinList,
} from "../../src/components/editor/elementTreeOps";
import {
  buildNewElement,
  prepareImportedElements,
} from "../../src/components/editor/elementDefaults";
import { summaryToPage } from "../../src/components/editor/pageSummary";

function el(id: string, children: PageElement[] = []): PageElement {
  return {
    id,
    type: ElementType.SECTION,
    content: {},
    style: {},
    children,
  } as unknown as PageElement;
}

const tree = (): PageElement[] => [el("a", [el("a-1"), el("a-2")]), el("b")];

describe("elementTreeOps", () => {
  it("busca elementos, padres y ubicaciones en profundidad", () => {
    const list = tree();
    expect(findElementById(list, "a-2")?.id).toBe("a-2");
    expect(findElementById(list, "nope")).toBeUndefined();
    expect(findParentId(list, "a-2")).toBe("a");
    expect(findParentId(list, "b")).toBeUndefined();
    expect(findElementLocation(list, "a-2")).toEqual({ parentId: "a", index: 1 });
    expect(findElementLocation(list, "b")).toEqual({ parentId: null, index: 1 });
    expect(findElementLocation(list, "nope")).toBeNull();
  });

  it("inserta en la raíz y dentro de un contenedor con índice acotado", () => {
    const list = tree();
    const rootInsert = insertElementAt(list, el("c"), { index: 1 });
    expect(rootInsert.map((item) => item.id)).toEqual(["a", "c", "b"]);
    expect(list.map((item) => item.id)).toEqual(["a", "b"]);

    const nested = insertElementAt(list, el("a-3"), { parentId: "a", index: 99 });
    expect(nested[0].children?.map((item) => item.id)).toEqual(["a-1", "a-2", "a-3"]);
  });

  it("mueve hermanos arriba y abajo sin tocar el resto del árbol", () => {
    const up = moveElementWithinList(tree(), "a-2", "up");
    expect(up[0].children?.map((item) => item.id)).toEqual(["a-2", "a-1"]);

    const down = moveElementWithinList(tree(), "a-1", "down");
    expect(down[0].children?.map((item) => item.id)).toEqual(["a-2", "a-1"]);

    // En el límite no hay cambio de orden.
    const noop = moveElementWithinList(tree(), "a-1", "up");
    expect(noop[0].children?.map((item) => item.id)).toEqual(["a-1", "a-2"]);
  });

  it("mueve entre contenedores y corrige el índice al reordenar en el mismo padre", () => {
    const list = [el("a", [el("a-1"), el("a-2"), el("a-3")]), el("b")];

    // a-1 se suelta tras a-3: el índice calculado antes de extraer se ajusta.
    const reorder = moveElementTo(list, "a-1", "a", 3);
    expect(reorder.moved).toBe(true);
    expect(reorder.elements[0].children?.map((item) => item.id)).toEqual(["a-2", "a-3", "a-1"]);

    // a-2 sale a la raíz.
    const toRoot = moveElementTo(list, "a-2", undefined, 2);
    expect(toRoot.moved).toBe(true);
    expect(toRoot.elements.map((item) => item.id)).toEqual(["a", "b", "a-2"]);
  });

  it("rechaza mover un elemento dentro de sí mismo o de un descendiente", () => {
    const list = [el("a", [el("a-1")]), el("b")];
    expect(moveElementTo(list, "a", "a", 0)).toMatchObject({ moved: false, elements: list });
    expect(moveElementTo(list, "a", "a-1", 0)).toMatchObject({ moved: false, elements: list });
    expect(moveElementTo(list, "nope", undefined, 0)).toMatchObject({
      moved: false,
      elements: list,
    });
  });
});

describe("elementDefaults", () => {
  it("crea elementos con id nuevo y contenido por defecto", () => {
    const heading = buildNewElement(ElementType.HEADING);
    expect(heading.id.startsWith("el-")).toBe(true);
    expect(heading.type).toBe(ElementType.HEADING);
    expect(heading.content.text).toBe("Nuevo Encabezado");

    const button = buildNewElement(ElementType.BUTTON);
    expect(button.content.label).toBe("Saber Mas");
    expect(button.content.linkUrl).toBe("#");
  });

  it("ajusta la sección anidada y trae los campos del formulario", () => {
    const nestedSection = buildNewElement(ElementType.SECTION, { nested: true });
    expect(nestedSection.style.maxWidth).toBe("100%");
    expect(buildNewElement(ElementType.SECTION).style.maxWidth).not.toBe("100%");

    const form = buildNewElement(ElementType.FORM);
    expect(form.content.formFields?.length).toBe(5);
    expect(form.content.formConfirmation?.enabled).toBe(false);
    expect(form.content.formSubmitLabel).toBe("Enviar formulario");
  });

  it("el carrusel y el loop grid crean hijos con ids propios", () => {
    const carousel = buildNewElement(ElementType.CAROUSEL);
    expect(carousel.children?.length).toBe(1);
    expect(carousel.children?.[0].id).not.toBe(carousel.id);

    const loop = buildNewElement(ElementType.LOOP_GRID);
    expect(loop.children?.[0].children?.length).toBe(4);
  });

  it("normaliza árboles importados con estilo, tipo e id por defecto", () => {
    const imported = prepareImportedElements([
      { style: { textColor: "#111111" }, children: [{ text: "hijo" }] },
    ]);
    expect(imported[0].id.startsWith("el-")).toBe(true);
    expect(imported[0].type).toBe(ElementType.SECTION);
    expect(imported[0].style.textColor).toBe("#111111");
    expect(imported[0].children?.[0].id.startsWith("el-")).toBe(true);
  });
});

describe("summaryToPage", () => {
  it("rellena los valores por defecto de un summary sin detalle", () => {
    const page = summaryToPage({ id: 12, title: "Inicio" });
    expect(page).toMatchObject({
      id: "12",
      title: "Inicio",
      slug: "",
      status: "publish",
      type: "page",
      elements: [],
      permalink: "",
      loaded: false,
    });
    expect(page.modified).toBeUndefined();
    expect(page.elementCount).toBeUndefined();
  });

  it("respeta los campos presentes y descarta tipos inesperados", () => {
    const page = summaryToPage({
      id: "7",
      title: "Entrada",
      slug: "entrada",
      status: "draft",
      type: "post",
      permalink: "https://example.test/entrada",
      modified: "2026-01-01",
      elementCount: 3,
      template_type: "header",
      popup_enabled: true,
    });
    expect(page.status).toBe("draft");
    expect(page.type).toBe("post");
    expect(page.modified).toBe("2026-01-01");
    expect(page.elementCount).toBe(3);
    expect(page.template_type).toBe("header");
    expect(page.popup_enabled).toBe(true);

    const odd = summaryToPage({ id: "8", modified: 5, elementCount: "3" });
    expect(odd.modified).toBeUndefined();
    expect(odd.elementCount).toBeUndefined();
  });
});
