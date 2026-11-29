import { PageElement } from "../../types";
import { InspectorTab } from "./shared";
import { ArrowDown, ArrowUp, Copy, Trash2 } from "lucide-react";
import { generateId } from "../../data";
import { ContentTab } from "./ContentTab";
import { StyleTab } from "./StyleTab";
import { AdvancedTab } from "./AdvancedTab";
import { InteractionsPanel } from "../inspector/InteractionsPanel";
import { __ } from "../../i18n";

export function InspectorPanel({
  element,
  device,
  inspectorTab,
  setInspectorTab,
  expandedSections,
  toggleSection,
  updateStyle,
  updateContent,
  onUpdateElement,
  onDeleteElement,
  onMoveElement,
  onDuplicateElement,
  onConfigurePopup,
  onManageClasses,
  onManageVariables,
  onEditComponent,
  onUnlinkComponent,
  onSyncGlobal,
}: {
  element: PageElement;
  device: "desktop" | "tablet" | "mobile";
  inspectorTab: InspectorTab;
  setInspectorTab: (t: InspectorTab) => void;
  expandedSections: Record<string, boolean>;
  toggleSection: (key: string) => void;
  updateStyle: (partial: Partial<PageElement["style"]>) => void;
  updateContent: (partial: Partial<PageElement["content"]>) => void;
  onUpdateElement: (id: string, updated: Partial<PageElement>) => void;
  onDeleteElement: (id: string) => void;
  onMoveElement: (id: string, direction: "up" | "down") => void;
  onDuplicateElement?: (id: string) => void;
  onConfigurePopup?: () => void;
  onManageClasses?: () => void;
  onManageVariables?: () => void;
  onEditComponent?: (componentId: string) => void;
  onUnlinkComponent?: (element: PageElement) => void;
  onSyncGlobal?: (globalId: string, element: PageElement) => Promise<boolean>;
}) {
  // Show (and edit) the values that apply to the device currently being
  // previewed. Base styles remain untouched on desktop.
  const responsiveStyle = device !== "desktop" ? (element.style.responsive?.[device] || {}) : {};
  const displayElement: PageElement = device !== "desktop"
    ? { ...element, style: { ...element.style, ...responsiveStyle } }
    : element;
  const canAdvanced =
    typeof window === "undefined" ||
    (window as any).velocita_wp_config?.advanced_can_edit !== false;
  const canEditCode =
    typeof window === "undefined" ||
    (window as any).velocita_wp_config?.code_can_edit !== false;
  const inspectorTabs: InspectorTab[] = canAdvanced
    ? ["content", "style", "advanced", "interactions"]
    : ["content", "style", "interactions"];

  return (
    <div className="velocita-inspector flex-1 flex flex-col overflow-hidden">
      <div className="border-b border-slate-200 bg-slate-50">
        <div className="flex items-center justify-between px-3 py-2">
          <div className="flex items-center space-x-2">
            <div className="w-6 h-6 rounded-md bg-indigo-100 flex items-center justify-center">
              <span className="text-[9px] font-bold text-indigo-600">
                {element.type.charAt(0).toUpperCase()}
              </span>
            </div>
            <div>
              <span className="text-[11px] font-bold text-slate-700 block">
                {element.type.replace(/_/g, " ").replace(/\b\w/g, (c) =>
                  c.toUpperCase()
                )}
              </span>
              <span className="text-[8px] text-slate-600 font-mono">
                {element.id.substring(0, 12)}
              </span>
            </div>
          </div>
          <div className="flex items-center space-x-0.5">
            <button
              type="button"
              onClick={() => { if (!element.isLocked) onMoveElement(element.id, "up"); }}
              className="p-1 rounded hover:bg-slate-200 text-slate-500 cursor-pointer"
              aria-label={__("Mover arriba")}
              title={__("Mover arriba")}
            >
              <ArrowUp aria-hidden="true" className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => { if (!element.isLocked) onMoveElement(element.id, "down"); }}
              className="p-1 rounded hover:bg-slate-200 text-slate-500 cursor-pointer"
              aria-label={__("Mover abajo")}
              title={__("Mover abajo")}
            >
              <ArrowDown aria-hidden="true" className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (onDuplicateElement) {
                  onDuplicateElement(element.id);
                  return;
                }
                const clone = JSON.parse(JSON.stringify(element));
                clone.id = `el-${generateId()}`;
                onUpdateElement(element.id, {
                  children: [...(element.children || []), clone],
                });
              }}
              className="p-1 rounded hover:bg-slate-200 text-slate-500 cursor-pointer"
              aria-label={__("Duplicar")}
              title={__("Duplicar")}
            >
              <Copy aria-hidden="true" className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => { if (!element.isLocked) onDeleteElement(element.id); }}
              className="p-1 rounded hover:bg-red-100 text-red-500 cursor-pointer"
              aria-label={__("Eliminar")}
              title={__("Eliminar")}
            >
              <Trash2 aria-hidden="true" className="w-3 h-3" />
            </button>
          </div>
        </div>
        <div
          className="flex px-3"
          role="tablist"
          aria-label={__("Pestañas del inspector")}
          onKeyDown={(event) => {
            const targetId = (event.target as HTMLElement | null)?.id || "";
            const focusedTab = inspectorTabs.find((tab) => targetId === `velocita-inspector-tab-${tab}`) || inspectorTab;
            const index = inspectorTabs.indexOf(focusedTab);
            if (index === -1) return;
            let next = index;
            if (event.key === "ArrowRight" || event.key === "ArrowDown") next = (index + 1) % inspectorTabs.length;
            else if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = (index - 1 + inspectorTabs.length) % inspectorTabs.length;
            else if (event.key === "Home") next = 0;
            else if (event.key === "End") next = inspectorTabs.length - 1;
            else return;
            event.preventDefault();
            const tab = inspectorTabs[next];
            setInspectorTab(tab);
            document.getElementById(`velocita-inspector-tab-${tab}`)?.focus();
          }}
        >
          {inspectorTabs.map((tab) => {
            const label = tab === "content"
              ? "Contenido"
              : tab === "style"
                ? "Estilo"
                : tab === "advanced"
                  ? "Avanzado"
                  : "Acciones";
            return (
              <button
                key={tab}
                id={`velocita-inspector-tab-${tab}`}
                type="button"
                role="tab"
                aria-selected={inspectorTab === tab}
                aria-controls="velocita-inspector-panel"
                tabIndex={inspectorTab === tab ? 0 : -1}
                onClick={() => setInspectorTab(tab)}
                className={`flex-1 py-2 text-[9px] font-bold uppercase tracking-wider transition-colors border-b-2 cursor-pointer ${
                  inspectorTab === tab
                    ? "text-indigo-600 border-indigo-600"
                    : "text-slate-600 border-transparent hover:text-slate-800"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      <div
        id="velocita-inspector-panel"
        role="tabpanel"
        aria-labelledby={`velocita-inspector-tab-${inspectorTab}`}
        className="flex-1 overflow-y-auto p-3 space-y-3"
      >
        {inspectorTab === "content" && (
          <ContentTab element={displayElement} updateContent={updateContent} updateStyle={updateStyle} onConfigurePopup={onConfigurePopup} />
        )}
        {inspectorTab === "style" && (
          <StyleTab
            element={displayElement}
            updateStyle={updateStyle}
            expandedSections={expandedSections}
            toggleSection={toggleSection}
            onManageVariables={onManageVariables}
          />
        )}
        {inspectorTab === "advanced" && canAdvanced && (
          <AdvancedTab
            element={element}
            updateStyle={updateStyle}
            onUpdateElement={onUpdateElement}
            onManageClasses={onManageClasses}
            onEditComponent={onEditComponent}
            onUnlinkComponent={onUnlinkComponent}
            onSyncGlobal={onSyncGlobal}
            canEditCode={canEditCode}
          />
        )}
        {inspectorTab === "interactions" && (
          <InteractionsPanel
            element={element}
            onUpdateElement={onUpdateElement}
          />
        )}
      </div>
    </div>
  );
}
