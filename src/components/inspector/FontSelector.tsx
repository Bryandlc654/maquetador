import React, { useState, useRef, useEffect, useMemo } from "react";
import { ChevronDown, Globe } from "lucide-react";
import { FONT_FAMILIES } from "../../utils/styleBuilder";
import { useThemeStore } from "../../store/themeStore";
import { useVariablesStore } from "../../store/variablesStore";

interface Props {
  value: string;
  onChange: (value: string) => void;
  label?: string;
}

const GLOBAL_BODY = "var(--velocita-font-body)";
const GLOBAL_HEADING = "var(--velocita-font-heading)";

export default function FontSelector({ value, onChange, label }: Props) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const design = useThemeStore((state) => state.design);
  const variables = useVariablesStore((state) => state.variables);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node))
        setOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const globalFonts = useMemo(
    () => [
      { label: "Global: Cuerpo", value: GLOBAL_BODY },
      { label: "Global: Titulos", value: GLOBAL_HEADING },
    ],
    [],
  );

  const fontOptions = useMemo(() => {
    const seen = new Set<string>();
    const fontVariables = variables
      .filter((variable) => variable.type === "font")
      .map((variable) => ({
        label: `Variable: ${variable.name}`,
        value: `var(--vb-${variable.id})`,
      }));
    return [...globalFonts, ...fontVariables, ...FONT_FAMILIES, ...design.fontOptions.map((f) => ({ label: f.label, value: f.value }))]
      .filter((font) => {
        if (seen.has(font.value)) return false;
        seen.add(font.value);
        return true;
      });
  }, [globalFonts, design.fontOptions, variables]);

  const currentLabel =
    fontOptions.find((f) => f.value === value)?.label ||
    (value?.startsWith("var(--velocita-font-") ? "Global" : "Sistema");

  const previewFont = value?.startsWith("var(")
    ? value === GLOBAL_HEADING || value === GLOBAL_BODY
      ? value
      : undefined
    : value;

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
          className="text-xs text-slate-700 truncate flex items-center space-x-1"
          style={{ fontFamily: previewFont }}
        >
          {(value === GLOBAL_BODY || value === GLOBAL_HEADING) && (
            <Globe className="w-3 h-3 text-indigo-500" />
          )}
          <span>{currentLabel}</span>
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div className="absolute z-50 top-full left-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-xl py-1 w-full max-h-64 overflow-y-auto">
          {fontOptions.map((f) => (
            <button
              key={f.value}
              onClick={() => {
                onChange(f.value);
                setOpen(false);
              }}
              className="w-full text-left px-3 py-2 text-xs text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 transition-colors cursor-pointer flex items-center justify-between"
              style={{ fontFamily: f.value.startsWith("var(") ? undefined : f.value }}
            >
              <span className="flex items-center space-x-1">
                {f.value.startsWith("var(") && <Globe className="w-3 h-3 text-indigo-500" />}
                <span>{f.label}</span>
              </span>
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
