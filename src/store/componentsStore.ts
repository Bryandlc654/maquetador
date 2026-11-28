import { create } from "zustand";
import type { ComponentDef, ComponentOverride, PageElement } from "../types";

const STORAGE_KEY = "velocita-components";

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value));
}

function sanitizeElements(input: unknown): PageElement[] {
  if (!Array.isArray(input)) return [];
  return clone(input as PageElement[]);
}

export function normalizeComponents(input: unknown): ComponentDef[] {
  const incoming = Array.isArray(input) ? input : [];
  const result: ComponentDef[] = [];
  const seen = new Set<string>();
  for (const item of incoming) {
    if (!item || typeof item !== "object") continue;
    const source = item as Record<string, unknown>;
    const id = String(source.id ?? "").trim();
    if (!id || seen.has(id)) continue;
    const elements = sanitizeElements(source.elements);
    if (!elements.length) continue;
    seen.add(id);
    result.push({
      id,
      title: String(source.title ?? "Componente").slice(0, 120),
      elements,
    });
  }
  return result;
}

function persistComponents(components: ComponentDef[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(components));
  } catch {
    /* ignore */
  }
}

function readStoredComponents(): ComponentDef[] {
  if (typeof window === "undefined") return [];
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored) return normalizeComponents(JSON.parse(stored));
  } catch {
    /* ignore */
  }
  return [];
}

export function findComponent(
  components: ComponentDef[],
  id: string | undefined,
): ComponentDef | undefined {
  if (!id) return undefined;
  return components.find((component) => component.id === id);
}

function applyOverride(element: PageElement, override: ComponentOverride): PageElement {
  const next: PageElement = {
    ...element,
    content: { ...element.content },
    style: { ...element.style },
  };
  if (override.text !== undefined) next.content.text = override.text;
  if (override.subtext !== undefined) next.content.subtext = override.subtext;
  if (override.label !== undefined) next.content.label = override.label;
  if (override.style) {
    next.style = { ...next.style, ...override.style } as PageElement["style"];
  }
  return next;
}

/**
 * Expande el arbol de un componente aplicando los overrides de la instancia.
 * Devuelve copias nuevas: nunca muta el componente original.
 */
export function resolveComponentElements(
  component: ComponentDef | undefined,
  overrides?: Record<string, ComponentOverride>,
): PageElement[] {
  if (!component) return [];
  const cloneTree = (elements: PageElement[]): PageElement[] =>
    elements.map((element) => ({
      ...element,
      content: { ...element.content },
      style: { ...element.style },
      children: element.children ? cloneTree(element.children) : undefined,
    }));

  const apply = (elements: PageElement[]): PageElement[] =>
    elements.map((element) => {
      const override = overrides?.[element.id];
      const next = override ? applyOverride(element, override) : element;
      if (next.children?.length) {
        return { ...next, children: apply(next.children) };
      }
      return next;
    });

  return apply(cloneTree(component.elements));
}

/** IDs de elementos de texto sobreescribibles de un componente. */
export function collectOverrideTargets(
  elements: PageElement[],
  result: Array<{ id: string; type: string; text: string }> = [],
): Array<{ id: string; type: string; text: string }> {
  for (const element of elements) {
    if (
      ["heading", "paragraph", "button", "blockquote", "testimonial", "icon_box", "cta", "alert"].includes(
        element.type,
      )
    ) {
      result.push({
        id: element.id,
        type: element.type,
        text:
          element.content.text ||
          element.content.label ||
          element.content.subtext ||
          "",
      });
    }
    if (element.children?.length) collectOverrideTargets(element.children, result);
  }
  return result;
}

/** Reemplaza una instancia por una copia editable del componente (desvincular). */
export function expandComponentInstance(
  instance: PageElement,
  component: ComponentDef | undefined,
): PageElement[] {
  const resolved = resolveComponentElements(component, instance.content.componentOverrides);
  return resolved.map((element) => ({ ...element, id: `${instance.id}-${element.id}` }));
}

/**
 * Inserta los hijos de la instancia en los elementos marcados como slot.
 * Funciona a cualquier profundidad del arbol del componente.
 */
export function fillComponentSlots(
  elements: PageElement[],
  slotChildren: PageElement[] = [],
): PageElement[] {
  return elements.map((element) => {
    if (element.content.componentSlot) {
      return {
        ...element,
        content: { ...element.content },
        children: slotChildren.map((child) => clone(child)),
      };
    }
    if (element.children?.length) {
      return { ...element, children: fillComponentSlots(element.children, slotChildren) };
    }
    return element;
  });
}

interface ComponentsState {
  components: ComponentDef[];
  hydrated: boolean;
  replaceComponents: (input: unknown) => void;
  createComponent: (title: string, elements: PageElement[]) => Promise<ComponentDef | null>;
  updateComponent: (id: string, patch: Partial<Pick<ComponentDef, "title" | "elements">>) => Promise<boolean>;
  deleteComponent: (id: string) => Promise<boolean>;
}

function config(): any {
  return typeof window !== "undefined" ? (window as any).velocita_wp_config : undefined;
}

export const useComponentsStore = create<ComponentsState>((set) => ({
  components: readStoredComponents(),
  hydrated: false,

  replaceComponents: (input) => {
    const components = normalizeComponents(input);
    persistComponents(components);
    set({ components });
  },

  createComponent: async (title, elements) => {
    const cleanElements = sanitizeElements(elements);
    if (!cleanElements.length) return null;
    const wp = config();

    if (wp?.ajax_url && wp?.components_can_edit !== false) {
      try {
        const formData = new FormData();
        formData.append("action", "velocita_create_component");
        formData.append("nonce", wp.nonce);
        formData.append("title", title.slice(0, 120));
        formData.append("elements", JSON.stringify(cleanElements));
        const response = await fetch(wp.ajax_url, { method: "POST", body: formData });
        const data = await response.json();
        if (data?.success && data.data?.component) {
          const component: ComponentDef = {
            id: String(data.data.component.id),
            title: String(data.data.component.title || title),
            elements: cleanElements,
          };
          set((state) => {
            const components = [...state.components, component];
            persistComponents(components);
            return { components };
          });
          return component;
        }
      } catch {
        /* fall through to local */
      }
    }

    const local: ComponentDef = {
      id: `local-${Date.now().toString(36)}`,
      title: title.slice(0, 120) || "Componente",
      elements: cleanElements,
    };
    set((state) => {
      const components = [...state.components, local];
      persistComponents(components);
      return { components };
    });
    return local;
  },

  updateComponent: async (id, patch) => {
    const cleanPatch: Partial<ComponentDef> = { ...patch };
    if (patch.elements) cleanPatch.elements = sanitizeElements(patch.elements);
    const wp = config();
    let ok = true;

    if (wp?.ajax_url && wp?.components_can_edit !== false && !id.startsWith("local-")) {
      try {
        const formData = new FormData();
        formData.append("action", "velocita_save_component");
        formData.append("nonce", wp.nonce);
        formData.append("id", id);
        if (patch.title !== undefined) formData.append("title", patch.title);
        if (patch.elements !== undefined) {
          formData.append("elements", JSON.stringify(cleanPatch.elements));
        }
        const response = await fetch(wp.ajax_url, { method: "POST", body: formData });
        const data = await response.json();
        ok = !!data?.success;
      } catch {
        ok = false;
      }
      if (!ok) return false;
    }

    set((state) => {
      const components = state.components.map((component) =>
        component.id === id ? { ...component, ...cleanPatch } : component,
      );
      persistComponents(components);
      return { components };
    });
    return true;
  },

  deleteComponent: async (id) => {
    const wp = config();
    let ok = true;
    if (wp?.ajax_url && wp?.components_can_edit !== false && !id.startsWith("local-")) {
      try {
        const formData = new FormData();
        formData.append("action", "velocita_delete_component");
        formData.append("nonce", wp.nonce);
        formData.append("id", id);
        const response = await fetch(wp.ajax_url, { method: "POST", body: formData });
        const data = await response.json();
        ok = !!data?.success;
      } catch {
        ok = false;
      }
      if (!ok) return false;
    }

    set((state) => {
      const components = state.components.filter((component) => component.id !== id);
      persistComponents(components);
      return { components };
    });
    return true;
  },
}));

export function hydrateComponentsFromConfig() {
  if (typeof window === "undefined") return;
  const config = (window as any).velocita_wp_config;
  if (!config) return;
  if (Array.isArray(config.components)) {
    const components = normalizeComponents(config.components);
    useComponentsStore.setState({ components, hydrated: true });
    persistComponents(components);
  }
}
