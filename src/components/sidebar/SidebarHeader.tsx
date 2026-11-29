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
    <div className="vbe-sidebar-tabs">
      <div
        className="vbe-tabs"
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
          className={`vbe-tab ${mode === "widgets" ? "is-active" : ""}`}
        >
          <LayoutGrid aria-hidden="true" className="w-3.5 h-3.5" />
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
          className={`vbe-tab ${mode === "inspector" && hasActive ? "is-active" : ""} ${!hasActive ? "is-disabled" : ""}`}
        >
          <SlidersHorizontal aria-hidden="true" className="w-3.5 h-3.5" />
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
          className={`vbe-tab ${mode === "ai" ? "is-active" : ""}`}
        >
          <Wand2 aria-hidden="true" className="w-3.5 h-3.5" />
          {__("IA")}
        </button>
      </div>
    </div>
  );
}
