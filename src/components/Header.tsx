import React from "react";
import { Gauge, LayoutTemplate, ListTree, Undo2, Redo2, Monitor, Tablet, Smartphone, Palette, FolderOpen, RefreshCw, History, FileJson } from "lucide-react";

interface HeaderProps {
  onSavePage: () => Promise<void>;
  isSaving: boolean;
  isTemplate?: boolean;
  templateType?: string;
  templateLabel?: string;
  onToggleStructure?: () => void;
  showStructure?: boolean;
  canUndo?: boolean;
  canRedo?: boolean;
  onUndo?: () => void;
  onRedo?: () => void;
  device?: "desktop" | "tablet" | "mobile";
  onDeviceChange?: (d: "desktop" | "tablet" | "mobile") => void;
  onToggleDesign?: () => void;
  showDesign?: boolean;
  onToggleTemplates?: () => void;
  showTemplates?: boolean;
  onToggleConditions?: () => void;
  showConditions?: boolean;
  autoSaveStatus?: "idle" | "saving" | "saved";
  onRegenerateCSS?: () => void;
  onRestore?: () => void;
  onImportJson?: () => void;
}

const TEMPLATE_COLORS: Record<string, string> = {
  header: "bg-indigo-100 text-indigo-700",
  footer: "bg-indigo-100 text-indigo-700",
  single: "bg-emerald-100 text-emerald-700",
  archive: "bg-amber-100 text-amber-700",
  "404": "bg-red-100 text-red-700",
};

export default function Header({ onSavePage, isSaving, isTemplate, templateType, templateLabel, onToggleStructure, showStructure, canUndo, canRedo, onUndo, onRedo, device, onDeviceChange, onToggleDesign, showDesign, onToggleTemplates, showTemplates, onToggleConditions, showConditions, autoSaveStatus, onRegenerateCSS, onRestore, onImportJson }: HeaderProps) {
  return (
    <header className="bg-white border-b border-slate-100 h-12 flex items-center justify-between px-3 shrink-0 relative z-10" id="velocita-header">
      <div className="flex items-center space-x-3">
        <div className="bg-slate-900 h-7 w-7 rounded flex items-center justify-center text-white">
          <Gauge className="w-3.5 h-3.5" strokeWidth={2.5} />
        </div>
        <div className="h-3 w-px bg-slate-200"></div>
        <span className="font-bold text-sm text-slate-800">Velocita</span>
        {isTemplate && templateType && (
          <>
            <div className="h-3 w-px bg-slate-200"></div>
            <span className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider ${TEMPLATE_COLORS[templateType] || "bg-slate-100 text-slate-600"}`}>
              <LayoutTemplate className="w-3 h-3" />
              <span>{templateLabel || templateType}</span>
            </span>
          </>
        )}
        <div className="flex items-center space-x-1 ml-1">
          <div className="flex items-center border border-slate-200 rounded overflow-hidden">
            {(["desktop", "tablet", "mobile"] as const).map((d) => {
              const Icon = d === "desktop" ? Monitor : d === "tablet" ? Tablet : Smartphone;
              return (
                <button key={d} onClick={() => onDeviceChange?.(d)}
                  className={`p-1.5 transition-colors cursor-pointer ${device === d ? "bg-slate-100 text-slate-800" : "text-slate-400 hover:text-slate-600 hover:bg-slate-50"}`}
                  title={d === "desktop" ? "Escritorio" : d === "tablet" ? "Tablet" : "Movil"}>
                  <Icon className="w-3.5 h-3.5" />
                </button>
              );
            })}
          </div>
        </div>
        <div className="flex items-center space-x-1">
          <button onClick={onUndo} disabled={!canUndo} className={`p-1.5 rounded transition-colors cursor-pointer ${canUndo ? "text-slate-500 hover:text-slate-700 hover:bg-slate-50" : "text-slate-200 cursor-not-allowed"}`} title="Deshacer (Ctrl+Z)"><Undo2 className="w-3.5 h-3.5" /></button>
          <button onClick={onRedo} disabled={!canRedo} className={`p-1.5 rounded transition-colors cursor-pointer ${canRedo ? "text-slate-500 hover:text-slate-700 hover:bg-slate-50" : "text-slate-200 cursor-not-allowed"}`} title="Rehacer (Ctrl+Y)"><Redo2 className="w-3.5 h-3.5" /></button>
        </div>
        <div className="h-3 w-px bg-slate-200"></div>
        <button onClick={onToggleStructure} className={`flex items-center space-x-1 px-2 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${showStructure ? "bg-indigo-100 text-indigo-700" : "text-slate-500 hover:text-slate-700 hover:bg-slate-50"}`}>
          <ListTree className="w-3.5 h-3.5" />
          <span>Estructura</span>
        </button>
        <button onClick={onToggleDesign} className={`flex items-center space-x-1 px-2 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${showDesign ? "bg-indigo-100 text-indigo-700" : "text-slate-500 hover:text-slate-700 hover:bg-slate-50"}`}>
          <Palette className="w-3.5 h-3.5" />
          <span>Diseno</span>
        </button>
        <button onClick={onToggleTemplates} className={`flex items-center space-x-1 px-2 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${showTemplates ? "bg-indigo-100 text-indigo-700" : "text-slate-500 hover:text-slate-700 hover:bg-slate-50"}`}>
          <FolderOpen className="w-3.5 h-3.5" />
          <span>Plantillas</span>
        </button>
        {onToggleConditions && (
          <button onClick={onToggleConditions} className={`flex items-center space-x-1 px-2 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${showConditions ? "bg-indigo-100 text-indigo-700" : "text-slate-500 hover:text-slate-700 hover:bg-slate-50"}`}>
            <LayoutTemplate className="w-3.5 h-3.5" />
            <span>Condiciones</span>
          </button>
        )}
        {onRestore && <button onClick={onRestore} className="flex items-center space-x-1 px-2 py-1 rounded text-xs font-medium text-amber-600 hover:bg-amber-50 transition-colors cursor-pointer" title="Restaurar backup"><History className="w-3.5 h-3.5" /><span>Restaurar</span></button>}
        {onImportJson && <button onClick={onImportJson} className="flex items-center space-x-1 px-2 py-1 rounded text-xs font-medium text-emerald-600 hover:bg-emerald-50 transition-colors cursor-pointer" title="Importar JSON"><FileJson className="w-3.5 h-3.5" /><span>Importar</span></button>}
      </div>

      <div className="flex items-center space-x-2">
        {autoSaveStatus === "saving" && <span className="text-[10px] text-slate-400">Guardando...</span>}
        {autoSaveStatus === "saved" && <span className="text-[10px] text-green-500">Guardado</span>}
        {onRegenerateCSS && <button onClick={onRegenerateCSS} className="p-1.5 rounded text-slate-400 hover:text-slate-600 hover:bg-slate-50 cursor-pointer" title="Regenerar CSS"><RefreshCw className="w-3.5 h-3.5" /></button>}
        <button
          onClick={onSavePage}
          disabled={isSaving}
          className={`font-medium px-3 py-1 rounded text-xs transition-all cursor-pointer ${
            isSaving 
              ? "bg-slate-100 text-slate-400 cursor-not-allowed" 
              : "bg-slate-900 hover:bg-slate-800 text-white"
          }`}
        >
          {isSaving ? "Publicando..." : "Publicar"}
        </button>
      </div>
    </header>
  );
}