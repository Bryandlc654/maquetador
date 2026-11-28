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
