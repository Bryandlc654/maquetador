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

function TreeItem({ element, depth, rootElements, selectedIds = [], query = "", onSelectElement, onDeleteElement, onMoveElementTo, onUpdateElement }: { key?: string; element: PageElement; depth: number; rootElements: PageElement[]; selectedIds?: string[]; query?: string; onSelectElement: (el: PageElement, multi?: boolean) => void; onDeleteElement: (id: string) => void; onMoveElementTo?: (elementId: string, targetParentId: string | undefined, insertIndex: number) => void; onUpdateElement?: (id: string, updated: Partial<PageElement>) => void }) {
  if (query && !elementMatchesQuery(element, query)) return null;
  const Icon = ICONS[element.type] || Type;
  const isSelected = selectedIds.includes(element.id);
  const handleClick = (event: React.MouseEvent) => {
    onSelectElement(element, event.ctrlKey || event.metaKey || event.shiftKey);
    const el = document.querySelector(`[data-el-id="${element.id}"]`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.classList.add("ring-2", "ring-indigo-400", "ring-offset-2", "rounded-lg");
      setTimeout(() => el.classList.remove("ring-2", "ring-indigo-400", "ring-offset-2", "rounded-lg"), 2000);
    }
  };
  const handleDragStart = (e: React.DragEvent) => {
    if (element.isLocked) {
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
    <div className={`group ${element.isHidden ? 'opacity-50' : ''}`} draggable={!element.isLocked} onDragStart={handleDragStart} onDragOver={handleDragOver} onDrop={handleDrop}>
      <div onClick={handleClick} className={`flex items-center space-x-2 px-3 py-1.5 text-xs rounded-lg cursor-pointer transition-colors select-none ${isSelected ? "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200" : "text-slate-600 hover:bg-indigo-50 hover:text-indigo-700"}`} style={{ paddingLeft: `${12 + depth * 16}px` }}>
        <div className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 ${isSelected ? "bg-emerald-100" : "bg-slate-100 group-hover:bg-indigo-100"}`}><Icon className={`w-3 h-3 ${isSelected ? "text-emerald-600" : "text-slate-500 group-hover:text-indigo-600"}`} /></div>
        <span className="font-medium truncate flex-1">{elementDisplayName(element)}</span>
        {element.isHidden && <span className="shrink-0 rounded bg-slate-200 px-1 text-[8px] font-bold uppercase text-slate-500">{__("Oculto")}</span>}
        {element.isLocked && <Lock className="w-3 h-3 shrink-0 text-amber-500" />}
        {isSelected && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" title={__("Seleccionado")} />}
        
        <div className="flex items-center space-x-1 opacity-0 group-hover:opacity-100 transition-opacity">
          {onUpdateElement && (
            <>
              <button onClick={(e) => { e.stopPropagation(); onUpdateElement(element.id, { isHidden: !element.isHidden }); }} className="p-0.5 rounded hover:bg-slate-200 text-slate-400 hover:text-slate-600 cursor-pointer">
                {element.isHidden ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
              </button>
              <button onClick={(e) => { e.stopPropagation(); onUpdateElement(element.id, { isLocked: !element.isLocked }); }} className="p-0.5 rounded hover:bg-slate-200 text-slate-400 hover:text-slate-600 cursor-pointer">
                {element.isLocked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
              </button>
            </>
          )}
          <button onClick={(e) => { e.stopPropagation(); if(!element.isLocked) onDeleteElement(element.id); }} className={`p-0.5 rounded ${element.isLocked ? 'opacity-30 cursor-not-allowed' : 'hover:bg-red-100 text-slate-400 hover:text-red-500 cursor-pointer'}`} disabled={element.isLocked}><Trash2 className="w-3 h-3" /></button>
        </div>
      </div>
      {element.children && element.children.length > 0 && (
        <div>{element.children.map((child) => <TreeItem key={child.id} element={child} depth={depth + 1} rootElements={rootElements} selectedIds={selectedIds} query={query} onSelectElement={onSelectElement} onDeleteElement={onDeleteElement} onMoveElementTo={onMoveElementTo} onUpdateElement={onUpdateElement} />)}</div>
      )}
    </div>
  );
}

export default function StructurePanel({ elements, onClose, onSelectElement, onDeleteElement, onMoveElementTo, onUpdateElement, selectedIds = [] }: Props) {
  const [pos, setPos] = useState({ x: 60, y: 60 });
  const [query, setQuery] = useState("");
  const dragRef = useRef<{ startX: number; startY: number; elX: number; elY: number } | null>(null);
  const normalizedQuery = query.trim().toLowerCase();
  const matchCount = useMemo(
    () => countMatchingElements(elements, normalizedQuery),
    [elements, normalizedQuery],
  );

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
            <GripHorizontal className="w-3.5 h-3.5 text-slate-400" />
            <span className="text-xs font-semibold text-slate-700">{__("Estructura")}</span>
            {selectedIds.length > 0 && (
              <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[9px] font-bold text-emerald-700">
                {selectedIds.length} sel.
              </span>
            )}
          </div>
          <button onClick={onClose} className="p-1 rounded hover:bg-slate-100 text-slate-400 hover:text-slate-600 cursor-pointer"><X className="w-3.5 h-3.5" /></button>
        </div>
        <div className="border-b border-slate-100 p-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={__("Buscar en la estructura...")}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-8 text-[11px] text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-600"
                title={__("Limpiar búsqueda")}
              >
                <X className="h-3 w-3" />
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
            <div className="flex-1 overflow-auto p-2 space-y-0.5">
              {elements.map((el) => (
                <TreeItem key={el.id} element={el} depth={0} rootElements={elements} selectedIds={selectedIds} query={normalizedQuery} onSelectElement={onSelectElement} onDeleteElement={onDeleteElement} onMoveElementTo={onMoveElementTo} onUpdateElement={onUpdateElement} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}