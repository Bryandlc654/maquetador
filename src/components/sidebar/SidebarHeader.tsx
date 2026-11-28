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
  return (
    <div className="border-b border-slate-200 bg-slate-50">
      <div className="flex">
        <button
          onClick={() => setMode("widgets")}
          className={`flex-1 py-2.5 text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer ${
            mode === "widgets"
              ? "text-indigo-600 border-b-2 border-indigo-600 bg-white"
              : "text-slate-500 hover:text-slate-700"
          }`}
        >
          <LayoutGrid className="w-3.5 h-3.5 inline mr-1" />
          {__("Bloques")}
        </button>
        <button
          onClick={() => hasActive && setMode("inspector")}
          className={`flex-1 py-2.5 text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer ${
            !hasActive ? "text-slate-300 cursor-not-allowed" : mode === "inspector"
              ? "text-indigo-600 border-b-2 border-indigo-600 bg-white"
              : "text-slate-500 hover:text-slate-700"
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5 inline mr-1" />
          {__("Inspector")}
        </button>
        <button
          onClick={() => setMode("ai")}
          className={`flex-1 py-2.5 text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer ${
            mode === "ai"
              ? "text-indigo-600 border-b-2 border-indigo-600 bg-white"
              : "text-slate-500 hover:text-slate-700"
          }`}
        >
          <Wand2 className="w-3.5 h-3.5 inline mr-1" />
          {__("IA")}
        </button>
      </div>
    </div>
  );
}
