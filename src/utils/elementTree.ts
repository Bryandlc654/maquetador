import { ElementType, PageElement } from "../types";
import { defaultStyles, generateId } from "../data";
import { getDefaultStyle } from "./styleBuilder";

export function cloneWithNewIds(el: PageElement): PageElement {
  const newId = `el-${crypto.randomUUID().replace(/-/g, "").substring(0, 12)}`;
  return {
    ...el,
    id: newId,
    children: el.children?.map(cloneWithNewIds),
  };
}

export function isNestableElement(element: PageElement): boolean {
  return [ElementType.SECTION, ElementType.CONTAINER, ElementType.COMPONENT].includes(element.type);
}

/* --------------------------------------------------------------------------
   Reparentado por teclado (WCAG 2.5.7)
   - "into": mete el elemento como último hijo del contenedor hermano
     anterior más cercano (Section/Container/Componente) no bloqueado.
   - "out": lo saca un nivel, justo después de su contenedor actual.
   Nunca cruza la raíz de la página (límite de plantilla/popup) ni mueve
   elementos o contenedores bloqueados.
   -------------------------------------------------------------------------- */

export type ReparentDirection = "into" | "out";

export interface ReparentResult {
  elements: PageElement[];
  moved: boolean;
  reason?: "not-found" | "locked" | "no-container" | "top-level" | "insert-failed";
  /** Nuevo padre tras el movimiento (undefined si queda en la raíz). */
  parentId?: string;
  /** Padre anterior cuando se saca de un contenedor. */
  fromParentId?: string;
}

function findElementPath(list: PageElement[], id: string, path: number[] = []): number[] | null {
  for (let i = 0; i < list.length; i++) {
    if (list[i].id === id) return [...path, i];
    const children = list[i].children;
    if (children?.length) {
      const found = findElementPath(children, id, [...path, i]);
      if (found) return found;
    }
  }
  return null;
}

function elementAtPath(list: PageElement[], path: number[]): PageElement | undefined {
  let node: PageElement | undefined;
  let current = list;
  for (const index of path) {
    node = current[index];
    if (!node) return undefined;
    current = node.children || [];
  }
  return node;
}

function removeElementById(list: PageElement[], id: string): { list: PageElement[]; removed: PageElement | null } {
  let removed: PageElement | null = null;
  const next = list.reduce<PageElement[]>((acc, element) => {
    if (element.id === id) {
      removed = element;
      return acc;
    }
    if (element.children?.length) {
      const childResult = removeElementById(element.children, id);
      if (childResult.removed) {
        removed = childResult.removed;
        acc.push({ ...element, children: childResult.list });
        return acc;
      }
    }
    acc.push(element);
    return acc;
  }, []);
  return { list: removed ? next : list, removed };
}

function appendChildById(list: PageElement[], parentId: string, child: PageElement): PageElement[] {
  return list.map((element) => {
    if (element.id === parentId) {
      return { ...element, children: [...(element.children || []), child] };
    }
    if (element.children?.length) {
      return { ...element, children: appendChildById(element.children, parentId, child) };
    }
    return element;
  });
}

function insertAfterSibling(list: PageElement[], siblingId: string, element: PageElement): { list: PageElement[]; inserted: boolean } {
  const index = list.findIndex((item) => item.id === siblingId);
  if (index !== -1) {
    const copy = [...list];
    copy.splice(index + 1, 0, element);
    return { list: copy, inserted: true };
  }
  for (let i = 0; i < list.length; i++) {
    const children = list[i].children;
    if (!children?.length) continue;
    const result = insertAfterSibling(children, siblingId, element);
    if (result.inserted) {
      const copy = [...list];
      copy[i] = { ...list[i], children: result.list };
      return { list: copy, inserted: true };
    }
  }
  return { list, inserted: false };
}

export function reparentElement(list: PageElement[], id: string, direction: ReparentDirection): ReparentResult {
  const path = findElementPath(list, id);
  if (!path) return { elements: list, moved: false, reason: "not-found" };

  const element = elementAtPath(list, path);
  if (!element) return { elements: list, moved: false, reason: "not-found" };
  if (element.isLocked) return { elements: list, moved: false, reason: "locked" };

  if (direction === "into") {
    const parent = path.length > 1 ? elementAtPath(list, path.slice(0, -1)) : undefined;
    if (parent?.isLocked) return { elements: list, moved: false, reason: "locked" };
    const parentList = parent?.children || list;
    const index = path[path.length - 1];
    let target: PageElement | undefined;
    for (let i = index - 1; i >= 0; i--) {
      const candidate = parentList[i];
      if (candidate && candidate.id !== id && isNestableElement(candidate) && !candidate.isLocked) {
        target = candidate;
        break;
      }
    }
    if (!target) return { elements: list, moved: false, reason: "no-container" };

    const without = removeElementById(list, id);
    if (!without.removed) return { elements: list, moved: false, reason: "not-found" };
    return {
      elements: appendChildById(without.list, target.id, without.removed),
      moved: true,
      parentId: target.id,
    };
  }

  if (path.length === 1) return { elements: list, moved: false, reason: "top-level" };

  const parentPath = path.slice(0, -1);
  const parent = elementAtPath(list, parentPath);
  if (!parent) return { elements: list, moved: false, reason: "not-found" };
  if (parent.isLocked) return { elements: list, moved: false, reason: "locked" };

  const without = removeElementById(list, id);
  if (!without.removed) return { elements: list, moved: false, reason: "not-found" };
  const inserted = insertAfterSibling(without.list, parent.id, without.removed);
  if (!inserted.inserted) return { elements: list, moved: false, reason: "insert-failed" };

  const grandParent = parentPath.length > 1 ? elementAtPath(without.list, parentPath.slice(0, -1)) : undefined;
  return {
    elements: inserted.list,
    moved: true,
    parentId: grandParent?.id,
    fromParentId: parent.id,
  };
}

export function collectTopLevelSelected(list: PageElement[], selected: Set<string>, insideSelected = false, out: PageElement[] = []): PageElement[] {
  for (const element of list) {
    const isSelected = selected.has(element.id);
    if (isSelected && !insideSelected) out.push(element);
    if (element.children?.length) {
      collectTopLevelSelected(element.children, selected, insideSelected || isSelected, out);
    }
  }
  return out;
}

export function deleteElementsRecursive(list: PageElement[], ids: Set<string>): PageElement[] {
  return list
    .filter((element) => !ids.has(element.id))
    .map((element) => (element.children?.length ? { ...element, children: deleteElementsRecursive(element.children, ids) } : element));
}

export function duplicateElementsRecursive(list: PageElement[], ids: Set<string>, clones: PageElement[]): PageElement[] {
  const result: PageElement[] = [];
  for (const element of list) {
    if (ids.has(element.id)) {
      const clone = cloneWithNewIds(element);
      clones.push(clone);
      result.push(element, clone);
      continue;
    }
    result.push(element.children?.length ? { ...element, children: duplicateElementsRecursive(element.children, ids, clones) } : element);
  }
  return result;
}

export function moveElementsRecursive(list: PageElement[], ids: Set<string>, direction: "up" | "down"): PageElement[] {
  const next = list.map((element) =>
    element.children?.length ? { ...element, children: moveElementsRecursive(element.children, ids, direction) } : element,
  );
  if (direction === "up") {
    for (let index = 1; index < next.length; index++) {
      if (ids.has(next[index].id) && !ids.has(next[index - 1].id)) {
        [next[index - 1], next[index]] = [next[index], next[index - 1]];
      }
    }
  } else {
    for (let index = next.length - 2; index >= 0; index--) {
      if (ids.has(next[index].id) && !ids.has(next[index + 1].id)) {
        [next[index], next[index + 1]] = [next[index + 1], next[index]];
      }
    }
  }
  return next;
}

export function appendChildrenRecursive(list: PageElement[], parentId: string, children: PageElement[]): PageElement[] {
  return list.map((element) => {
    if (element.id === parentId) {
      return { ...element, children: [...(element.children || []), ...children] };
    }
    return element.children?.length ? { ...element, children: appendChildrenRecursive(element.children, parentId, children) } : element;
  });
}

export function collectAllIds(list: PageElement[], out: string[] = []): string[] {
  for (const element of list) {
    out.push(element.id);
    if (element.children?.length) collectAllIds(element.children, out);
  }
  return out;
}

export function normalizeImportedElements(input: unknown): PageElement[] {
  if (!Array.isArray(input)) return [];
  return input.map((item: any) => ({
    ...item,
    id: item?.id || `el-${generateId()}`,
    type: item?.type || "section",
    content: item?.content && typeof item.content === "object" ? item.content : {},
    style: getDefaultStyle({ ...(defaultStyles[item?.type] || {}), ...(item?.style || {}) }),
    children: Array.isArray(item?.children) ? normalizeImportedElements(item.children) : undefined,
  })) as PageElement[];
}
