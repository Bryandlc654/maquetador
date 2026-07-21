import React, { useState, useCallback, useRef, useEffect } from "react";
import { Trash2, LayoutGrid, Type, Link2, Image, BarChart3, List, Code, Video, Minus, MoveVertical, Box, GripHorizontal, X } from "lucide-react";
import { ElementType, PageElement } from "../types";

const ICONS: Record<string, React.ElementType> = {
  [ElementType.SECTION]: LayoutGrid, [ElementType.HEADING]: Type, [ElementType.PARAGRAPH]: Type,
  [ElementType.BUTTON]: Link2, [ElementType.IMAGE]: Image, [ElementType.STAT_CARD]: BarChart3,
  [ElementType.POST_LIST]: List, [ElementType.HTML_BLOCK]: Code, [ElementType.SITE_LOGO]: Image,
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
  onSelectElement: (el: PageElement) => void;
  onDeleteElement: (id: string) => void;
  onMoveElementTo?: (elementId: string, targetParentId: string | undefined, insertIndex: number) => void;
}

function findParentId(list: PageElement[], id: string): string | undefined {
  for (const el of list) { if (el.children?.some((c) => c.id === id)) return el.id; if (el.children) { const f = findParentId(el.children, id); if (f) return f; } }
  return undefined;
}

function TreeItem({ element, depth, onSelectElement, onDeleteElement, onMoveElementTo }: { key?: string; element: PageElement; depth: number; onSelectElement: (el: PageElement) => void; onDeleteElement: (id: string) => void; onMoveElementTo?: (elementId: string, targetParentId: string | undefined, insertIndex: number) => void }) {
  const Icon = ICONS[element.type] || Type;
  const handleClick = () => {
    onSelectElement(element);
    const el = document.querySelector(`[data-el-id="${element.id}"]`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.classList.add("ring-2", "ring-indigo-400", "ring-offset-2", "rounded-lg");
      setTimeout(() => el.classList.remove("ring-2", "ring-indigo-400", "ring-offset-2", "rounded-lg"), 2000);
    }
  };
  const handleDragStart = (e: React.DragEvent) => {
    e.dataTransfer.setData("text/plain", "tree-reorder:" + element.id);
    e.dataTransfer.effectAllowed = "move";
  };
  const handleDragOver = (e: React.DragEvent) => { e.preventDefault(); e.dataTransfer.dropEffect = "move"; };
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const data = e.dataTransfer.getData("text/plain");
    if (!data.startsWith("tree-reorder:") || !onMoveElementTo) return;
    const sourceId = data.replace("tree-reorder:", "");
    if (sourceId === element.id) return;
    const parentId = findParentId([element], sourceId);
    onMoveElementTo(sourceId, parentId || undefined, 0);
  };
  return (
    <div className="group" draggable onDragStart={handleDragStart} onDragOver={handleDragOver} onDrop={handleDrop}>
      <div onClick={handleClick} className="flex items-center space-x-2 px-3 py-1.5 text-xs text-slate-600 hover:bg-indigo-50 hover:text-indigo-700 rounded-lg cursor-pointer transition-colors select-none" style={{ paddingLeft: `${12 + depth * 16}px` }}>
        <div className="w-5 h-5 rounded-md bg-slate-100 group-hover:bg-indigo-100 flex items-center justify-center shrink-0"><Icon className="w-3 h-3 text-slate-500 group-hover:text-indigo-600" /></div>
        <span className="font-medium truncate">{LABELS[element.type] || element.type}</span>
        <button onClick={(e) => { e.stopPropagation(); onDeleteElement(element.id); }} className="ml-auto opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-red-100 text-slate-400 hover:text-red-500 transition-all cursor-pointer"><Trash2 className="w-3 h-3" /></button>
      </div>
      {element.children && element.children.length > 0 && (
        <div>{element.children.map((child) => <TreeItem key={child.id} element={child} depth={depth + 1} onSelectElement={onSelectElement} onDeleteElement={onDeleteElement} onMoveElementTo={onMoveElementTo} />)}</div>
      )}
    </div>
  );
}

export default function StructurePanel({ elements, onClose, onSelectElement, onDeleteElement, onMoveElementTo }: Props) {
  const [pos, setPos] = useState({ x: 60, y: 60 });
  const dragRef = useRef<{ startX: number; startY: number; elX: number; elY: number } | null>(null);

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
            <span className="text-xs font-semibold text-slate-700">Estructura</span>
          </div>
          <button onClick={onClose} className="p-1 rounded hover:bg-slate-100 text-slate-400 hover:text-slate-600 cursor-pointer"><X className="w-3.5 h-3.5" /></button>
        </div>
        <div className="flex-1 overflow-y-auto py-2">
          {elements.length === 0 ? (
            <div className="text-xs text-slate-400 text-center py-8">No hay elementos en la pagina</div>
          ) : (
            <div className="space-y-0.5">{elements.map((el) => <TreeItem key={el.id} element={el} depth={0} onSelectElement={onSelectElement} onDeleteElement={onDeleteElement} onMoveElementTo={onMoveElementTo} />)}</div>
          )}
        </div>
      </div>
    </div>
  );
}