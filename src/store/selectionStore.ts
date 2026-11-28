import { create } from 'zustand';
import { PageElement } from '../types';
import { globalEventBus } from '../core/events/EventBus';

interface SelectionState {
  activeElement: PageElement | null;
  selectedIds: string[];
  setActiveElement: (element: PageElement | null, multi?: boolean) => void;
  setSelectedIds: (ids: string[], active?: PageElement | null) => void;
  clearSelection: () => void;
}

export const useSelectionStore = create<SelectionState>((set) => ({
  activeElement: null,
  selectedIds: [],
  setActiveElement: (element, multi = false) => {
    set((state) => {
      if (!element) {
        return { activeElement: null, selectedIds: [] };
      }
      
      let newIds = multi ? [...state.selectedIds] : [];
      if (multi) {
        if (newIds.includes(element.id)) {
          newIds = newIds.filter(id => id !== element.id);
        } else {
          newIds.push(element.id);
        }
      } else {
        newIds = [element.id];
      }
      
      const newActive = newIds.length > 0 
        ? (multi && !newIds.includes(element.id) ? null : element) 
        : null;
        
      return { activeElement: newActive, selectedIds: newIds };
    });
    
    if (element) {
      globalEventBus.emit('canvas:node_selected', element.id);
    }
  },
  setSelectedIds: (ids, active = null) => {
    const unique = Array.from(new Set(ids.filter(Boolean)));
    set({ activeElement: unique.length ? active : null, selectedIds: unique });
  },
  clearSelection: () => set({ activeElement: null, selectedIds: [] })
}));
