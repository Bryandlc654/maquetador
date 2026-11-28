import { create } from 'zustand';
import { PageElement } from '../types';

interface CanvasState {
  elements: PageElement[];
  setElements: (elements: PageElement[]) => void;
  updateElement: (id: string, updated: Partial<PageElement>) => void;
  deleteElement: (id: string) => void;
  moveElement: (id: string, direction: 'up' | 'down') => void;
  duplicateElement: (id: string) => void;
  insertElementAt: (parentId: string | null, index: number, newEl: PageElement) => void;
  removeElement: (id: string) => void;
}

function updateRecursive(list: PageElement[], id: string, updated: Partial<PageElement>): PageElement[] {
    return list.map(el => {
        if (el.id === id) return { ...el, ...updated };
        if (el.children) return { ...el, children: updateRecursive(el.children, id, updated) };
        return el;
    });
}

function removeRecursive(list: PageElement[], id: string): PageElement[] {
    return list.filter(el => el.id !== id).map(el => el.children ? { ...el, children: removeRecursive(el.children, id) } : el);
}

function moveRecursive(list: PageElement[], id: string, direction: 'up' | 'down'): { list: PageElement[], moved: boolean } {
  const idx = list.findIndex(el => el.id === id);
  if (idx !== -1) {
    const copy = [...list];
    if (direction === 'up' && idx > 0) {
      [copy[idx], copy[idx - 1]] = [copy[idx - 1], copy[idx]];
      return { list: copy, moved: true };
    } else if (direction === 'down' && idx < copy.length - 1) {
      [copy[idx], copy[idx + 1]] = [copy[idx + 1], copy[idx]];
      return { list: copy, moved: true };
    }
    return { list, moved: false };
  }
  let moved = false;
  const updated = list.map(el => {
      if (el.children && !moved) {
          const res = moveRecursive(el.children, id, direction);
          if (res.moved) { moved = true; return { ...el, children: res.list }; }
      }
      return el;
  });
  return { list: updated, moved };
}

function duplicateRecursive(
  list: PageElement[],
  id: string
): { list: PageElement[]; duplicated: PageElement | null } {
  let duplicated: PageElement | null = null;

  function cloneWithNewIds(el: PageElement): PageElement {
    const newId = `el-${crypto.randomUUID().replace(/-/g, "").substring(0, 12)}`;
    return {
      ...el,
      id: newId,
      children: el.children?.map(cloneWithNewIds),
    };
  }

  const result = list.flatMap((el) => {
    if (el.id === id) {
      const clone = cloneWithNewIds(el);
      duplicated = clone;
      return [el, clone];
    }
    if (el.children) {
      const childResult = duplicateRecursive(el.children, id);
      if (childResult.duplicated) {
        duplicated = childResult.duplicated;
        return [{ ...el, children: childResult.list }];
      }
    }
    return [el];
  });

  return { list: result, duplicated };
}

function insertRecursive(list: PageElement[], parentId: string | null, index: number, newEl: PageElement): PageElement[] {
  if (parentId === null) {
    const copy = [...list];
    copy.splice(index, 0, newEl);
    return copy;
  }
  return list.map(el => {
    if (el.id === parentId) {
      const children = el.children || [];
      const copy = [...children];
      copy.splice(index, 0, newEl);
      return { ...el, children: copy };
    }
    if (el.children) {
      return { ...el, children: insertRecursive(el.children, parentId, index, newEl) };
    }
    return el;
  });
}

export const useCanvasStore = create<CanvasState>((set) => ({
  elements: [],
  setElements: (elements) => set({ elements }),
  updateElement: (id, updated) => set((state) => ({ elements: updateRecursive(state.elements, id, updated) })),
  deleteElement: (id) => set((state) => ({ elements: removeRecursive(state.elements, id) })),
  moveElement: (id, direction) => set((state) => ({ elements: moveRecursive(state.elements, id, direction).list })),
  duplicateElement: (id) => set((state) => ({ elements: duplicateRecursive(state.elements, id).list })),
  insertElementAt: (parentId, index, newEl) => set((state) => ({ elements: insertRecursive(state.elements, parentId, index, newEl) })),
  removeElement: (id) => set((state) => ({ elements: removeRecursive(state.elements, id) }))
}));
