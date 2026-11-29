import { create } from "zustand";
import { __ } from "../i18n";

/**
 * Tipos que sostienen el arbol de la pagina. El servidor los protege igual:
 * desactivarlos dejaria el editor sin forma de recuperar el contenido.
 */
export const STRUCTURAL_WIDGET_TYPES = new Set([
  "section",
  "container",
  "template",
  "carousel",
]);

export interface WidgetVisibilityRole {
  slug: string;
  label: string;
}

export interface WidgetUsage {
  counts: Record<string, number>;
  scanned: number;
  limit: number;
  limited: boolean;
}

interface WidgetVisibilityConfig {
  disabled?: unknown;
  hidden_roles?: unknown;
  roles?: unknown;
  current_roles?: unknown;
  structural?: unknown;
  can_edit?: unknown;
}

interface WidgetVisibilityState {
  configured: boolean;
  canEdit: boolean;
  disabled: string[];
  hiddenRoles: Record<string, string[]>;
  roles: WidgetVisibilityRole[];
  currentRoles: string[];
  usage: WidgetUsage | null;
  usageLoading: boolean;
  usageError: string | null;
  hydrateFromConfig: () => void;
  fetchUsage: (force?: boolean) => Promise<void>;
  saveVisibility: (
    disabled: string[],
    hiddenRoles: Record<string, string[]>,
  ) => Promise<{ ok: boolean; message?: string }>;
}

function wpConfig(): any {
  return typeof window !== "undefined" ? (window as any).velocita_wp_config : undefined;
}

function normalizeType(value: unknown): string {
  return String(value ?? "").trim().toLowerCase();
}

function normalizeTypes(value: unknown): string[] {
  const list = Array.isArray(value) ? value : [];
  const seen = new Set<string>();
  const clean: string[] = [];
  for (const entry of list) {
    const type = normalizeType(entry);
    if (!type || STRUCTURAL_WIDGET_TYPES.has(type) || seen.has(type)) continue;
    seen.add(type);
    clean.push(type);
  }
  return clean;
}

function normalizeRoleSlugs(value: unknown): string[] {
  const list = Array.isArray(value) ? value : [];
  const seen = new Set<string>();
  const clean: string[] = [];
  for (const entry of list) {
    const slug = normalizeType(entry);
    if (!slug || seen.has(slug)) continue;
    seen.add(slug);
    clean.push(slug);
  }
  return clean;
}

function normalizeRoleMap(value: unknown): Record<string, string[]> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const clean: Record<string, string[]> = {};
  for (const [role, types] of Object.entries(value as Record<string, unknown>)) {
    const slug = normalizeType(role);
    if (!slug || slug === "administrator") continue;
    const list = normalizeTypes(types);
    if (list.length) clean[slug] = list;
  }
  return clean;
}

function normalizeRoleList(value: unknown): WidgetVisibilityRole[] {
  const list = Array.isArray(value) ? value : [];
  const roles: WidgetVisibilityRole[] = [];
  for (const entry of list) {
    if (!entry || typeof entry !== "object") continue;
    const slug = normalizeType((entry as any).slug);
    if (!slug || slug === "administrator") continue;
    roles.push({
      slug,
      label: String((entry as any).label || slug),
    });
  }
  return roles;
}

function configSnapshot(): Omit<
  WidgetVisibilityState,
  "hydrateFromConfig" | "fetchUsage" | "saveVisibility"
> {
  const config: WidgetVisibilityConfig | undefined = wpConfig()?.widget_visibility;
  return {
    configured: !!config,
    canEdit: config?.can_edit !== false,
    disabled: normalizeTypes(config?.disabled),
    hiddenRoles: normalizeRoleMap(config?.hidden_roles),
    roles: normalizeRoleList(config?.roles),
    currentRoles: normalizeRoleSlugs(config?.current_roles),
    usage: null,
    usageLoading: false,
    usageError: null,
  };
}

/**
 * `true` si el widget puede aparecer en la paleta/Finder del usuario actual.
 * Los estructurales siempre estan disponibles.
 */
export function isWidgetVisibleForPalette(
  type: string,
  disabled: string[],
  hiddenRoles: Record<string, string[]>,
  currentRoles: string[],
): boolean {
  const slug = normalizeType(type);
  if (!slug || STRUCTURAL_WIDGET_TYPES.has(slug)) return true;
  if (disabled.includes(slug)) return false;
  return !currentRoles.some((role) => (hiddenRoles[role] || []).includes(slug));
}

/** `true` solo para la desactivacion de sitio (afecta al canvas y frontend). */
export function isWidgetDisabled(type: string, disabled: string[]): boolean {
  const slug = normalizeType(type);
  return !!slug && !STRUCTURAL_WIDGET_TYPES.has(slug) && disabled.includes(slug);
}

export const useWidgetVisibilityStore = create<WidgetVisibilityState>((set, get) => ({
  ...configSnapshot(),

  hydrateFromConfig: () => {
    set({ ...configSnapshot() });
  },

  fetchUsage: async (force = false) => {
    const state = get();
    if (state.usageLoading) return;
    if (!force && state.usage) return;
    const config = wpConfig();
    if (!config?.ajax_url || !config?.nonce) {
      set({ usageError: __("WordPress no está disponible para calcular el uso.") });
      return;
    }

    set({ usageLoading: true, usageError: null });
    try {
      const formData = new FormData();
      formData.append("action", "velocita_widget_usage");
      formData.append("nonce", config.nonce);
      const response = await fetch(config.ajax_url, { method: "POST", body: formData });
      const data = await response.json();
      if (!data?.success || !data?.data) {
        throw new Error(data?.data?.message || __("No se pudo calcular el uso de widgets."));
      }
      const counts: Record<string, number> = {};
      const rawCounts = data.data.counts || {};
      for (const [type, count] of Object.entries(rawCounts)) {
        const key = normalizeType(type);
        const parsed = Number(count);
        if (key && Number.isFinite(parsed) && parsed > 0) counts[key] = parsed;
      }
      set({
        usage: {
          counts,
          scanned: Number(data.data.scanned) || 0,
          limit: Number(data.data.limit) || 100,
          limited: !!data.data.limited,
        },
        usageLoading: false,
        usageError: null,
      });
    } catch (error) {
      set({
        usageLoading: false,
        usageError: error instanceof Error ? error.message : __("No se pudo calcular el uso de widgets."),
      });
    }
  },

  saveVisibility: async (disabled, hiddenRoles) => {
    const previous = {
      disabled: get().disabled,
      hiddenRoles: get().hiddenRoles,
    };
    const cleanDisabled = normalizeTypes(disabled);
    const cleanRoles = normalizeRoleMap(hiddenRoles);
    set({ disabled: cleanDisabled, hiddenRoles: cleanRoles });

    const config = wpConfig();
    if (!config?.ajax_url || !config?.nonce) {
      set(previous);
      return { ok: false, message: __("WordPress no está disponible para guardar.") };
    }

    try {
      const formData = new FormData();
      formData.append("action", "velocita_save_widget_visibility");
      formData.append("nonce", config.nonce);
      formData.append("disabled", JSON.stringify(cleanDisabled));
      formData.append("hidden_roles", JSON.stringify(cleanRoles));
      const response = await fetch(config.ajax_url, { method: "POST", body: formData });
      const data = await response.json();
      if (!data?.success) {
        throw new Error(data?.data?.message || __("No se pudo guardar el catálogo de widgets."));
      }
      set({
        disabled: normalizeTypes(data?.data?.disabled),
        hiddenRoles: normalizeRoleMap(data?.data?.hidden_roles),
      });
      return { ok: true };
    } catch (error) {
      set(previous);
      return {
        ok: false,
        message: error instanceof Error ? error.message : __("No se pudo guardar el catálogo de widgets."),
      };
    }
  },
}));

export function hydrateWidgetVisibilityFromConfig() {
  useWidgetVisibilityStore.getState().hydrateFromConfig();
}
