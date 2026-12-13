import type { PageElement } from "../../types";

/**
 * Operaciones de árbol usadas por el editor (App.tsx).
 *
 * Se movieron aquí, sin cambios de comportamiento, para que el componente
 * principal no cargue con la recursión de búsqueda/inserción y para poder
 * probarlas como funciones puras.
 */

export function findElementById(list: PageElement[], id: string): PageElement | undefined {
  for (const el of list) {
    if (el.id === id) return el;
    if (el.children) {
      const found = findElementById(el.children, id);
      if (found) return found;
    }
  }
  return undefined;
}

export function findParentId(list: PageElement[], id: string): string | undefined {
  for (const el of list) {
    if (el.children?.some((c) => c.id === id)) return el.id;
    if (el.children) {
      const found = findParentId(el.children, id);
      if (found) return found;
    }
  }
  return undefined;
}

export function findElementLocation(
  list: PageElement[],
  id: string,
  parentId?: string,
): { parentId: string | null; index: number } | null {
  const index = list.findIndex((el) => el.id === id);
  if (index !== -1) return { parentId: parentId ?? null, index };
  for (const el of list) {
    if (el.children) {
      const found = findElementLocation(el.children, id, el.id);
      if (found) return found;
    }
  }
  return null;
}

export interface InsertElementTarget {
  parentId?: string;
  index?: number;
}

/** Inserta `element` en la raíz o dentro de `parentId`, respetando `index`. */
export function insertElementAt(
  list: PageElement[],
  element: PageElement,
  target: InsertElementTarget = {},
): PageElement[] {
  const { parentId, index } = target;
  if (parentId) {
    return list.map((el) => {
      if (el.id === parentId) {
        const children = el.children || [];
        const at = index !== undefined ? Math.min(index, children.length) : children.length;
        return { ...el, children: [...children.slice(0, at), element, ...children.slice(at)] };
      }
      if (el.children) {
        return { ...el, children: insertElementAt(el.children, element, target) };
      }
      return el;
    });
  }
  const at = index !== undefined ? Math.min(index, list.length) : list.length;
  return [...list.slice(0, at), element, ...list.slice(at)];
}

/** Mueve un elemento hermano arriba/abajo dentro de su propio contenedor. */
export function moveElementWithinList(
  list: PageElement[],
  id: string,
  direction: "up" | "down",
): PageElement[] {
  const moveRecursive = (items: PageElement[]): { list: PageElement[]; moved: boolean } => {
    const idx = items.findIndex((el) => el.id === id);
    if (idx !== -1) {
      const copy = [...items];
      if (direction === "up" && idx > 0) {
        [copy[idx], copy[idx - 1]] = [copy[idx - 1], copy[idx]];
        return { list: copy, moved: true };
      } else if (direction === "down" && idx < copy.length - 1) {
        [copy[idx], copy[idx + 1]] = [copy[idx + 1], copy[idx]];
        return { list: copy, moved: true };
      }
      return { list: items, moved: false };
    }
    let moved = false;
    const updated = items.map((el) => {
      if (el.children && !moved) {
        const res = moveRecursive(el.children);
        if (res.moved) {
          moved = true;
          return { ...el, children: res.list };
        }
      }
      return el;
    });
    return { list: updated, moved };
  };
  return moveRecursive(list).list;
}

export interface MoveElementToResult {
  elements: PageElement[];
  moved: boolean;
  source: PageElement | null;
}

/**
 * Extrae un elemento y lo reinserta en `targetParentId`/`insertIndex`.
 * Nunca permite mover un elemento dentro de sí mismo ni de un descendiente,
 * ni dejar el árbol vacío (protección contra pérdida de datos).
 */
export function moveElementTo(
  list: PageElement[],
  elementId: string,
  targetParentId: string | undefined,
  insertIndex: number,
): MoveElementToResult {
  const source = findElementById(list, elementId);
  if (!source) return { elements: list, moved: false, source: null };
  if (targetParentId === elementId) return { elements: list, moved: false, source };
  if (targetParentId && findElementById(source.children || [], targetParentId)) {
    return { elements: list, moved: false, source };
  }

  const sourceLocation = findElementLocation(list, elementId);
  if (!sourceLocation) return { elements: list, moved: false, source };

  // Al reordenar dentro del mismo padre el índice se calculó antes de extraer:
  // se corrige cuando el elemento estaba antes del punto de destino.
  const sameParent = (sourceLocation.parentId || undefined) === (targetParentId || undefined);
  const adjustedIndex = sameParent && sourceLocation.index < insertIndex
    ? Math.max(0, insertIndex - 1)
    : insertIndex;

  let extracted: PageElement | null = null;

  const extract = (items: PageElement[]): PageElement[] =>
    items.reduce((acc: PageElement[], el) => {
      if (el.id === elementId) {
        extracted = el;
        return acc;
      }
      if (el.children) {
        acc.push({ ...el, children: extract(el.children) });
      } else {
        acc.push(el);
      }
      return acc;
    }, [] as PageElement[]);

  const insert = (items: PageElement[]): PageElement[] => {
    if (targetParentId) {
      return items.map((el) => {
        if (el.id === targetParentId) {
          const children = el.children || [];
          const at = Math.min(adjustedIndex, children.length);
          return { ...el, children: [...children.slice(0, at), extracted!, ...children.slice(at)] };
        }
        if (el.children) return { ...el, children: insert(el.children) };
        return el;
      });
    }
    const at = Math.min(adjustedIndex, items.length);
    return [...items.slice(0, at), extracted!, ...items.slice(at)];
  };

  const remaining = extract(list);
  if (!extracted) return { elements: list, moved: false, source };
  const result = insert(remaining);
  // Seguridad: nunca permitir un movimiento que deje el árbol vacío.
  if (result.length === 0 && list.length > 0) {
    console.error("[Velocity] handleMoveElementTo prevented data loss");
    return { elements: list, moved: false, source };
  }
  return { elements: result, moved: true, source };
}
