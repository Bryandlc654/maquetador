import { create } from "zustand";
import type { GlobalWidgetDef, PageElement } from "../types";

const STORAGE_KEY = "velocita-global-widgets";

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value));
}

export function normalizeGlobals(input: unknown): GlobalWidgetDef[] {
  const incoming = Array.isArray(input) ? input : [];
  const result: GlobalWidgetDef[] = [];
  const seen = new Set<string>();
  for (const item of incoming) {
    if (!item || typeof item !== "object") continue;
    const source = item as Record<string, unknown>;
    const element = source.element as PageElement | undefined;
    const globalId = String(source.globalId ?? element?.globalId ?? "").trim();
    if (!globalId || !element || seen.has(globalId)) continue;
    seen.add(globalId);
    result.push({
      id: String(source.id ?? ""),
      globalId,
      title: String(source.title ?? element.type ?? "Widget global").slice(0, 120),
      element,
    });
  }
  return result;
}

function persist(globals: GlobalWidgetDef[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(globals));
  } catch {
    /* ignore */
  }
}

function readStored(): GlobalWidgetDef[] {
  if (typeof window === "undefined") return [];
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored) return normalizeGlobals(JSON.parse(stored));
  } catch {
    /* ignore */
  }
  return [];
}

export function findGlobal(
  globals: GlobalWidgetDef[],
  globalId: string | undefined,
): GlobalWidgetDef | undefined {
  if (!globalId) return undefined;
  return globals.find((item) => item.globalId === globalId);
}

interface GlobalsState {
  globals: GlobalWidgetDef[];
  hydrated: boolean;
  replaceGlobals: (input: unknown) => void;
  /** Sincroniza el contenido de todas las instancias con el elemento actual. */
  updateGlobal: (globalId: string, element: PageElement) => Promise<boolean>;
}

export const useGlobalsStore = create<GlobalsState>((set) => ({
  globals: readStored(),
  hydrated: false,

  replaceGlobals: (input) => {
    const globals = normalizeGlobals(input);
    persist(globals);
    set({ globals });
  },

  updateGlobal: async (globalId, element) => {
    const wp =
      typeof window !== "undefined" ? (window as any).velocita_wp_config : undefined;
    const payload = clone({ ...element, globalId });
    let ok = true;

    if (wp?.ajax_url) {
      try {
        const formData = new FormData();
        formData.append("action", "velocita_update_global");
        formData.append("nonce", wp.nonce);
        formData.append("global_id", globalId);
        formData.append("element", JSON.stringify(payload));
        const response = await fetch(wp.ajax_url, { method: "POST", body: formData });
        const data = await response.json();
        ok = !!data?.success;
      } catch {
        ok = false;
      }
      if (!ok) return false;
    }

    set((state) => {
      const globals = state.globals.map((item) =>
        item.globalId === globalId ? { ...item, element: payload } : item,
      );
      persist(globals);
      return { globals };
    });
    return true;
  },
}));

export function hydrateGlobalsFromConfig() {
  if (typeof window === "undefined") return;
  const config = (window as any).velocita_wp_config;
  if (!config) return;
  if (Array.isArray(config.global_widgets)) {
    const globals = normalizeGlobals(config.global_widgets);
    useGlobalsStore.setState({ globals, hydrated: true });
    persist(globals);
  }
}
