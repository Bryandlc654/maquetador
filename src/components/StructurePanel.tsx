import React, { useState, useCallback, useRef, useEffect, useMemo } from "react";
import { Trash2, LayoutGrid, Type, Link2, Image as ImageIcon, BarChart3, List, Code, Video, Minus, MoveVertical, Box, Eye, EyeOff, Lock, Unlock, GripHorizontal, X, Search } from "lucide-react";
import { ElementType, PageElement } from "../types";
import { __ } from "../i18n";

const ICONS: Record<string, React.ElementType> = {
  [ElementType.SECTION]: LayoutGrid, [ElementType.HEADING]: Type, [ElementType.PARAGRAPH]: Type,
  [ElementType.BUTTON]: Link2, [ElementType.IMAGE]: ImageIcon, [ElementType.STAT_CARD]: BarChart3,
  [ElementType.POST_LIST]: List, [ElementType.HTML_BLOCK]: Code, [ElementType.SITE_LOGO]: ImageIcon,
  [ElementType.VIDEO]: Video, [ElementType.DIVIDER]: Minus, [ElementType.SPACER]: MoveVertical,
  [ElementType.ICON_BOX]: Box,
};

const LABELS: Record<string, string> = {
  [ElementType.SECTION]: "Seccion", [ElementType.HEADING]: "Encabezado", [ElementType.PARAGRAPH]: "Parrafo",
  [ElementType.BUTTON]: "Boton", [ElementType.IMAGE]: "Imagen", [ElementType.STAT_CARD]: "Estadistica",
  [ElementType.POST_LIST]: "Lista Posts", [ElementType.HTML_BLOCK]: "HTML", [ElementType.SITE_LOGO]: "Site Logo",
  [ElementType.VIDEO]: "Video", [ElementType.DIVIDER]: "Separador", [ElementType.SPACER]: "Espaciador",
  [ElementType.ICON_BOX]: "Icono + Texto",
};

interface Props {
  elements: PageElement[];
  onClose: () => void;
  onSelectElement: (el: PageElement, multi?: boolean) => void;
  onDeleteElement: (id: string) => void;
  onMoveElementTo?: (elementId: string, targetParentId: string | undefined, insertIndex: number) => void;
  onUpdateElement?: (id: string, updated: Partial<PageElement>) => void;
  selectedIds?: string[];
  readOnly?: boolean;
}

function findParentId(list: PageElement[], id: string): string | undefined {
  for (const el of list) { if (el.children?.some((c) => c.id === id)) return el.id; if (el.children) { const f = findParentId(el.children, id); if (f) return f; } }
  return undefined;
}

function findElementById(list: PageElement[], id: string): PageElement | undefined {
  for (const el of list) { if (el.id === id) return el; if (el.children) { const f = findElementById(el.children, id); if (f) return f; } }
  return undefined;
}

function elementSearchText(element: PageElement): string {
  const content = element.content || {};
  return [
    LABELS[element.type] || element.type,
    element.type,
    content.text,
    content.subtext,
    content.label,
    content.alt,
    element.id,
  ]
    .filter((value) => typeof value === "string" && value)
    .join(" ")
    .replace(/<[^>]*>/g, " ")
    .toLowerCase();
}

function elementMatchesQuery(element: PageElement, query: string): boolean {
  if (!query) return true;
  if (elementSearchText(element).includes(query)) return true;
  return (element.children || []).some((child) => elementMatchesQuery(child, query));
}

function elementDisplayName(element: PageElement): string {
  const base = LABELS[element.type] || element.type;
  const content = element.content || {};
  const snippet = String(content.text || content.label || content.subtext || content.alt || "")
    .replace(/<[^>]*>/g, " ")
    .trim()
    .slice(0, 34);
  return snippet ? `${base} · ${snippet}` : base;
}

function countMatchingElements(elements: PageElement[], query: string): number {
  if (!query) return 0;
  return elements.reduce((total, element) => {
    const own = elementSearchText(element).includes(query) ? 1 : 0;
    return total + own + countMatchingElements(element.children || [], query);
  }, 0);
}

interface FlatTreeItem {
  element: PageElement;
  depth: number;
  parentId?: string;
}

interface TreeItemProps {
  key?: string;
  element: PageElement;
  depth: number;
  rootElements: PageElement[];
  selectedIds: string[];
  query: string;
  collapsedIds: Set<string>;
  activeId: string | null;
  readOnly: boolean;
  itemRefs: React.MutableRefObject<Map<string, HTMLDivElement>>;
  onFocusItem: (id: string) => void;
  onSelectElement: (el: PageElement, multi?: boolean) => void;
  onDeleteElement: (id: string) => void;
  onMoveElementTo?: (elementId: string, targetParentId: string | undefined, insertIndex: number) => void;
  onUpdateElement?: (id: string, updated: Partial<PageElement>) => void;
}

function TreeItem({ element, depth, rootElements, selectedIds, query, collapsedIds, activeId, readOnly, itemRefs, onFocusItem, onSelectElement, onDeleteElement, onMoveElementTo, onUpdateElement }: TreeItemProps) {
  if (query && !elementMatchesQuery(element, query)) return null;
  const Icon = ICONS[element.type] || Type;
  const isSelected = selectedIds.includes(element.id);
  const isLocked = !!element.isLocked;
  const hasChildren = !!(element.children && element.children.length > 0);
  const hasVisibleChildren = hasChildren && (!query || (element.children || []).some((child) => elementMatchesQuery(child, query)));
  const isExpanded = query ? true : !collapsedIds.has(element.id);
  const stateLabel = [element.isHidden ? __("Oculto") : "", isLocked ? __("Bloqueado") : ""].filter(Boolean).join(", ");
  const itemLabel = stateLabel ? `${elementDisplayName(element)} (${stateLabel})` : elementDisplayName(element);
  const handleClick = (event: React.MouseEvent) => {
    itemRefs.current.get(element.id)?.focus({ preventScroll: true });
    onFocusItem(element.id);
    onSelectElement(element, event.ctrlKey || event.metaKey || event.shiftKey);
    const el = document.querySelector(`[data-el-id="${element.id}"]`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.classList.add("ring-2", "ring-indigo-400", "ring-offset-2", "rounded-lg");
      setTimeout(() => el.classList.remove("ring-2", "ring-indigo-400", "ring-offset-2", "rounded-lg"), 2000);
    }
  };
  const handleDragStart = (e: React.DragEvent) => {
    if (element.isLocked || readOnly) {
      e.preventDefault();
      return;
    }
    e.stopPropagation();
    e.dataTransfer.setData("text/plain", "tree-reorder:" + element.id);
    e.dataTransfer.effectAllowed = "move";
  };
  const handleDragOver = (e: React.DragEvent) => { e.preventDefault(); e.dataTransfer.dropEffect = "move"; };
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (readOnly) return;
    const data = e.dataTransfer.getData("text/plain");
    if (!data.startsWith("tree-reorder:") || !onMoveElementTo) return;
    const sourceId = data.replace("tree-reorder:", "");
    if (sourceId === element.id) return;
    
    // Determine if we drop inside (if container) or next to it
    const isContainer = element.type === ElementType.SECTION || element.type === ElementType.CONTAINER;
    if (isContainer && !element.isLocked) {
      onMoveElementTo(sourceId, element.id, element.children?.length || 0);
    } else if (!element.isLocked) {
      // Insert as a sibling of the target instead of ejecting to the root.
      const parentId = findParentId(rootElements, element.id);
      const parent = parentId ? findElementById(rootElements, parentId) : undefined;
      const siblings = parent?.children || rootElements;
      const index = siblings.findIndex((c) => c.id === element.id);
      onMoveElementTo(sourceId, parentId, index === -1 ? siblings.length : index + 1);
    }
  };
  return (
    <div
      ref={(node) => {
        if (node) itemRefs.current.set(element.id, node);
        else itemRefs.current.delete(element.id);
      }}
      role="treeitem"
      aria-level={depth + 1}
      aria-selected={isSelected}
      aria-expanded={hasVisibleChildren ? isExpanded : undefined}
      aria-disabled={isLocked || readOnly ? true : undefined}
      aria-label={itemLabel}
      data-treeitem-id={element.id}
      tabIndex={activeId === element.id ? 0 : -1}
      onFocus={(event) => { if (event.target === event.currentTarget) onFocusItem(element.id); }}
      className={`velocita-treeitem group ${element.isHidden ? 'opacity-50' : ''}`}
      draggable={!element.isLocked && !readOnly}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    >
      <div
        onClick={handleClick}
        className={`velocita-tree-row flex items-center space-x-2 px-3 py-1.5 text-xs rounded-lg cursor-pointer transition-colors select-none ${isSelected ? "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200" : "text-slate-600 hover:bg-indigo-50 hover:text-indigo-700"}`}
        style={{ paddingLeft: `${12 + depth * 16}px` }}
      >
        <div aria-hidden="true" className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 ${isSelected ? "bg-emerald-100" : "bg-slate-100 group-hover:bg-indigo-100"}`}><Icon className={`w-3 h-3 ${isSelected ? "text-emerald-600" : "text-slate-500 group-hover:text-indigo-600"}`} /></div>
        <span className="font-medium truncate flex-1">{elementDisplayName(element)}</span>
        {element.isHidden && <span aria-hidden="true" className="shrink-0 rounded bg-slate-200 px-1 text-[8px] font-bold uppercase text-slate-500">{__("Oculto")}</span>}
        {element.isLocked && <Lock aria-hidden="true" className="w-3 h-3 shrink-0 text-amber-500" />}
        {isSelected && <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" title={__("Seleccionado")} />}
        
        <div className="flex items-center space-x-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
          {onUpdateElement && (
            <>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); onUpdateElement(element.id, { isHidden: !element.isHidden }); }}
                className="shrink-0 rounded p-1.5 hover:bg-slate-200 text-slate-500 hover:text-slate-700 cursor-pointer"
                aria-label={element.isHidden ? __("Mostrar elemento") : __("Ocultar elemento")}
                title={element.isHidden ? __("Mostrar elemento") : __("Ocultar elemento")}
              >
                {element.isHidden ? <EyeOff aria-hidden="true" className="w-3 h-3" /> : <Eye aria-hidden="true" className="w-3 h-3" />}
              </button>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); onUpdateElement(element.id, { isLocked: !element.isLocked }); }}
                className="shrink-0 rounded p-1.5 hover:bg-slate-200 text-slate-500 hover:text-slate-700 cursor-pointer"
                aria-label={element.isLocked ? __("Desbloquear elemento") : __("Bloquear elemento")}
                title={element.isLocked ? __("Desbloquear elemento") : __("Bloquear elemento")}
              >
                {element.isLocked ? <Lock aria-hidden="true" className="w-3 h-3" /> : <Unlock aria-hidden="true" className="w-3 h-3" />}
              </button>
            </>
          )}
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); if (!element.isLocked && !readOnly) onDeleteElement(element.id); }}
            className={`shrink-0 rounded p-1.5 ${isLocked || readOnly ? 'opacity-30 cursor-not-allowed' : 'hover:bg-red-100 text-slate-500 hover:text-red-500 cursor-pointer'}`}
            disabled={isLocked || readOnly}
            aria-label={__("Eliminar elemento")}
            title={__("Eliminar elemento")}
          >
            <Trash2 aria-hidden="true" className="w-3 h-3" />
          </button>
        </div>
      </div>
      {hasVisibleChildren && isExpanded && element.children && (
        <div role="group">{element.children.map((child) => <TreeItem key={child.id} element={child} depth={depth + 1} rootElements={rootElements} selectedIds={selectedIds} query={query} collapsedIds={collapsedIds} activeId={activeId} readOnly={readOnly} itemRefs={itemRefs} onFocusItem={onFocusItem} onSelectElement={onSelectElement} onDeleteElement={onDeleteElement} onMoveElementTo={onMoveElementTo} onUpdateElement={onUpdateElement} />)}</div>
      )}
    </div>
  );
}

export default function StructurePanel({ elements, onClose, onSelectElement, onDeleteElement, onMoveElementTo, onUpdateElement, selectedIds = [], readOnly = false }: Props) {
  const [pos, setPos] = useState({ x: 60, y: 60 });
  const [query, setQuery] = useState("");
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(() => new Set());
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const dragRef = useRef<{ startX: number; startY: number; elX: number; elY: number } | null>(null);
  const itemRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const pendingFocusRef = useRef<string | null>(null);
  const normalizedQuery = query.trim().toLowerCase();
  const matchCount = useMemo(
    () => countMatchingElements(elements, normalizedQuery),
    [elements, normalizedQuery],
  );

  const flatNodes = useMemo<FlatTreeItem[]>(() => {
    const nodes: FlatTreeItem[] = [];
    const walk = (list: PageElement[], depth: number, parentId?: string) => {
      for (const element of list) {
        if (normalizedQuery && !elementMatchesQuery(element, normalizedQuery)) continue;
        nodes.push({ element, depth, parentId });
        const expanded = normalizedQuery ? true : !collapsedIds.has(element.id);
        if (expanded && element.children && element.children.length > 0) {
          walk(element.children, depth + 1, element.id);
        }
      }
    };
    walk(elements, 0);
    return nodes;
  }, [elements, normalizedQuery, collapsedIds]);

  // Roving tabindex: un solo nodo es tabulable; si el foco desaparece, el primero visible.
  const activeId = useMemo(() => {
    if (focusedId && flatNodes.some((node) => node.element.id === focusedId)) return focusedId;
    return flatNodes[0]?.element.id ?? null;
  }, [focusedId, flatNodes]);

  const focusNode = useCallback((id: string) => {
    setFocusedId(id);
    itemRefs.current.get(id)?.focus();
  }, []);

  // Tras eliminar el nodo enfocado, lleva el foco al siguiente/anterior visible.
  useEffect(() => {
    const pending = pendingFocusRef.current;
    if (!pending) return;
    pendingFocusRef.current = null;
    if (flatNodes.some((node) => node.element.id === pending)) focusNode(pending);
  }, [flatNodes, focusNode]);

  const handleTreeKeyDown = useCallback((event: React.KeyboardEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    const item = target.closest<HTMLElement>("[data-treeitem-id]");
    // Solo actúa cuando el foco está en la fila; los botones internos conservan su teclado.
    if (!item) return;
    if (event.target !== item) {
      // Dentro del árbol, Delete/Backspace no deben borrar la selección global del canvas.
      if (event.key === "Delete" || event.key === "Backspace") event.stopPropagation();
      return;
    }
    const id = item.dataset.treeitemId;
    if (!id) return;
    const index = flatNodes.findIndex((node) => node.element.id === id);
    if (index === -1) return;
    const treeKeys = ["ArrowDown", "ArrowUp", "ArrowRight", "ArrowLeft", "Home", "End", "Enter", " ", "Spacebar", "Delete", "Backspace"];
    if (!treeKeys.includes(event.key)) return;
    // Evita que los atajos globales del editor (p. ej. Delete de la selección) se sumen.
    event.stopPropagation();
    const current = flatNodes[index];
    const hasChildren = !!(current.element.children && current.element.children.length > 0);
    const isExpanded = normalizedQuery ? true : !collapsedIds.has(id);

    switch (event.key) {
      case "ArrowDown": {
        event.preventDefault();
        const next = flatNodes[index + 1];
        if (next) focusNode(next.element.id);
        break;
      }
      case "ArrowUp": {
        event.preventDefault();
        const previous = flatNodes[index - 1];
        if (previous) focusNode(previous.element.id);
        break;
      }
      case "ArrowRight": {
        event.preventDefault();
        if (!hasChildren) break;
        if (!isExpanded) {
          setCollapsedIds((previous) => {
            const next = new Set(previous);
            next.delete(id);
            return next;
          });
        } else {
          const child = flatNodes[index + 1];
          if (child && child.depth === current.depth + 1) focusNode(child.element.id);
        }
        break;
      }
      case "ArrowLeft": {
        event.preventDefault();
        if (hasChildren && isExpanded && !normalizedQuery) {
          setCollapsedIds((previous) => {
            const next = new Set(previous);
            next.add(id);
            return next;
          });
        } else if (current.parentId) {
          focusNode(current.parentId);
        }
        break;
      }
      case "Home": {
        event.preventDefault();
        const first = flatNodes[0];
        if (first) focusNode(first.element.id);
        break;
      }
      case "End": {
        event.preventDefault();
        const last = flatNodes[flatNodes.length - 1];
        if (last) focusNode(last.element.id);
        break;
      }
      case "Enter":
      case " ":
      case "Spacebar": {
        event.preventDefault();
        onSelectElement(current.element, event.ctrlKey || event.metaKey || event.shiftKey);
        break;
      }
      case "Delete":
      case "Backspace": {
        event.preventDefault();
        if (readOnly || current.element.isLocked) break;
        pendingFocusRef.current = flatNodes[index + 1]?.element.id ?? flatNodes[index - 1]?.element.id ?? null;
        onDeleteElement(id);
        break;
      }
    }
  }, [flatNodes, normalizedQuery, collapsedIds, focusNode, onSelectElement, onDeleteElement, readOnly]);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    dragRef.current = { startX: e.clientX, startY: e.clientY, elX: pos.x, elY: pos.y };
  }, [pos]);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!dragRef.current) return;
      setPos({ x: dragRef.current.elX + e.clientX - dragRef.current.startX, y: dragRef.current.elY + e.clientY - dragRef.current.startY });
    };
    const handleMouseUp = () => { dragRef.current = null; };
    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => { window.removeEventListener("mousemove", handleMouseMove); window.removeEventListener("mouseup", handleMouseUp); };
  }, []);

  return (
    <div className="fixed inset-0 z-30" style={{ pointerEvents: "none" }}>
      <div className="fixed inset-0 bg-black/10" onClick={onClose} style={{ pointerEvents: "auto" }} />
      <div
        className="absolute w-72 bg-white rounded-xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden"
        style={{ left: pos.x, top: pos.y, pointerEvents: "auto", maxHeight: "calc(100vh - 120px)" }}
      >
        <div onMouseDown={handleMouseDown} className="flex items-center justify-between px-3 h-10 border-b border-slate-100 shrink-0 cursor-grab active:cursor-grabbing select-none">
          <div className="flex items-center space-x-2">
            <GripHorizontal aria-hidden="true" className="w-3.5 h-3.5 text-slate-400" />
            <span className="text-xs font-semibold text-slate-700">{__("Estructura")}</span>
            {selectedIds.length > 0 && (
              <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[9px] font-bold text-emerald-700">
                {selectedIds.length} sel.
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-slate-100 text-slate-400 hover:text-slate-600 cursor-pointer"
            aria-label={__("Cerrar estructura")}
            title={__("Cerrar estructura")}
          >
            <X aria-hidden="true" className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="border-b border-slate-100 p-2">
          <div className="relative">
            <Search aria-hidden="true" className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={__("Buscar en la estructura...")}
              aria-label={__("Buscar en la estructura")}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-8 text-[11px] text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-600"
                aria-label={__("Limpiar búsqueda")}
                title={__("Limpiar búsqueda")}
              >
                <X aria-hidden="true" className="h-3 w-3" />
              </button>
            )}
          </div>
          {normalizedQuery && (
            <p className="mt-1.5 px-1 text-[9px] text-slate-400">
              {matchCount} coincidencia{matchCount === 1 ? "" : "s"}
            </p>
          )}
        </div>
        <div className="flex-1 overflow-y-auto py-2">
          {elements.length === 0 ? (
            <div className="text-xs text-slate-400 text-center py-8">{__("No hay elementos en la pagina")}</div>
          ) : normalizedQuery && matchCount === 0 ? (
            <div className="px-4 py-8 text-center">
              <Search className="mx-auto mb-2 h-5 w-5 text-slate-300" />
              <p className="text-[11px] font-semibold text-slate-600">{__("Sin coincidencias")}</p>
              <p className="mt-1 text-[9px] text-slate-400">{__("Prueba con otro texto o tipo de widget.")}</p>
            </div>
          ) : (
            <div
              role="tree"
              aria-label={__("Estructura de la pagina")}
              aria-multiselectable={true}
              onKeyDown={handleTreeKeyDown}
              className="velocita-structure-tree flex-1 overflow-auto p-2 space-y-0.5"
            >
              {elements.map((el) => (
                <TreeItem key={el.id} element={el} depth={0} rootElements={elements} selectedIds={selectedIds} query={normalizedQuery} collapsedIds={collapsedIds} activeId={activeId} readOnly={readOnly} itemRefs={itemRefs} onFocusItem={setFocusedId} onSelectElement={onSelectElement} onDeleteElement={onDeleteElement} onMoveElementTo={onMoveElementTo} onUpdateElement={onUpdateElement} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}