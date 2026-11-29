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
    <div className="velocita-sidebar vbe-sidebar">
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
            <div className="flex h-full flex-col items-center justify-center gap-1 p-6 text-center">
              <Layers aria-hidden="true" className="mb-2 h-10 w-10 text-[color:var(--vbe-muted-2)]" />
              <h3 className="vbe-empty-title">{__("Múltiples elementos")}</h3>
              <p className="vbe-empty-text">{selectedIds.length} elementos seleccionados</p>
              <div className="mt-4 grid w-full max-w-[220px] grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onMoveSelection?.("up")}
                  className="vbe-btn vbe-btn-sm"
                >
                  <ArrowUp aria-hidden="true" className="w-3.5 h-3.5" /> Subir
                </button>
                <button
                  type="button"
                  onClick={() => onMoveSelection?.("down")}
                  className="vbe-btn vbe-btn-sm"
                >
                  <ArrowDown aria-hidden="true" className="w-3.5 h-3.5" /> Bajar
                </button>
                <button
                  type="button"
                  onClick={onDuplicateSelection}
                  className="vbe-btn vbe-btn-sm"
                >
                  <Copy aria-hidden="true" className="w-3.5 h-3.5" /> Duplicar
                </button>
                <button
                  type="button"
                  onClick={onCopySelection}
                  className="vbe-btn vbe-btn-sm"
                >
                  <Copy aria-hidden="true" className="w-3.5 h-3.5" /> Copiar
                </button>
                <button
                  type="button"
                  onClick={onPasteElements}
                  disabled={!canPasteElements}
                  className="vbe-btn vbe-btn-sm"
                >
                  <ClipboardPaste aria-hidden="true" className="w-3.5 h-3.5" /> Pegar
                </button>
                <button
                  type="button"
                  onClick={onDeleteSelection}
                  className="vbe-btn vbe-btn-sm vbe-btn-danger"
                >
                  <Trash2 aria-hidden="true" className="w-3.5 h-3.5" /> Eliminar
                </button>
              </div>
              <p className="vbe-help mt-4">
                {__("Ctrl/Cmd+C copiar · Ctrl/Cmd+V pegar · Alt+↑/↓ mover · Ctrl+Mayús+←/→ mover dentro/fuera de un contenedor · Supr eliminar")}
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
