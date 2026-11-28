import { create } from "zustand";
import type { PageElement, SavedTemplate, TemplateKind } from "../types";

const STORAGE_KEY = "velocita-saved-templates";

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value));
}

function sanitizeKind(value: unknown): TemplateKind {
  return value === "page" || value === "section" || value === "element" ? value : "section";
}

function sanitizeTags(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim()).filter(Boolean).slice(0, 20);
  }
  if (typeof value === "string") {
    return value.split(",").map((item) => item.trim()).filter(Boolean).slice(0, 20);
  }
  return [];
}

export function normalizeTemplates(input: unknown): SavedTemplate[] {
  const incoming = Array.isArray(input) ? input : [];
  const result: SavedTemplate[] = [];
  const seen = new Set<string>();
  for (const item of incoming) {
    if (!item || typeof item !== "object") continue;
    const source = item as Record<string, unknown>;
    const id = String(source.id ?? "").trim();
    if (!id || seen.has(id)) continue;
    const elements = Array.isArray(source.elements) ? clone(source.elements as PageElement[]) : [];
    if (!elements.length) continue;
    seen.add(id);
    result.push({
      id,
      name: String(source.name ?? "Plantilla").slice(0, 120),
      elements,
      createdAt: String(source.createdAt ?? new Date().toISOString()),
      kind: sanitizeKind(source.kind),
      category: String(source.category ?? "").slice(0, 80),
      tags: sanitizeTags(source.tags),
      description: String(source.description ?? "").slice(0, 240),
    });
  }
  return result;
}

function persist(templates: SavedTemplate[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(templates));
  } catch {
    /* ignore */
  }
}

function readStored(): SavedTemplate[] {
  if (typeof window === "undefined") return [];
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored) return normalizeTemplates(JSON.parse(stored));
  } catch {
    /* ignore */
  }
  return [];
}

export function findTemplate(
  templates: SavedTemplate[],
  id: string | undefined,
): SavedTemplate | undefined {
  if (!id) return undefined;
  return templates.find((template) => template.id === id);
}

/** Copia nueva del arbol de la plantilla (con ids regenerados si se pide). */
export function resolveTemplateElements(
  template: SavedTemplate | undefined,
  regenerateIds = false,
): PageElement[] {
  if (!template) return [];
  const tree = clone(template.elements);
  if (!regenerateIds) return tree;
  let counter = 0;
  const rewrite = (elements: PageElement[]): PageElement[] =>
    elements.map((element) => {
      counter += 1;
      return {
        ...element,
        id: `${element.id}-copy-${counter}`,
        children: element.children ? rewrite(element.children) : undefined,
      };
    });
  return rewrite(tree);
}

function wpConfig(): any {
  return typeof window !== "undefined" ? (window as any).velocita_wp_config : undefined;
}

function buildFormData(action: string, payload: Record<string, unknown>): FormData {
  const config = wpConfig();
  const formData = new FormData();
  formData.append("action", action);
  formData.append("nonce", config?.nonce || "");
  for (const [key, value] of Object.entries(payload)) {
    if (value === undefined) continue;
    formData.append(key, typeof value === "string" ? value : JSON.stringify(value));
  }
  return formData;
}

interface TemplatesState {
  templates: SavedTemplate[];
  hydrated: boolean;
  loaded: boolean;
  replaceTemplates: (input: unknown) => void;
  loadTemplates: () => Promise<void>;
  saveTemplate: (data: {
    name: string;
    elements: PageElement[];
    kind?: TemplateKind;
    category?: string;
    tags?: string[] | string;
    description?: string;
  }) => Promise<SavedTemplate | null>;
  updateTemplate: (
    id: string,
    patch: Partial<Pick<SavedTemplate, "name" | "elements" | "kind" | "category" | "tags" | "description">>,
  ) => Promise<boolean>;
  deleteTemplate: (id: string) => Promise<boolean>;
}

export const useTemplatesStore = create<TemplatesState>((set) => ({
  templates: readStored(),
  hydrated: false,
  loaded: false,

  replaceTemplates: (input) => {
    const templates = normalizeTemplates(input);
    persist(templates);
    set({ templates, hydrated: true, loaded: true });
  },

  loadTemplates: async () => {
    const config = wpConfig();
    if (!config?.ajax_url || config?.templates_can_edit === false) {
      set({ loaded: true });
      return;
    }
    try {
      const response = await fetch(config.ajax_url, {
        method: "POST",
        body: buildFormData("velocita_list_templates", {}),
      });
      const data = await response.json();
      if (data?.success && Array.isArray(data.data?.templates)) {
        const templates = normalizeTemplates(data.data.templates);
        persist(templates);
        set({ templates, hydrated: true, loaded: true });
        return;
      }
    } catch {
      /* ignore */
    }
    set({ loaded: true });
  },

  saveTemplate: async (data) => {
    const cleanElements = clone(data.elements || []);
    if (!cleanElements.length) return null;
    const payload = {
      name: data.name.slice(0, 120) || "Plantilla sin nombre",
      elements: JSON.stringify(cleanElements),
      kind: data.kind || "section",
      category: data.category || "",
      tags: JSON.stringify(sanitizeTags(data.tags)),
      description: data.description || "",
    };
    const config = wpConfig();

    if (config?.ajax_url && config?.templates_can_edit !== false) {
      try {
        const response = await fetch(config.ajax_url, {
          method: "POST",
          body: buildFormData("velocita_save_template", payload),
        });
        const result = await response.json();
        if (result?.success && result.data?.id) {
          const template: SavedTemplate = {
            id: String(result.data.id),
            name: String(result.data.name || payload.name),
            elements: cleanElements,
            createdAt: String(result.data.createdAt || new Date().toISOString()),
            kind: sanitizeKind(result.data.kind ?? payload.kind),
            category: String(result.data.category ?? payload.category),
            tags: sanitizeTags(result.data.tags ?? payload.tags),
            description: String(result.data.description ?? payload.description),
          };
          set((state) => {
            const templates = [template, ...state.templates];
            persist(templates);
            return { templates };
          });
          return template;
        }
      } catch {
        /* fall through to local */
      }
    }

    const local: SavedTemplate = {
      id: `local-${Date.now().toString(36)}`,
      name: payload.name,
      elements: cleanElements,
      createdAt: new Date().toISOString(),
      kind: sanitizeKind(payload.kind),
      category: payload.category,
      tags: sanitizeTags(payload.tags),
      description: payload.description,
    };
    set((state) => {
      const templates = [local, ...state.templates];
      persist(templates);
      return { templates };
    });
    return local;
  },

  updateTemplate: async (id, patch) => {
    const cleanPatch: Partial<SavedTemplate> = { ...patch };
    if (patch.elements) cleanPatch.elements = clone(patch.elements);
    if (patch.kind) cleanPatch.kind = sanitizeKind(patch.kind);
    if (patch.tags) cleanPatch.tags = sanitizeTags(patch.tags);

    const config = wpConfig();
    if (config?.ajax_url && config?.templates_can_edit !== false && !id.startsWith("local-")) {
      try {
        const response = await fetch(config.ajax_url, {
          method: "POST",
          body: buildFormData("velocita_update_template", {
            id,
            name: patch.name,
            elements: patch.elements ? JSON.stringify(cleanPatch.elements) : undefined,
            kind: patch.kind,
            category: patch.category,
            tags: patch.tags ? JSON.stringify(cleanPatch.tags) : undefined,
            description: patch.description,
          }),
        });
        const data = await response.json();
        if (!data?.success) return false;
      } catch {
        return false;
      }
    }

    set((state) => {
      const templates = state.templates.map((template) =>
        template.id === id ? { ...template, ...cleanPatch } : template,
      );
      persist(templates);
      return { templates };
    });
    return true;
  },

  deleteTemplate: async (id) => {
    const config = wpConfig();
    if (config?.ajax_url && config?.templates_can_edit !== false && !id.startsWith("local-")) {
      try {
        const response = await fetch(config.ajax_url, {
          method: "POST",
          body: buildFormData("velocita_delete_template", { id }),
        });
        const data = await response.json();
        if (!data?.success) return false;
      } catch {
        return false;
      }
    }
    set((state) => {
      const templates = state.templates.filter((template) => template.id !== id);
      persist(templates);
      return { templates };
    });
    return true;
  },
}));

export function hydrateTemplatesFromConfig() {
  if (typeof window === "undefined") return;
  const config = (window as any).velocita_wp_config;
  if (!config) return;
  if (Array.isArray(config.templates)) {
    const templates = normalizeTemplates(config.templates);
    persist(templates);
    useTemplatesStore.setState({ templates, hydrated: true, loaded: true });
  }
}
