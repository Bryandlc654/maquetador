import { create } from "zustand";
import type { ElementStyle, GlobalClass, PageElement } from "../types";

export type VariableType = "color" | "font" | "spacing" | "radius" | "shadow";

export interface GlobalVariable {
  id: string;
  name: string;
  type: VariableType;
  value: string;
}

export const VARIABLE_TYPES: Array<{ id: VariableType; label: string }> = [
  { id: "color", label: "Color" },
  { id: "font", label: "Tipografia" },
  { id: "spacing", label: "Espaciado" },
  { id: "radius", label: "Radio" },
  { id: "shadow", label: "Sombra" },
];

export const VARIABLE_PROPERTIES: Record<
  VariableType,
  Array<{ key: keyof ElementStyle; label: string }>
> = {
  color: [
    { key: "backgroundColor", label: "Fondo" },
    { key: "textColor", label: "Color de texto" },
    { key: "borderColor", label: "Color de borde" },
    { key: "backgroundOverlay", label: "Overlay de fondo" },
  ],
  font: [{ key: "fontFamily", label: "Familia tipografica" }],
  spacing: [
    { key: "paddingTop", label: "Padding superior" },
    { key: "paddingRight", label: "Padding derecho" },
    { key: "paddingBottom", label: "Padding inferior" },
    { key: "paddingLeft", label: "Padding izquierdo" },
    { key: "marginTop", label: "Margen superior" },
    { key: "marginRight", label: "Margen derecho" },
    { key: "marginBottom", label: "Margen inferior" },
    { key: "marginLeft", label: "Margen izquierdo" },
    { key: "gap", label: "Gap" },
    { key: "maxWidth", label: "Ancho maximo" },
    { key: "minHeight", label: "Alto minimo" },
  ],
  radius: [
    { key: "borderRadius", label: "Radio" },
    { key: "borderRadiusTopLeft", label: "Radio superior izquierdo" },
    { key: "borderRadiusTopRight", label: "Radio superior derecho" },
    { key: "borderRadiusBottomRight", label: "Radio inferior derecho" },
    { key: "borderRadiusBottomLeft", label: "Radio inferior izquierdo" },
  ],
  shadow: [
    { key: "boxShadow", label: "Sombra de caja" },
    { key: "textShadow", label: "Sombra de texto" },
  ],
};

const STORAGE_KEY = "velocita-variables";

export function sanitizeVariableId(value: string): string {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export function variableCssName(id: string): string {
  return `--vb-${sanitizeVariableId(id)}`;
}

export function variableReference(id: string): string {
  return `var(${variableCssName(id)})`;
}

export function sanitizeVariableValue(type: VariableType, value: unknown): string {
  const raw = String(value ?? "")
    .replace(/[<>{};]/g, "")
    .trim()
    .slice(0, 240);
  if (!raw) return "";

  if (type === "color") {
    if (/^#([0-9a-f]{3,8})$/i.test(raw)) return raw;
    if (/^(rgb|rgba|hsl|hsla)\([^)]*\)$/i.test(raw)) return raw;
    if (/^var\(--[a-z0-9-]+\)$/i.test(raw)) return raw;
    const lower = raw.toLowerCase();
    if (lower === "transparent" || lower === "currentcolor") return lower;
    return "";
  }

  if (type === "font") {
    return raw;
  }

  if (type === "spacing" || type === "radius") {
    if (/^-?\d*\.?\d+(px|rem|em|%|vw|vh|vmin|vmax|ch|ex|pt)?$/i.test(raw)) return raw;
    if (/^(calc|min|max|clamp)\([^)]*\)$/i.test(raw)) return raw;
    if (/^var\(--[a-z0-9-]+\)$/i.test(raw)) return raw;
    return "";
  }

  // shadow
  return raw;
}

export function normalizeVariables(input: unknown): GlobalVariable[] {
  const incoming = Array.isArray(input) ? input : [];
  const seen = new Set<string>();
  const result: GlobalVariable[] = [];

  for (const item of incoming) {
    if (!item || typeof item !== "object") continue;
    const source = item as Record<string, unknown>;
    const type = VARIABLE_TYPES.some((entry) => entry.id === source.type)
      ? (source.type as VariableType)
      : undefined;
    if (!type) continue;
    const name = String(source.name ?? "").slice(0, 80).trim();
    let id = sanitizeVariableId(String(source.id ?? name));
    if (!id) id = `var-${result.length + 1}`;
    while (seen.has(id)) id = `${id}-2`;
    const value = sanitizeVariableValue(type, source.value);
    if (!value) continue;
    seen.add(id);
    result.push({ id, name: name || id, type, value });
  }

  return result;
}

/** Declaraciones para el bloque :root compartido. */
export function variablesDeclarations(variables: GlobalVariable[]): string {
  return variables
    .map((variable) => `${variableCssName(variable.id)}:${variable.value};`)
    .join("");
}

/** Bloque :root autonomo (exportaciones sueltas). */
export function variablesCSS(variables: GlobalVariable[]): string {
  const declarations = variablesDeclarations(variables);
  return declarations ? `:root{${declarations}}` : "";
}

function containsVariableReference(value: unknown, variableId: string): boolean {
  if (typeof value !== "string") return false;
  return value.includes(`var(${variableCssName(variableId)})`);
}

function styleUsesVariable(style: Partial<ElementStyle> | undefined, variableId: string): boolean {
  if (!style) return false;
  return Object.values(style).some((value) => containsVariableReference(value, variableId));
}

export function countVariableUsage(
  variableId: string,
  elements: PageElement[],
  classes: GlobalClass[] = [],
): number {
  let total = 0;
  for (const cls of classes) {
    if (
      styleUsesVariable(cls.styles, variableId) ||
      styleUsesVariable(cls.hover, variableId) ||
      styleUsesVariable(cls.active, variableId) ||
      styleUsesVariable(cls.focus, variableId) ||
      styleUsesVariable(cls.visited, variableId) ||
      styleUsesVariable(cls.checked, variableId) ||
      styleUsesVariable(cls.responsive?.tablet, variableId) ||
      styleUsesVariable(cls.responsive?.mobile, variableId)
    ) {
      total += 1;
    }
  }

  const walk = (list: PageElement[]) => {
    for (const element of list) {
      const style = element.style;
      if (
        styleUsesVariable(style, variableId) ||
        styleUsesVariable(style.hover, variableId) ||
        styleUsesVariable(style.active, variableId) ||
        styleUsesVariable(style.focus, variableId) ||
        styleUsesVariable(style.visited, variableId) ||
        styleUsesVariable(style.checked, variableId) ||
        styleUsesVariable(style.responsive?.tablet, variableId) ||
        styleUsesVariable(style.responsive?.mobile, variableId) ||
        styleUsesVariable(style.localClass?.styles, variableId) ||
        styleUsesVariable(style.localClass?.hover, variableId) ||
        styleUsesVariable(style.localClass?.active, variableId) ||
        styleUsesVariable(style.localClass?.focus, variableId) ||
        styleUsesVariable(style.localClass?.visited, variableId) ||
        styleUsesVariable(style.localClass?.checked, variableId)
      ) {
        total += 1;
      }
      if (element.children?.length) walk(element.children);
    }
  };
  walk(elements);
  return total;
}

function persistVariables(variables: GlobalVariable[], scheduleRemote = true) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(variables));
  } catch {
    /* ignore */
  }
  if (scheduleRemote) scheduleVariablesSave();
}

function readStoredVariables(): GlobalVariable[] {
  if (typeof window === "undefined") return [];
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored) return normalizeVariables(JSON.parse(stored));
  } catch {
    /* ignore */
  }
  return [];
}

function canSaveVariables(): boolean {
  if (typeof window === "undefined") return false;
  const config = (window as any).velocita_wp_config;
  return !!config?.ajax_url && config?.variables_can_edit !== false;
}

let variablesSaveTimer: ReturnType<typeof setTimeout> | null = null;

function scheduleVariablesSave() {
  if (!canSaveVariables()) return;
  if (variablesSaveTimer) clearTimeout(variablesSaveTimer);
  variablesSaveTimer = setTimeout(() => {
    variablesSaveTimer = null;
    void saveVariablesNow();
  }, 900);
}

export async function saveVariablesNow(): Promise<boolean> {
  if (typeof window === "undefined") return false;
  const config = (window as any).velocita_wp_config;
  if (!config?.ajax_url || config?.variables_can_edit === false) return false;
  if (variablesSaveTimer) {
    clearTimeout(variablesSaveTimer);
    variablesSaveTimer = null;
  }

  try {
    const formData = new FormData();
    formData.append("action", "velocita_save_variables");
    formData.append("nonce", config.nonce);
    formData.append("variables", JSON.stringify(useVariablesStore.getState().variables));
    const response = await fetch(config.ajax_url, { method: "POST", body: formData });
    const data = await response.json();
    return !!data.success;
  } catch {
    return false;
  }
}

interface VariablesState {
  variables: GlobalVariable[];
  hydrated: boolean;
  replaceVariables: (input: unknown) => void;
  createVariable: (name: string, type: VariableType, value: string) => GlobalVariable;
  updateVariable: (id: string, patch: Partial<Omit<GlobalVariable, "id">>) => void;
  duplicateVariable: (id: string) => GlobalVariable | null;
  deleteVariable: (id: string) => void;
  moveVariable: (id: string, direction: "up" | "down") => void;
  resetVariables: () => void;
}

function uniqueVariableId(base: string, existing: GlobalVariable[]): string {
  const clean = sanitizeVariableId(base) || "variable";
  let id = clean;
  let index = 2;
  while (existing.some((variable) => variable.id === id)) {
    id = `${clean}-${index++}`;
  }
  return id;
}

export const useVariablesStore = create<VariablesState>((set) => {
  const update = (fn: (variables: GlobalVariable[]) => GlobalVariable[]) => {
    set((state) => {
      const variables = fn(state.variables);
      persistVariables(variables);
      return { variables };
    });
  };

  return {
    variables: readStoredVariables(),
    hydrated: false,

    replaceVariables: (input) => update(() => normalizeVariables(input)),

    createVariable: (name, type, value) => {
      let created: GlobalVariable = {
        id: "variable",
        name: name || "Variable",
        type,
        value: sanitizeVariableValue(type, value),
      };
      update((variables) => {
        const id = uniqueVariableId(name || type, variables);
        created = { ...created, id, name: (name || "Variable").slice(0, 80) };
        return [...variables, created];
      });
      return created;
    },

    updateVariable: (id, patch) =>
      update((variables) =>
        variables.map((variable) => {
          if (variable.id !== id) return variable;
          const nextType = patch.type ?? variable.type;
          const nextValue =
            patch.value !== undefined
              ? sanitizeVariableValue(nextType, patch.value)
              : variable.value;
          return {
            ...variable,
            ...patch,
            type: nextType,
            name: (patch.name ?? variable.name).slice(0, 80),
            value: nextValue || variable.value,
          };
        }),
      ),

    duplicateVariable: (id) => {
      let created: GlobalVariable | null = null;
      update((variables) => {
        const source = variables.find((variable) => variable.id === id);
        if (!source) return variables;
        created = {
          ...source,
          id: uniqueVariableId(`${source.id}-copia`, variables),
          name: `${source.name} copia`.slice(0, 80),
        };
        return [...variables, created];
      });
      return created;
    },

    deleteVariable: (id) =>
      update((variables) => variables.filter((variable) => variable.id !== id)),

    moveVariable: (id, direction) =>
      update((variables) => {
        const index = variables.findIndex((variable) => variable.id === id);
        if (index === -1) return variables;
        const target = direction === "up" ? index - 1 : index + 1;
        if (target < 0 || target >= variables.length) return variables;
        const next = [...variables];
        const [item] = next.splice(index, 1);
        next.splice(target, 0, item);
        return next;
      }),

    resetVariables: () => update(() => []),
  };
});

export function hydrateVariablesFromConfig() {
  if (typeof window === "undefined") return;
  const config = (window as any).velocita_wp_config;
  if (!config) return;
  if (Array.isArray(config.variables)) {
    const variables = normalizeVariables(config.variables);
    useVariablesStore.setState({ variables, hydrated: true });
    persistVariables(variables, false);
  }
}
