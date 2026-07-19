import React, { useState, useRef, useEffect } from "react";
import { ChevronDown } from "lucide-react";
import { FONT_FAMILIES } from "../../utils/styleBuilder";

interface Props {
  value: string;
  onChange: (value: string) => void;
  label?: string;
}

export default function FontSelector({ value, onChange, label }: Props) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node))
        setOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const currentLabel =
    FONT_FAMILIES.find((f) => f.value === value)?.label || "Sistema";

  return (
    <div className="relative" ref={ref}>
      {label && (
        <label className="text-[10px] text-slate-500 font-bold block mb-1 uppercase tracking-wider">
          {label}
        </label>
      )}
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 hover:border-indigo-300 transition-colors cursor-pointer"
      >
        <span
          className="text-xs text-slate-700 truncate"
          style={{ fontFamily: value }}
        >
          {currentLabel}
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div className="absolute z-50 top-full left-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-xl py-1 w-full max-h-64 overflow-y-auto">
          {FONT_FAMILIES.map((f) => (
            <button
              key={f.value}
              onClick={() => {
                onChange(f.value);
                setOpen(false);
              }}
              className="w-full text-left px-3 py-2 text-xs text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 transition-colors cursor-pointer flex items-center justify-between"
              style={{ fontFamily: f.value }}
            >
              <span>{f.label}</span>
              {value === f.value && (
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
