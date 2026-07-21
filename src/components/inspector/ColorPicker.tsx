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
  const { globalColors, addGlobalColor } = useGlobalColors();

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node))
        setOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const displayColor =
    !value || value === "transparent" ? "transparent" : value;

  return (
    <div className="relative" ref={ref}>
      {label && (
        <label className="text-[10px] text-slate-500 font-bold block mb-1 uppercase tracking-wider">
          {label}
        </label>
      )}
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center space-x-2 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 hover:border-indigo-300 transition-colors cursor-pointer"
      >
        <div
          className="w-6 h-6 rounded-md border border-slate-300 shrink-0"
          style={{
            backgroundColor: displayColor,
            backgroundImage:
              displayColor === "transparent"
                ? "linear-gradient(45deg, #ccc 25%, transparent 25%, transparent 75%, #ccc 75%), linear-gradient(45deg, #ccc 25%, transparent 25%, transparent 75%, #ccc 75%)"
                : undefined,
            backgroundSize: "8px 8px",
            backgroundPosition: "0 0, 4px 4px",
          }}
        />
        <span className="text-xs text-slate-700 font-mono flex-1 text-left truncate">
          {value === "transparent" ? "Transparente" : value}
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div className="absolute z-50 top-full left-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-xl p-3 w-72">
          <div className="flex items-center space-x-2 mb-3">
            <input
              type="color"
              value={value === "transparent" ? "#ffffff" : value}
              onChange={(e) => onChange(e.target.value)}
              className="w-8 h-8 rounded-lg border border-slate-200 cursor-pointer p-0"
            />
            <input
              type="text"
              value={value}
              onChange={(e) => onChange(e.target.value)}
              className="flex-1 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              placeholder="#000000"
            />
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {COLOR_PRESETS.map((c) => (
              <button
                key={c.value}
                onClick={() => onChange(c.value)}
                className="group relative w-full aspect-square rounded-lg border border-slate-200 hover:scale-110 transition-transform cursor-pointer"
                style={{ backgroundColor: c.value }}
                title={c.label}
              >
                {value === c.value && (
                  <Check className="w-3 h-3 absolute inset-0 m-auto text-white drop-shadow-md" />
                )}
              </button>
              ))}
          </div>
          {globalColors.length > 0 && (
            <div className="grid grid-cols-5 gap-1.5 mt-1.5">
              {globalColors.slice(0, 10).map((c) => (
                <button
                  key={c}
                  onClick={() => onChange(c)}
                  className="group relative w-full aspect-square rounded-lg border border-slate-200 hover:scale-110 transition-transform cursor-pointer"
                  style={{ backgroundColor: c }}
                  title={c}
                >
                  {value === c && <Check className="w-3 h-3 absolute inset-0 m-auto text-white drop-shadow-md" />}
                </button>
              ))}
            </div>
          )}
          <button
            onClick={() => { if (value && value !== "transparent") addGlobalColor(value); }}
            className="mt-2 w-full text-[10px] text-slate-400 hover:text-indigo-500 py-1 flex items-center justify-center space-x-1 cursor-pointer"
          >
            <Plus className="w-3 h-3" /><span>Agregar a colores globales</span>
          </button>
          <button
            onClick={() => onChange("transparent")}
            className="mt-2 w-full text-[10px] text-slate-500 hover:text-slate-700 py-1 cursor-pointer"
          >
            Establecer transparente
          </button>
        </div>
      )}
    </div>
  );
}
