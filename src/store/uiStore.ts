import { create } from 'zustand';

export type AutoSaveState = "idle" | "saving" | "saved" | "error";

interface UIState {
  device: "desktop" | "tablet" | "mobile";
  activeTab: "editor" | "dashboard" | "audit" | "exporter";
  isGeneratingAI: boolean;
  aiReportMessage: string | null;
  showKeyAlert: boolean;
  isSaving: boolean;
  saveStatus: string | null;
  isDirty: boolean;
  autoSaveState: AutoSaveState;
  autoSaveAt: number | null;
  previewContext: "post" | "page" | "product" | "archive" | "search" | "404";
  /** P1-09: estado que se esta editando y debe previsualizarse en el canvas. */
  statePreview: {
    elementId: string | null;
    state: "normal" | "hover" | "active" | "focus" | "visited" | "checked";
  };
  setDevice: (device: "desktop" | "tablet" | "mobile") => void;
  setActiveTab: (tab: "editor" | "dashboard" | "audit" | "exporter") => void;
  setSaving: (saving: boolean) => void;
  setSaveStatus: (status: string | null) => void;
  setDirty: (dirty: boolean) => void;
  setAutoSaveState: (state: AutoSaveState, at?: number | null) => void;
  setPreviewContext: (context: "post" | "page" | "product" | "archive" | "search" | "404") => void;
  setStatePreview: (elementId: string | null, state: "normal" | "hover" | "active" | "focus" | "visited" | "checked") => void;
}

export const useUIStore = create<UIState>((set) => ({
  device: "desktop",
  activeTab: "editor",
  isGeneratingAI: false,
  aiReportMessage: null,
  showKeyAlert: false,
  isSaving: false,
  saveStatus: null,
  isDirty: false,
  autoSaveState: "idle",
  autoSaveAt: null,
  previewContext: "post",
  statePreview: { elementId: null, state: "normal" },
  setDevice: (device) => set({ device }),
  setActiveTab: (tab) => set({ activeTab: tab }),
  setSaving: (saving) => set({ isSaving: saving }),
  setSaveStatus: (status) => set({ saveStatus: status }),
  setDirty: (dirty) => set({ isDirty: dirty }),
  setAutoSaveState: (autoSaveState, autoSaveAt = null) => set({ autoSaveState, autoSaveAt }),
  setPreviewContext: (previewContext) => set({ previewContext }),
  setStatePreview: (elementId, state) => set({ statePreview: { elementId, state } }),
}));
