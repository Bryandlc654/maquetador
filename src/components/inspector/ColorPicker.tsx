import React, { useState, useRef, useCallback, useEffect } from "react";
import { ChevronDown, Check, Plus } from "lucide-react";
import { COLOR_PRESETS } from "../../utils/styleBuilder";
import { useGlobalColors } from "./GlobalDesignPanel";

interface Props {
  value: string;
  onChange: (value: string) => void;
  label?: string;
}

export default function ColorPicker({ value, onChange, label }: Props) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const { globalColors, addGlobalColor } = useGlobalColors();

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const displayColor = !value || value === "transparent" ? "transparent" : value;

  return (
    <div className="relative" ref={ref}>
      {label && <span className="text-[9px] text-slate-400 font-medium block mb-0.5">{label}</span>}
      <button ref={btnRef} onClick={() => setOpen(!open)}
        className="w-full flex items-center space-x-1.5 bg-slate-50 border border-slate-200 rounded-md px-2 py-1.5 hover:border-indigo-300 transition-colors cursor-pointer">
        <div className="w-5 h-5 rounded border border-slate-300 shrink-0" style={{ backgroundColor: displayColor, backgroundImage: displayColor === "transparent" ? "linear-gradient(45deg,#ccc 25%,transparent 25%,transparent 75%,#ccc 75%),linear-gradient(45deg,#ccc 25%,transparent 25%,transparent 75%,#ccc 75%)" : undefined, backgroundSize: "8px 8px", backgroundPosition: "0 0, 4px 4px" }} />
        <span className="text-[10px] text-slate-600 font-mono flex-1 text-left truncate">{value === "transparent" ? "Transparente" : (value || "Sin color")}</span>
      </button>

      {open && (
        <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
      )}
      {open && (
        <div className="absolute z-50 left-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-2xl p-3 w-64">
          <div className="flex items-center space-x-2 mb-2">
            <input type="color" value={value === "transparent" ? "#ffffff" : value} onChange={(e) => onChange(e.target.value)} className="w-8 h-8 rounded-md border border-slate-200 cursor-pointer p-0" />
            <input type="text" value={value} onChange={(e) => onChange(e.target.value)} className="flex-1 bg-slate-50 border border-slate-200 rounded-md px-2 py-1 text-[10px] font-mono text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-400" placeholder="#000" />
          </div>
          <div className="grid grid-cols-5 gap-1">
            {COLOR_PRESETS.slice(0, 15).map((c) => (
              <button key={c.value} onClick={() => onChange(c.value)}
                className="w-full aspect-square rounded-md border border-slate-200 hover:scale-110 transition-transform cursor-pointer relative" style={{ backgroundColor: c.value }} title={c.label}>
                {value === c.value && <Check className="w-2.5 h-2.5 absolute inset-0 m-auto text-white drop-shadow" />}
              </button>
            ))}
          </div>
          {globalColors.length > 0 && (
            <div className="grid grid-cols-5 gap-1 mt-1">
              {globalColors.slice(0, 5).map((c) => (
                <button key={c} onClick={() => onChange(c)} className="w-full aspect-square rounded-md border border-indigo-200 hover:scale-110 transition-transform cursor-pointer relative" style={{ backgroundColor: c }} title={c}>
                  {value === c && <Check className="w-2.5 h-2.5 absolute inset-0 m-auto text-white drop-shadow" />}
                </button>
              ))}
            </div>
          )}
          <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-50">
            <button onClick={() => onChange("transparent")} className="text-[9px] text-slate-400 hover:text-slate-600 cursor-pointer">Transparente</button>
            <button onClick={() => { if (value && value !== "transparent") addGlobalColor(value); }} className="text-[9px] text-indigo-500 hover:text-indigo-600 cursor-pointer flex items-center space-x-0.5"><Plus className="w-2.5 h-2.5" /><span>Global</span></button>
          </div>
        </div>
      )}
    </div>
  );
}
