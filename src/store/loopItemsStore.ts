import { create } from "zustand";
import type { PageElement } from "../types";

export interface LoopItem {
  id: string;
  name: string;
  elements: PageElement[];
  createdAt?: string;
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

export function normalizeLoopItems(input: unknown): LoopItem[] {
  if (!Array.isArray(input)) return [];
  const items: LoopItem[] = [];
  for (const raw of input) {
    if (!raw || typeof raw !== "object") continue;
    const source = raw as Record<string, any>;
    const id = String(source.id ?? "").trim();
    if (!id) continue;
    items.push({
      id,
      name: String(source.name ?? "").trim() || `Loop Item ${id}`,
      elements: Array.isArray(source.elements) ? (source.elements as PageElement[]) : [],
      createdAt: source.createdAt ? String(source.createdAt) : undefined,
    });
  }
  return items;
}

interface LoopItemsState {
  items: LoopItem[];
  hydrated: boolean;
  replaceItems: (input: unknown) => void;
  saveLoopItem: (data: { id?: string; name: string; elements: PageElement[] }) => Promise<LoopItem | null>;
  deleteLoopItem: (id: string) => Promise<boolean>;
}

export const useLoopItemsStore = create<LoopItemsState>((set) => ({
  items: [],
  hydrated: false,

  replaceItems: (input) => set({ items: normalizeLoopItems(input), hydrated: true }),

  saveLoopItem: async (data) => {
    const elements = Array.isArray(data.elements) ? data.elements : [];
    if (!elements.length) return null;
    const name = data.name.trim().slice(0, 120) || "Loop Item sin nombre";
    const config = wpConfig();
    if (!config?.ajax_url || config?.loop_items_can_edit === false) return null;

    try {
      const response = await fetch(config.ajax_url, {
        method: "POST",
        body: buildFormData("velocita_save_loop_item", {
          id: data.id || "0",
          name,
          elements: JSON.stringify(elements),
        }),
      });
      const result = await response.json();
      if (!result?.success || !result.data?.id) return null;
      const item: LoopItem = {
        id: String(result.data.id),
        name: String(result.data.name || name),
        elements,
        createdAt: new Date().toISOString(),
      };
      set((state) => {
        const exists = state.items.some((entry) => entry.id === item.id);
        return { items: exists ? state.items.map((entry) => (entry.id === item.id ? item : entry)) : [item, ...state.items] };
      });
      return item;
    } catch {
      return null;
    }
  },

  deleteLoopItem: async (id) => {
    const config = wpConfig();
    if (!config?.ajax_url) return false;
    try {
      const response = await fetch(config.ajax_url, {
        method: "POST",
        body: buildFormData("velocita_delete_loop_item", { id }),
      });
      const result = await response.json();
      if (!result?.success) return false;
      set((state) => ({ items: state.items.filter((entry) => entry.id !== id) }));
      return true;
    } catch {
      return false;
    }
  },
}));

export function hydrateLoopItemsFromConfig() {
  if (typeof window === "undefined") return;
  const config = (window as any).velocita_wp_config;
  if (!config) return;
  if (Array.isArray(config.loop_items)) {
    useLoopItemsStore.setState({ items: normalizeLoopItems(config.loop_items), hydrated: true });
  }
}
