import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Page } from "../../src/state/pages";
import type { PageElement } from "../../src/types";
import {
  ELEMENTS_KEY_PREFIX,
  PAGES_STATE_KEY,
  PUBLISHED_PAGES_KEY,
  createPageSnapshot,
  isLocalPageId,
  isNonPersistablePageId,
  readPublishedPages,
  readStoredElements,
  readStoredPagesState,
  registerPublishedPage,
  restoreStoredLocalPages,
  stableStringify,
  writeStoredElements,
  writePagesState,
} from "../../src/utils/autosave";

class MemoryStorage {
  private data = new Map<string, string>();

  get length(): number {
    return this.data.size;
  }

  clear(): void {
    this.data.clear();
  }

  getItem(key: string): string | null {
    return this.data.get(key) ?? null;
  }

  key(index: number): string | null {
    return Array.from(this.data.keys())[index] ?? null;
  }

  removeItem(key: string): void {
    this.data.delete(key);
  }

  setItem(key: string, value: string): void {
    this.data.set(key, String(value));
  }
}

function installWindow(storage: MemoryStorage) {
  (globalThis as { window?: unknown }).window = { localStorage: storage };
}

function removeWindow() {
  delete (globalThis as { window?: unknown }).window;
}

function element(id: string): PageElement {
  return { id, type: "section", content: {}, style: {} } as unknown as PageElement;
}

function page(id: string, overrides: Partial<Page> = {}): Page {
  return {
    id,
    title: "Page",
    slug: id,
    status: "draft",
    type: "page",
    elements: [element("el-1")],
    ...overrides,
  } as Page;
}

describe("stableStringify", () => {
  it("ignora el orden de las claves", () => {
    expect(stableStringify({ b: 1, a: 2 })).toBe('{"a":2,"b":1}');
    expect(stableStringify({ a: 2, b: 1 })).toBe('{"a":2,"b":1}');
  });

  it("serializa anidados, arrays y primitivos", () => {
    expect(stableStringify({ z: [{ b: true, a: null }], a: "x" })).toBe(
      '{"a":"x","z":[{"a":null,"b":true}]}',
    );
    expect(stableStringify(undefined)).toBe("undefined");
    expect(stableStringify(null)).toBe("null");
    expect(stableStringify(10)).toBe("10");
    expect(stableStringify("hola")).toBe('"hola"');
  });
});

describe("identificadores de página", () => {
  it("detecta páginas locales", () => {
    expect(isLocalPageId("page-abc")).toBe(true);
    expect(isLocalPageId("default-home")).toBe(true);
    expect(isLocalPageId("123")).toBe(false);
    expect(isLocalPageId("component-x")).toBe(false);
  });

  it("detecta páginas temporales no persistibles", () => {
    expect(isNonPersistablePageId("component-x")).toBe(true);
    expect(isNonPersistablePageId("template-home")).toBe(true);
    expect(isNonPersistablePageId("page-1")).toBe(false);
    expect(isNonPersistablePageId("default-home")).toBe(false);
  });
});

describe("createPageSnapshot", () => {
  it("solo usa elementos para páginas de WordPress", () => {
    const a = page("42", { title: "A" });
    const b = page("42", { title: "B" });
    expect(createPageSnapshot(a)).toBe(createPageSnapshot(b));
  });

  it("incluye metadatos editables en páginas locales", () => {
    const a = page("page-1", { title: "A" });
    const b = page("page-1", { title: "B" });
    expect(createPageSnapshot(a)).not.toBe(createPageSnapshot(b));
  });

  it("es estable ante el orden de claves", () => {
    const a = page("page-1", {
      elements: [{ ...element("x"), content: { a: 1, b: 2 } } as PageElement],
    });
    const b = page("page-1", {
      elements: [{ ...element("x"), content: { b: 2, a: 1 } } as PageElement],
    });
    expect(createPageSnapshot(a)).toBe(createPageSnapshot(b));
  });
});

describe("persistencia local", () => {
  let storage: MemoryStorage;

  beforeEach(() => {
    storage = new MemoryStorage();
    installWindow(storage);
  });

  afterEach(() => {
    removeWindow();
  });

  it("lee y escribe el estado de páginas", () => {
    const state = { pages: [page("page-1")], activePageId: "page-1" };
    expect(writePagesState(state)).toBe(true);
    expect(readStoredPagesState()).toEqual(state);
  });

  it("ignora JSON inválido o estructuralmente incorrecto", () => {
    storage.setItem(PAGES_STATE_KEY, "no-json");
    expect(readStoredPagesState()).toBeNull();
    storage.setItem(PAGES_STATE_KEY, JSON.stringify({ pages: [] }));
    expect(readStoredPagesState()).toBeNull();
    storage.setItem(PUBLISHED_PAGES_KEY, JSON.stringify(["array"]));
    expect(readPublishedPages()).toEqual({});
  });

  it("registra páginas publicadas y normaliza ids", () => {
    registerPublishedPage("page-1", 99);
    registerPublishedPage("page-1", "99");
    expect(readPublishedPages()).toEqual({ "page-1": "99" });
    registerPublishedPage("99", "99");
    expect(readPublishedPages()).toEqual({ "page-1": "99" });
  });

  it("lee y escribe elementos y asume el fallback ante datos corruptos", () => {
    writeStoredElements("page-1", [element("el-1")]);
    expect(readStoredElements("page-1")).toHaveLength(1);
    storage.setItem(`${ELEMENTS_KEY_PREFIX}page-2`, JSON.stringify({ nope: true }));
    expect(readStoredElements("page-2")).toBeNull();
    storage.setItem(`${ELEMENTS_KEY_PREFIX}page-3`, "{{");
    expect(readStoredElements("page-3")).toBeNull();
  });

  it("restaura páginas locales no publicadas sin duplicar slugs", () => {
    writePagesState({
      pages: [
        page("page-1", { slug: "nueva", title: "Local" }),
        page("page-2", { slug: "ya-existe" }),
        page("component-x", { slug: "temporal" }),
      ],
      activePageId: "page-1",
    });
    registerPublishedPage("page-2", "77");

    writeStoredElements("page-1", [element("restored")]);
    const base = [page("default-home", { slug: "" }), page("9", { slug: "ya-existe" })];
    const result = restoreStoredLocalPages(base);

    expect(result.map((item) => item.id)).toEqual(["default-home", "9", "page-1"]);
    expect(result[2].title).toBe("Local");
    expect(result[2].elements[0].id).toBe("restored");
  });

  it("sin almacenamiento devuelve valores neutros", () => {
    removeWindow();
    expect(readStoredPagesState()).toBeNull();
    expect(readPublishedPages()).toEqual({});
    expect(readStoredElements("page-1")).toBeNull();
    expect(writePagesState({ pages: [], activePageId: "" })).toBe(false);
  });
});
