import { SidebarMode } from "./shared";
import { LayoutGrid, SlidersHorizontal, Wand2 } from "lucide-react";
import { __ } from "../../i18n";

export function SidebarHeader({
  mode,
  setMode,
  hasActive,
}: {
  mode: SidebarMode;
  setMode: (m: SidebarMode) => void;
  hasActive: boolean;
}) {
  const tabModes: SidebarMode[] = hasActive ? ["widgets", "inspector", "ai"] : ["widgets", "ai"];
  return (
    <div className="border-b border-slate-200 bg-slate-50">
      <div
        className="flex"
        role="tablist"
        aria-label={__("Modo de la barra lateral")}
        onKeyDown={(event) => {
          const targetId = (event.target as HTMLElement | null)?.id || "";
          const focusedMode = tabModes.find((tabMode) => targetId === `velocita-sidebar-tab-${tabMode}`) || mode;
          const index = tabModes.indexOf(focusedMode);
          if (index === -1) return;
          let next = index;
          if (event.key === "ArrowRight" || event.key === "ArrowDown") next = (index + 1) % tabModes.length;
          else if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = (index - 1 + tabModes.length) % tabModes.length;
          else if (event.key === "Home") next = 0;
          else if (event.key === "End") next = tabModes.length - 1;
          else return;
          event.preventDefault();
          const nextMode = tabModes[next];
          setMode(nextMode);
          document.getElementById(`velocita-sidebar-tab-${nextMode}`)?.focus();
        }}
      >
        <button
          id="velocita-sidebar-tab-widgets"
          type="button"
          role="tab"
          aria-selected={mode === "widgets"}
          aria-controls="velocita-sidebar-panel"
          tabIndex={mode === "widgets" ? 0 : -1}
          onClick={() => setMode("widgets")}
          className={`flex-1 py-2.5 text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer ${
            mode === "widgets"
              ? "text-indigo-600 border-b-2 border-indigo-600 bg-white"
              : "text-slate-600 hover:text-slate-800"
          }`}
        >
          <LayoutGrid aria-hidden="true" className="w-3.5 h-3.5 inline mr-1" />
          {__("Bloques")}
        </button>
        <button
          id="velocita-sidebar-tab-inspector"
          type="button"
          role="tab"
          aria-selected={mode === "inspector"}
          aria-controls="velocita-sidebar-panel"
          aria-disabled={!hasActive}
          tabIndex={mode === "inspector" ? 0 : -1}
          onClick={() => hasActive && setMode("inspector")}
          title={!hasActive ? __("Selecciona un elemento para editar") : undefined}
          className={`flex-1 py-2.5 text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer ${
            !hasActive ? "text-slate-400 cursor-not-allowed" : mode === "inspector"
              ? "text-indigo-600 border-b-2 border-indigo-600 bg-white"
              : "text-slate-600 hover:text-slate-800"
          }`}
        >
          <SlidersHorizontal aria-hidden="true" className="w-3.5 h-3.5 inline mr-1" />
          {__("Inspector")}
        </button>
        <button
          id="velocita-sidebar-tab-ai"
          type="button"
          role="tab"
          aria-selected={mode === "ai"}
          aria-controls="velocita-sidebar-panel"
          tabIndex={mode === "ai" ? 0 : -1}
          onClick={() => setMode("ai")}
          className={`flex-1 py-2.5 text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer ${
            mode === "ai"
              ? "text-indigo-600 border-b-2 border-indigo-600 bg-white"
              : "text-slate-600 hover:text-slate-800"
          }`}
        >
          <Wand2 aria-hidden="true" className="w-3.5 h-3.5 inline mr-1" />
          {__("IA")}
        </button>
      </div>
    </div>
  );
}
