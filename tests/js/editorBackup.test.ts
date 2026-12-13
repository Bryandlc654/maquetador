import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PageElement } from "../../src/types";
import {
  BACKUP_KEY_PREFIX,
  BACKUP_DEBOUNCE_MS,
  MAX_BACKUP_BYTES,
  clearEditorBackup,
  editorBackupKey,
  flushEditorBackup,
  readEditorBackup,
  saveEditorBackup,
} from "../../src/utils/editorBackup";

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

interface FakeWindow {
  localStorage: MemoryStorage;
  location: { origin: string };
  velocita_wp_config?: { site_url?: string; user_id?: number | string };
}

let storage: MemoryStorage;
let fakeWindow: FakeWindow;

function installWindow(): void {
  storage = new MemoryStorage();
  fakeWindow = {
    localStorage: storage,
    location: { origin: "https://demo.example" },
    velocita_wp_config: { site_url: "https://demo.example", user_id: 7 },
  };
  (globalThis as { window?: unknown }).window = fakeWindow;
}

function removeWindow(): void {
  delete (globalThis as { window?: unknown }).window;
}

function element(id: string): PageElement {
  return { id, type: "section", content: {}, style: {} } as unknown as PageElement;
}

describe("editorBackupKey", () => {
  beforeEach(installWindow);
  afterEach(removeWindow);

  it("separa sitio, usuario y página", () => {
    const base = editorBackupKey("page-1");
    expect(base.startsWith(`${BACKUP_KEY_PREFIX}:`)).toBe(true);
    expect(base.endsWith(":7:page-1")).toBe(true);

    fakeWindow.velocita_wp_config = { site_url: "https://otro.example", user_id: 7 };
    expect(editorBackupKey("page-1")).not.toBe(base);

    fakeWindow.velocita_wp_config = { site_url: "https://demo.example", user_id: 9 };
    expect(editorBackupKey("page-1")).not.toBe(base);

    fakeWindow.velocita_wp_config = { site_url: "https://demo.example", user_id: 7 };
    expect(editorBackupKey("page-2")).not.toBe(base);
  });

  it("usa 0 sin usuario y location.origin sin site_url", () => {
    delete fakeWindow.velocita_wp_config;
    const key = editorBackupKey("page-1");
    expect(key.endsWith(":0:page-1")).toBe(true);
    expect(key).toBe(editorBackupKey("page-1"));
  });

  it("normaliza barras finales del sitio", () => {
    fakeWindow.velocita_wp_config = { site_url: "https://demo.example/", user_id: 7 };
    const withSlash = editorBackupKey("page-1");
    fakeWindow.velocita_wp_config = { site_url: "https://demo.example", user_id: 7 };
    expect(editorBackupKey("page-1")).toBe(withSlash);
  });
});

describe("saveEditorBackup", () => {
  beforeEach(() => {
    installWindow();
    vi.useFakeTimers();
  });

  afterEach(() => {
    flushEditorBackup();
    vi.useRealTimers();
    removeWindow();
  });

  it("aplica debounce de 750 ms", () => {
    saveEditorBackup([element("el-1")], "page-1");
    const key = editorBackupKey("page-1");
    expect(storage.getItem(key)).toBeNull();

    vi.advanceTimersByTime(BACKUP_DEBOUNCE_MS - 1);
    expect(storage.getItem(key)).toBeNull();

    vi.advanceTimersByTime(1);
    expect(JSON.parse(storage.getItem(key) as string)).toHaveLength(1);
  });

  it("flushEditorBackup guarda lo pendiente", () => {
    saveEditorBackup([element("el-1")], "page-1");
    flushEditorBackup();
    expect(readEditorBackup("page-1")).toHaveLength(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("no mezcla páginas distintas", () => {
    saveEditorBackup([element("a")], "page-1", { immediate: true });
    saveEditorBackup([element("b")], "page-2", { immediate: true });
    expect(readEditorBackup("page-1")?.[0].id).toBe("a");
    expect(readEditorBackup("page-2")?.[0].id).toBe("b");
  });

  it("descarta copias mayores de 4 MB sin lanzar", () => {
    const huge = {
      ...element("huge"),
      content: { text: "x".repeat(MAX_BACKUP_BYTES) },
    } as PageElement;
    expect(() => saveEditorBackup([huge], "page-1")).not.toThrow();
    vi.advanceTimersByTime(BACKUP_DEBOUNCE_MS);
    expect(storage.getItem(editorBackupKey("page-1"))).toBeNull();
  });

  it("no lanza si localStorage falla", () => {
    storage.setItem = () => {
      throw new Error("QuotaExceededError");
    };
    expect(() => saveEditorBackup([element("el-1")], "page-1", { immediate: true })).not.toThrow();
  });
});

describe("readEditorBackup y clearEditorBackup", () => {
  beforeEach(installWindow);
  afterEach(() => {
    flushEditorBackup();
    removeWindow();
  });

  it("lee y limpia solo la página indicada", () => {
    saveEditorBackup([element("a")], "page-1", { immediate: true });
    saveEditorBackup([element("b")], "page-2", { immediate: true });

    clearEditorBackup("page-1");
    expect(readEditorBackup("page-1")).toBeNull();
    expect(readEditorBackup("page-2")?.[0].id).toBe("b");
  });

  it("devuelve null con JSON inválido o estructura incorrecta", () => {
    const key = editorBackupKey("page-1");
    storage.setItem(key, "{{");
    expect(readEditorBackup("page-1")).toBeNull();

    storage.setItem(key, JSON.stringify({ nope: true }));
    expect(readEditorBackup("page-1")).toBeNull();

    storage.setItem(key, JSON.stringify([]));
    expect(readEditorBackup("page-1")).toEqual([]);
  });

  it("devuelve null sin almacenamiento", () => {
    removeWindow();
    expect(readEditorBackup("page-1")).toBeNull();
    expect(() => clearEditorBackup("page-1")).not.toThrow();
  });
});
