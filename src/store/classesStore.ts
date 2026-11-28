import { create } from "zustand";
import type { ElementStyle, GlobalClass, LocalClass, PageElement } from "../types";
import { buildInlineStyle } from "../utils/styleBuilder";
import { useThemeStore, getSiteBreakpoints } from "./themeStore";

const STORAGE_KEY = "velocita-global-classes";

/**
 * Propiedades que una clase puede controlar. Se limita a las propiedades
 * visuales que styleBuilder/CSSGenerator/PHP saben emitir; la estructura
 * (columnas, htmlTag, visibilidad, motion) sigue siendo local al elemento.
 */
export const CLASS_STYLE_KEYS: Array<keyof ElementStyle> = [
  "paddingTop",
  "paddingBottom",
  "paddingLeft",
  "paddingRight",
  "marginTop",
  "marginBottom",
  "marginLeft",
  "marginRight",
  "textAlign",
  "backgroundColor",
  "textColor",
  "borderRadius",
  "fontSize",
  "fontWeight",
  "borderWidth",
  "borderColor",
  "borderStyle",
  "maxWidth",
  "fontFamily",
  "lineHeight",
  "letterSpacing",
  "textTransform",
  "textDecoration",
  "opacity",
  "boxShadow",
  "backgroundImage",
  "backgroundPosition",
  "backgroundAttachment",
  "backgroundRepeat",
  "backgroundSize",
  "backgroundOverlay",
  "borderRadiusTopLeft",
  "borderRadiusTopRight",
  "borderRadiusBottomRight",
  "borderRadiusBottomLeft",
  "textShadow",
  "gap",
  "width",
  "height",
  "minWidth",
  "minHeight",
  "maxHeight",
  "objectFit",
  "aspectRatio",
];

const CLASS_STYLE_KEY_SET = new Set<string>(CLASS_STYLE_KEYS as string[]);

export function sanitizeClassId(value: string): string {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

function cleanStyleValue(key: string, value: unknown): string {
  const raw = typeof value === "number" ? String(value) : String(value ?? "");
  if (!raw) return "";
  // Nunca permitir romper la hoja de estilos desde una clase.
  return raw.replace(/[<>{};]/g, "").trim().slice(0, 240);
}

export function sanitizeClassStyles(input: unknown): Partial<ElementStyle> {
  if (!input || typeof input !== "object") return {};
  const clean: Record<string, string> = {};
  for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
    if (!CLASS_STYLE_KEY_SET.has(key)) continue;
    const sanitized = cleanStyleValue(key, value);
    if (sanitized === "") continue;
    clean[key] = sanitized;
  }
  return clean as Partial<ElementStyle>;
}

function sanitizeLocalClass(input: unknown): LocalClass | undefined {
  if (!input || typeof input !== "object") return undefined;
  const source = input as Record<string, unknown>;
  const name = String(source.name ?? "").slice(0, 60).trim();
  if (!name) return undefined;
  return {
    name,
    styles: sanitizeClassStyles(source.styles),
    hover: sanitizeClassStyles(source.hover),
    active: sanitizeClassStyles(source.active),
    focus: sanitizeClassStyles(source.focus),
    visited: sanitizeClassStyles(source.visited),
    checked: sanitizeClassStyles(source.checked),
  };
}

export function normalizeClasses(input: unknown): GlobalClass[] {
  const incoming = Array.isArray(input) ? input : [];
  const seen = new Set<string>();
  const result: GlobalClass[] = [];

  for (const item of incoming) {
    if (!item || typeof item !== "object") continue;
    const source = item as Record<string, unknown>;
    const name = String(source.name ?? "").slice(0, 80).trim();
    let id = sanitizeClassId(String(source.id ?? name));
    if (!id) id = `clase-${result.length + 1}`;
    while (seen.has(id)) id = `${id}-2`;
    seen.add(id);

    const responsive =
      source.responsive && typeof source.responsive === "object"
        ? (source.responsive as Record<string, unknown>)
        : {};

    result.push({
      id,
      name: name || id,
      styles: sanitizeClassStyles(source.styles),
      hover: sanitizeClassStyles(source.hover),
      active: sanitizeClassStyles(source.active),
      focus: sanitizeClassStyles(source.focus),
      visited: sanitizeClassStyles(source.visited),
      checked: sanitizeClassStyles(source.checked),
      responsive: {
        tablet: sanitizeClassStyles(responsive.tablet),
        mobile: sanitizeClassStyles(responsive.mobile),
      },
    });
  }

  return result;
}

export function normalizeElementClasses(style: Partial<ElementStyle> | undefined): {
  classes: string[];
  localClass?: LocalClass;
} {
  if (!style || typeof style !== "object") return { classes: [] };
  const classes = Array.isArray(style.classes)
    ? style.classes
        .map((id) => sanitizeClassId(String(id)))
        .filter(Boolean)
    : [];
  return {
    classes: Array.from(new Set(classes)),
    localClass: sanitizeLocalClass(style.localClass),
  };
}

export function classDomName(id: string): string {
  return `vb-class-${sanitizeClassId(id)}`;
}

export function localClassDomName(elementId: string): string {
  return `vb-local-${sanitizeClassId(elementId)}`;
}

export function normalizeLocalClass(input: unknown): LocalClass | undefined {
  return sanitizeLocalClass(input);
}

/** IDs de clase global asignados a un elemento. */
export function elementClassIds(style: Partial<ElementStyle> | undefined): string[] {
  if (!style || !Array.isArray(style.classes)) return [];
  return Array.from(
    new Set(style.classes.map((id) => sanitizeClassId(String(id))).filter(Boolean)),
  );
}

function kebab(key: string): string {
  return key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}

function styleDeclarations(style: Partial<ElementStyle> | undefined): string {
  if (!style) return "";
  const css = buildInlineStyle(style as ElementStyle);
  return Object.entries(css)
    .filter(([, value]) => value !== undefined && value !== null && value !== "")
    .map(([key, value]) => `${kebab(key)}:${String(value)};`)
    .join("");
}

export function classRule(selector: string, style: Partial<ElementStyle> | undefined): string {
  const declarations = styleDeclarations(style);
  return declarations ? `${selector}{${declarations}}` : "";
}

const TYPOGRAPHY_KEYS = new Set<string>([
  "fontFamily",
  "fontSize",
  "fontWeight",
  "lineHeight",
  "letterSpacing",
  "textTransform",
  "textDecoration",
  "textColor",
  "textShadow",
]);

const TEXT_DESCENDANT_SELECTOR = "h1,h2,h3,h4,h5,h6,p,li,a,span,blockquote";

function typographyOnly(style: Partial<ElementStyle> | undefined): Partial<ElementStyle> {
  if (!style) return {};
  const picked: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(style)) {
    if (TYPOGRAPHY_KEYS.has(key)) picked[key] = value;
  }
  return picked as Partial<ElementStyle>;
}

/**
 * Reglas de una clase. La caja (fondo, padding, borde...) se aplica al
 * elemento; la tipografia se replica en los tags de texto internos para que
 * pueda ganar al Theme Style (h1-h6, p, a...).
 */
function classRules(selector: string, style: Partial<ElementStyle> | undefined): string[] {
  const rules = [classRule(selector, style)];
  const typo = typographyOnly(style);
  if (styleDeclarations(typo)) {
    const descendants = TEXT_DESCENDANT_SELECTOR.split(",")
      .map((tag) => `${selector} ${tag}`)
      .join(",");
    rules.push(classRule(descendants, typo));
  }
  return rules.filter(Boolean);
}

function classStateRules(
  selector: string,
  style: Partial<ElementStyle> | undefined,
  state: "hover" | "active" | "focus" | "visited" | "checked",
): string[] {
  if (!style || !styleDeclarations(style)) return [];
  const selectors = pseudoStateSelectors(selector, state);
  const rules = [classRule(selectors.join(","), style)];
  const typo = typographyOnly(style);
  if (styleDeclarations(typo)) {
    const descendants = selectors
      .flatMap((stateSelector) =>
        TEXT_DESCENDANT_SELECTOR.split(",").map(
          (tag) => `${stateSelector} ${tag}`,
        ),
      )
      .join(",");
    rules.push(classRule(descendants, typo));
  }
  return rules.filter(Boolean);
}

/** P1-09: selectores reales de cada estado. Focus/checked/visited tambien
 *  apuntan a controles internos para que funcionen en widgets compuestos. */
export function pseudoStateSelectors(
  selector: string,
  state: "hover" | "active" | "focus" | "visited" | "checked",
): string[] {
  if (state === "hover") return [`${selector}:hover`];
  if (state === "active") return [`${selector}:active`];
  if (state === "focus") {
    return [
      `${selector}:focus`,
      `${selector}:focus-visible`,
      `${selector}:focus-within`,
      `${selector} a:focus`,
      `${selector} button:focus`,
      `${selector} input:focus`,
      `${selector} textarea:focus`,
      `${selector} select:focus`,
    ];
  }
  if (state === "visited") {
    return [`${selector}:visited`, `${selector} a:visited`];
  }
  return [
    `${selector}:checked`,
    `${selector} input:checked`,
    `${selector} input:checked + label`,
    `${selector} label:has(> input:checked)`,
  ];
}

/**
 * CSS de una clase global. Se emite una unica vez por clase, sin importar
 * cuantos elementos la usen.
 */
export function globalClassCSS(cls: GlobalClass): string {
  const selector = `.${classDomName(cls.id)}`;
  const parts: string[] = [
    ...classRules(selector, cls.styles),
    ...classStateRules(selector, cls.hover, "hover"),
    ...classStateRules(selector, cls.active, "active"),
    ...classStateRules(selector, cls.focus, "focus"),
    ...classStateRules(selector, cls.visited, "visited"),
    ...classStateRules(selector, cls.checked, "checked"),
  ];
  const tablet = classRules(selector, cls.responsive?.tablet);
  const { tablet: tabletWidth, mobile: mobileWidth } = getSiteBreakpoints(useThemeStore.getState().design);
  if (tablet.length) {
    parts.push(`@media (max-width:${tabletWidth}px){${tablet.join("")}}`);
  }
  const mobile = classRules(selector, cls.responsive?.mobile);
  if (mobile.length) {
    parts.push(`@media (max-width:${mobileWidth}px){${mobile.join("")}}`);
  }
  return parts.filter(Boolean).join("\n");
}

/** CSS de todas las clases, respetando el orden de prioridad del manager. */
export function globalClassesCSS(classes: GlobalClass[]): string {
  const seen = new Set<string>();
  const blocks: string[] = [];
  for (const cls of classes) {
    if (!cls || seen.has(cls.id)) continue;
    seen.add(cls.id);
    const css = globalClassCSS(cls);
    if (css) blocks.push(css);
  }
  return blocks.join("\n");
}

/** CSS de una clase local (siempre ligada a un solo elemento). */
export function localClassCSS(elementId: string, localClass: LocalClass | undefined): string {
  if (!localClass) return "";
  const selector = `.${localClassDomName(elementId)}`;
  return [
    ...classRules(selector, localClass.styles),
    ...classStateRules(selector, localClass.hover, "hover"),
    ...classStateRules(selector, localClass.active, "active"),
    ...classStateRules(selector, localClass.focus, "focus"),
    ...classStateRules(selector, localClass.visited, "visited"),
    ...classStateRules(selector, localClass.checked, "checked"),
  ]
    .filter(Boolean)
    .join("\n");
}

/** Cuenta cuantos elementos de la pagina usan una clase global. */
export function countClassUsage(elements: PageElement[], classId: string): number {
  let total = 0;
  const walk = (list: PageElement[]) => {
    for (const el of list) {
      if (elementClassIds(el.style).includes(classId)) total += 1;
      if (el.children?.length) walk(el.children);
    }
  };
  walk(elements);
  return total;
}

/** Devuelve la clase global por id. */
export function findClass(classes: GlobalClass[], id: string): GlobalClass | undefined {
  return classes.find((cls) => cls.id === id);
}

function persistClasses(classes: GlobalClass[], scheduleRemote = true) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(classes));
  } catch {
    /* ignore */
  }
  if (scheduleRemote) scheduleGlobalClassesSave();
}

function readStoredClasses(): GlobalClass[] {
  if (typeof window === "undefined") return [];
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored) return normalizeClasses(JSON.parse(stored));
  } catch {
    /* ignore */
  }
  return [];
}

function canSaveGlobalClasses(): boolean {
  if (typeof window === "undefined") return false;
  const config = (window as any).velocita_wp_config;
  return !!config?.ajax_url && config?.global_classes_can_edit !== false;
}

let classesSaveTimer: ReturnType<typeof setTimeout> | null = null;

function scheduleGlobalClassesSave() {
  if (!canSaveGlobalClasses()) return;
  if (classesSaveTimer) clearTimeout(classesSaveTimer);
  classesSaveTimer = setTimeout(() => {
    classesSaveTimer = null;
    void saveGlobalClassesNow();
  }, 900);
}

export async function saveGlobalClassesNow(): Promise<boolean> {
  if (typeof window === "undefined") return false;
  const config = (window as any).velocita_wp_config;
  if (!config?.ajax_url || config?.global_classes_can_edit === false) return false;
  if (classesSaveTimer) {
    clearTimeout(classesSaveTimer);
    classesSaveTimer = null;
  }

  try {
    const formData = new FormData();
    formData.append("action", "velocita_save_global_classes");
    formData.append("nonce", config.nonce);
    formData.append(
      "global_classes",
      JSON.stringify(useClassesStore.getState().classes),
    );
    const response = await fetch(config.ajax_url, { method: "POST", body: formData });
    const data = await response.json();
    return !!data.success;
  } catch {
    return false;
  }
}

function mergeClassStyles(
  base: Partial<ElementStyle>,
  patch: Partial<ElementStyle>,
): Partial<ElementStyle> {
  const next: Partial<ElementStyle> = { ...base };
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined || value === null || value === "") {
      delete (next as Record<string, unknown>)[key];
    } else {
      (next as Record<string, unknown>)[key] = value;
    }
  }
  return next;
}

interface ClassesState {
  classes: GlobalClass[];
  hydrated: boolean;
  replaceClasses: (input: unknown) => void;
  createClass: (name: string, styles?: Partial<ElementStyle>) => GlobalClass;
  renameClass: (id: string, name: string) => void;
  duplicateClass: (id: string) => GlobalClass | null;
  deleteClass: (id: string) => void;
  updateClassStyles: (
    id: string,
    state: "normal" | "hover" | "active" | "focus" | "visited" | "checked",
    patch: Partial<ElementStyle>,
  ) => void;
  updateClassResponsive: (
    id: string,
    device: "tablet" | "mobile",
    patch: Partial<ElementStyle>,
  ) => void;
  moveClass: (id: string, direction: "up" | "down") => void;
  resetClasses: () => void;
}

function uniqueClassId(base: string, existing: GlobalClass[]): string {
  const clean = sanitizeClassId(base) || "clase";
  let id = clean;
  let index = 2;
  while (existing.some((cls) => cls.id === id)) {
    id = `${clean}-${index++}`;
  }
  return id;
}

export const useClassesStore = create<ClassesState>((set) => {
  const update = (fn: (classes: GlobalClass[]) => GlobalClass[]) => {
    set((state) => {
      const classes = fn(state.classes);
      persistClasses(classes);
      return { classes };
    });
  };

  return {
    classes: readStoredClasses(),
    hydrated: false,

    replaceClasses: (input) => update(() => normalizeClasses(input)),

    createClass: (name, styles) => {
      let created: GlobalClass = {
        id: "clase",
        name: name || "Clase",
        styles: sanitizeClassStyles(styles),
        hover: {},
        active: {},
        focus: {},
        visited: {},
        checked: {},
        responsive: { tablet: {}, mobile: {} },
      };
      update((classes) => {
        const id = uniqueClassId(name || "clase", classes);
        created = { ...created, id, name: (name || "Clase").slice(0, 80) };
        return [...classes, created];
      });
      return created;
    },

    renameClass: (id, name) =>
      update((classes) =>
        classes.map((cls) =>
          cls.id === id ? { ...cls, name: (name || cls.name).slice(0, 80) } : cls,
        ),
      ),

    duplicateClass: (id) => {
      let created: GlobalClass | null = null;
      update((classes) => {
        const source = classes.find((cls) => cls.id === id);
        if (!source) return classes;
        created = {
          ...source,
          id: uniqueClassId(`${source.id}-copia`, classes),
          name: `${source.name} copia`.slice(0, 80),
          styles: { ...source.styles },
          hover: { ...source.hover },
          active: { ...source.active },
          focus: { ...(source.focus || {}) },
          visited: { ...(source.visited || {}) },
          checked: { ...(source.checked || {}) },
          responsive: {
            tablet: { ...source.responsive.tablet },
            mobile: { ...source.responsive.mobile },
          },
        };
        return [...classes, created];
      });
      return created;
    },

    deleteClass: (id) =>
      update((classes) => classes.filter((cls) => cls.id !== id)),

    updateClassStyles: (id, state, patch) =>
      update((classes) =>
        classes.map((cls) => {
          if (cls.id !== id) return cls;
          if (state === "normal") {
            return { ...cls, styles: mergeClassStyles(cls.styles, patch) };
          }
          return { ...cls, [state]: mergeClassStyles(cls[state], patch) };
        }),
      ),

    updateClassResponsive: (id, device, patch) =>
      update((classes) =>
        classes.map((cls) =>
          cls.id === id
            ? {
                ...cls,
                responsive: {
                  ...cls.responsive,
                  [device]: mergeClassStyles(cls.responsive[device], patch),
                },
              }
            : cls,
        ),
      ),

    moveClass: (id, direction) =>
      update((classes) => {
        const index = classes.findIndex((cls) => cls.id === id);
        if (index === -1) return classes;
        const target = direction === "up" ? index - 1 : index + 1;
        if (target < 0 || target >= classes.length) return classes;
        const next = [...classes];
        const [item] = next.splice(index, 1);
        next.splice(target, 0, item);
        return next;
      }),

    resetClasses: () => update(() => []),
  };
});

export function hydrateClassesFromConfig() {
  if (typeof window === "undefined") return;
  const config = (window as any).velocita_wp_config;
  if (!config) return;
  if (Array.isArray(config.global_classes)) {
    const classes = normalizeClasses(config.global_classes);
    useClassesStore.setState({ classes, hydrated: true });
    persistClasses(classes, false);
  }
}
