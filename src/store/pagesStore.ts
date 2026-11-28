import { create } from 'zustand';
import type { Page, PagesState } from '../state/pages';
import type { PageElement } from '../types';

interface PagesStoreState extends PagesState {
  setPages: (pages: Page[]) => void;
  addPage: (page: Page) => void;
  deletePage: (pageId: string) => void;
  updatePage: (pageId: string, updates: Partial<Page>) => void;
  setActivePage: (pageId: string) => void;
  setPageElements: (pageId: string, elements: PageElement[]) => void;
}

export const usePagesStore = create<PagesStoreState>((set) => ({
  pages: [],
  activePageId: '',
  setPages: (pages) => set({ pages }),
  addPage: (page) => set((state) => ({ pages: [...state.pages, page], activePageId: page.id })),
  deletePage: (pageId) => set((state) => {
      const filtered = state.pages.filter(p => p.id !== pageId);
      if (filtered.length === 0) return state;
      return { pages: filtered, activePageId: state.activePageId === pageId ? filtered[0].id : state.activePageId };
  }),
  updatePage: (pageId, updates) => set((state) => ({
      pages: state.pages.map(p => p.id === pageId ? { ...p, ...updates } : p)
  })),
  setActivePage: (pageId) => set({ activePageId: pageId }),
  setPageElements: (pageId, elements) => set((state) => ({
      pages: state.pages.map(p => p.id === pageId ? { ...p, elements } : p)
  })),
}));
