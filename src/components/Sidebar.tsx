import { memo, useCallback, useEffect, useRef, useState } from "react";
import { ElementType, PageElement } from "../types";
import { InspectorTab, SidebarMode } from "./sidebar/shared";
import { useSelectionStore } from "../store/selectionStore";
import { mergeLocalOverrides } from "../utils/styleBuilder";
import { SidebarHeader } from "./sidebar/SidebarHeader";
import { WidgetsPanel } from "./sidebar/WidgetsPanel";
import { ArrowDown, ArrowUp, ClipboardPaste, Copy, Layers, Trash2 } from "lucide-react";
import { InspectorPanel } from "./sidebar/InspectorPanel";
import { AIPanel } from "./sidebar/AIPanel";
import { __ } from "../i18n";

interface SidebarProps {
  onAddElement: (type: ElementType | string) => void;
  activeElement: PageElement | null;
  onUpdateElement: (id: string, updated: Partial<PageElement>) => void;
  onDeleteElement: (id: string) => void;
  onMoveElement: (id: string, direction: "up" | "down") => void;
  onDuplicateElement?: (id: string) => void;
  onGenerateAIBlock: (prompt: string, type: string) => void;
  isGeneratingAI: boolean;
  aiMessage?: string | null;
  onImportTemplate: (name: string) => void;
  onConfigurePopup?: () => void;
  onManageClasses?: () => void;
  onManageVariables?: () => void;
  onInsertComponent?: (componentId: string) => void;
  onInsertGlobal?: (globalId: string) => void;
  onEditComponent?: (componentId: string) => void;
  onUnlinkComponent?: (element: PageElement) => void;
  onSyncGlobal?: (globalId: string, element: PageElement) => Promise<boolean>;
  device?: "desktop" | "tablet" | "mobile";
  onDeleteSelection?: () => void;
  onDuplicateSelection?: () => void;
  onMoveSelection?: (direction: "up" | "down") => void;
  onCopySelection?: () => void;
  onPasteElements?: () => void;
  canPasteElements?: boolean;
  onOpenElementManager?: () => void;
}


function Sidebar({
  onAddElement,
  activeElement,
  onUpdateElement,
  onDeleteElement,
  onMoveElement,
  onDuplicateElement,
  onGenerateAIBlock,
  isGeneratingAI,
  aiMessage,
  onImportTemplate,
  onConfigurePopup,
  onManageClasses,
  onManageVariables,
  onInsertComponent,
  onInsertGlobal,
  onEditComponent,
  onUnlinkComponent,
  onSyncGlobal,
  device = "desktop",
  onDeleteSelection,
  onDuplicateSelection,
  onMoveSelection,
  onCopySelection,
  onPasteElements,
  canPasteElements,
  onOpenElementManager,
}: SidebarProps) {
  const [sidebarMode, setSidebarMode] = useState<SidebarMode>(
    activeElement ? "inspector" : "widgets"
  );
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>("content");
  const [expandedSections, setExpandedSections] = useState<
    Record<string, boolean>
  >({
    typography: true,
    colors: true,
    spacing: true,
    border: false,
    effects: false,
    layout: false,
  });
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiBlockType, setAiBlockType] = useState("hero");
  const [showTemplates, setShowTemplates] = useState(false);
  const selectedIds = useSelectionStore((s: any) => s.selectedIds);

  const toggleSection = (key: string) =>
    setExpandedSections((prev) => ({ ...prev, [key]: !prev[key] }));

  const updateStyle = useCallback(
    (partial: Partial<PageElement["style"]>) => {
      if (!activeElement) return;
      if (device !== "desktop") {
        const currentResponsive = activeElement.style.responsive || {};
        const deviceOverrides = currentResponsive[device] || {};
        onUpdateElement(activeElement.id, {
          style: { ...activeElement.style, responsive: { ...currentResponsive, [device]: { ...deviceOverrides, ...partial } } },
        });
      } else {
        const localOverrides = mergeLocalOverrides(activeElement.style, partial);
        onUpdateElement(activeElement.id, {
          style: { ...activeElement.style, ...partial, localOverrides },
        });
      }
    },
    [activeElement, onUpdateElement, device]
  );

  const updateContent = useCallback(
    (partial: Partial<PageElement["content"]>) => {
      if (!activeElement) return;
      onUpdateElement(activeElement.id, {
        content: { ...activeElement.content, ...partial },
      });
    },
    [activeElement, onUpdateElement]
  );

  // Only switch to inspector when element is first selected, not on every render.
  // Al insertar desde la librería mantenemos BLOQUES abierto para añadir varios
  // widgets seguidos; el usuario puede pulsar INSPECTOR o "Editar".
  const keepWidgetsOpenRef = useRef(false);
  const handleAddFromWidgets = useCallback(
    (type: ElementType | string) => {
      keepWidgetsOpenRef.current = true;
      onAddElement(type);
    },
    [onAddElement],
  );

  useEffect(() => {
    if (keepWidgetsOpenRef.current) {
      keepWidgetsOpenRef.current = false;
      return;
    }
    if (activeElement || selectedIds.length > 1) setSidebarMode("inspector");
    else setSidebarMode("widgets");
  }, [activeElement?.id, selectedIds.length]);

  return (
    <div className="velocita-sidebar w-80 bg-white border-r border-slate-200 flex flex-col h-full overflow-hidden">
      <SidebarHeader
        mode={sidebarMode}
        setMode={setSidebarMode}
        hasActive={!!activeElement}
      />

      <div
        id="velocita-sidebar-panel"
        role="tabpanel"
        aria-labelledby={`velocita-sidebar-tab-${sidebarMode}`}
        className="flex min-h-0 flex-1 flex-col overflow-hidden"
      >
      {sidebarMode === "widgets" && (
        <WidgetsPanel
          onAddElement={handleAddFromWidgets}
          selectedElement={activeElement}
          onOpenInspector={() => setSidebarMode("inspector")}
          showTemplates={showTemplates}
          setShowTemplates={setShowTemplates}
          onImportTemplate={onImportTemplate}
          onInsertComponent={onInsertComponent}
          onInsertGlobal={onInsertGlobal}
          onOpenElementManager={onOpenElementManager}
        />
      )}

      {sidebarMode === "inspector" && (() => {
        if (selectedIds && selectedIds.length > 1) {
          return (
            <div className="flex flex-col items-center justify-center p-6 text-center text-slate-500 h-full">
              <Layers className="w-12 h-12 mb-3 text-indigo-300" />
              <h3 className="text-sm font-semibold text-slate-700 mb-1">{__("Múltiples elementos")}</h3>
              <p className="text-xs mb-5">{selectedIds.length} elementos seleccionados</p>
              <div className="grid w-full max-w-[220px] grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onMoveSelection?.("up")}
                  className="flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-2 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
                >
                  <ArrowUp className="w-3.5 h-3.5" /> Subir
                </button>
                <button
                  type="button"
                  onClick={() => onMoveSelection?.("down")}
                  className="flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-2 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
                >
                  <ArrowDown className="w-3.5 h-3.5" /> Bajar
                </button>
                <button
                  type="button"
                  onClick={onDuplicateSelection}
                  className="flex items-center justify-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2 py-2 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100"
                >
                  <Copy className="w-3.5 h-3.5" /> Duplicar
                </button>
                <button
                  type="button"
                  onClick={onCopySelection}
                  className="flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-2 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
                >
                  <Copy className="w-3.5 h-3.5" /> Copiar
                </button>
                <button
                  type="button"
                  onClick={onPasteElements}
                  disabled={!canPasteElements}
                  className="flex items-center justify-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-2 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ClipboardPaste className="w-3.5 h-3.5" /> Pegar
                </button>
                <button
                  type="button"
                  onClick={onDeleteSelection}
                  className="flex items-center justify-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2 py-2 text-[11px] font-semibold text-red-700 hover:bg-red-100"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Eliminar
                </button>
              </div>
              <p className="text-[10px] mt-5 opacity-70">
                {__("Ctrl/Cmd+C copiar · Ctrl/Cmd+V pegar · Alt+↑/↓ mover · Supr eliminar")}
              </p>
            </div>
          );
        }

        if (activeElement) {
          return (
            <InspectorPanel
          element={activeElement}
          device={device}
          inspectorTab={inspectorTab}
          setInspectorTab={setInspectorTab}
          expandedSections={expandedSections}
          toggleSection={toggleSection}
          updateStyle={updateStyle}
          updateContent={updateContent}
          onUpdateElement={onUpdateElement}
          onDeleteElement={onDeleteElement}
          onMoveElement={onMoveElement}
          onDuplicateElement={onDuplicateElement}
          onConfigurePopup={onConfigurePopup}
          onManageClasses={onManageClasses}
          onManageVariables={onManageVariables}
          onEditComponent={onEditComponent}
          onUnlinkComponent={onUnlinkComponent}
          onSyncGlobal={onSyncGlobal}
        />
          );
        }
        return null;
      })()}

      {sidebarMode === "ai" && (
        <AIPanel
          prompt={aiPrompt}
          setPrompt={setAiPrompt}
          blockType={aiBlockType}
          setBlockType={setAiBlockType}
          onGenerate={onGenerateAIBlock}
          isGenerating={isGeneratingAI}
          message={aiMessage}
        />
      )}
      </div>
    </div>
  );
}

export default memo(Sidebar);
