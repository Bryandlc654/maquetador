import React, { useState, useRef, useCallback, useEffect } from "react";
import { ChevronDown, Check, Plus } from "lucide-react";
import { COLOR_PRESETS } from "../../utils/styleBuilder";
import { useThemeStore } from "../../store/themeStore";
import { useVariablesStore } from "../../store/variablesStore";
import { __ } from "../../i18n";

interface Props {
  value: string;
  onChange: (value: string) => void;
  label?: string;
}

const TOKEN_PREFIX = "var(--velocita-";

function tokenKey(value?: string): string | null {
  if (!value || !value.startsWith(TOKEN_PREFIX)) return null;
  return value.slice(TOKEN_PREFIX.length, -1);
}

function cssVarName(value?: string): string | null {
  if (!value) return null;
  const match = /^var\((--[a-z0-9-]+)\)$/i.exec(value.trim());
  return match ? match[1] : null;
}

function resolveCssColor(value: string): string {
  if (!value || !value.startsWith("var(")) return value;
  try {
    const resolved = getComputedStyle(document.documentElement)
      .getPropertyValue(cssVarName(value) || "")
      .trim();
    return resolved || "#ffffff";
  } catch {
    return "#ffffff";
  }
}

export default function ColorPicker({ value, onChange, label }: Props) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const colors = useThemeStore((state) => state.design.colors);
  const addColor = useThemeStore((state) => state.addColor);
  const variables = useVariablesStore((state) => state.variables);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const activeToken = tokenKey(value);
  const activeVariableName = cssVarName(value);
  const activeVariable =
    activeVariableName && activeVariableName.startsWith("--vb-")
      ? variables.find((variable) => `--vb-${variable.id}` === activeVariableName)
      : undefined;
  const activeColor = activeToken
    ? colors.find((color) => color.key === activeToken)?.value || "#ffffff"
    : activeVariable
      ? activeVariable.value
      : value;

  const displayColor = !activeColor || activeColor === "transparent" ? "transparent" : activeColor;
  const resolvedInputColor =
    displayColor === "transparent" || displayColor.startsWith("var(")
      ? resolveCssColor(displayColor)
      : displayColor;

  const handleAddGlobal = useCallback(() => {
    if (!value || value === "transparent") return;
    const hex = activeColor?.startsWith("var(") ? resolvedInputColor : activeColor;
    if (!hex) return;
    const created = addColor(hex);
    onChange(`var(--velocita-${created.key})`);
  }, [value, activeColor, resolvedInputColor, addColor, onChange]);

  const colorVariables = variables.filter((variable) => variable.type === "color");

  return (
    <div className="relative" ref={ref}>
      {label && <span className="text-[9px] text-slate-400 font-medium block mb-0.5">{label}</span>}
      <button
        ref={btnRef}
        onClick={() => setOpen(!open)}
        className="w-full flex items-center space-x-1.5 bg-slate-50 border border-slate-200 rounded-md px-2 py-1.5 hover:border-indigo-300 transition-colors cursor-pointer"
      >
        <div
          className="w-5 h-5 rounded border border-slate-300 shrink-0"
          style={{
            backgroundColor: displayColor,
            backgroundImage:
              displayColor === "transparent"
                ? "linear-gradient(45deg,#ccc 25%,transparent 25%,transparent 75%,#ccc 75%),linear-gradient(45deg,#ccc 25%,transparent 25%,transparent 75%,#ccc 75%)"
                : undefined,
            backgroundSize: "8px 8px",
            backgroundPosition: "0 0, 4px 4px",
          }}
        />
        <span className="text-[10px] text-slate-600 font-mono flex-1 text-left truncate">
          {value === "transparent"
            ? "Transparente"
            : activeToken
              ? `Global: ${colors.find((c) => c.key === activeToken)?.label || activeToken}`
              : activeVariable
                ? `Variable: ${activeVariable.name}`
                : value || "Sin color"}
        </span>
        <ChevronDown className="w-3 h-3 text-slate-400" />
      </button>

      {open && <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />}
      {open && (
        <div className="absolute z-50 left-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-2xl p-3 w-64">
          <div className="flex items-center space-x-2 mb-2">
            <input
              type="color"
              value={resolvedInputColor}
              onChange={(e) => onChange(e.target.value)}
              className="w-8 h-8 rounded-md border border-slate-200 cursor-pointer p-0"
            />
            <input
              type="text"
              value={value}
              onChange={(e) => onChange(e.target.value)}
              className="flex-1 bg-slate-50 border border-slate-200 rounded-md px-2 py-1 text-[10px] font-mono text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-400"
              placeholder="#000 o var(--velocita-primary)"
            />
          </div>

          <div className="mb-1 text-[8px] font-bold uppercase tracking-widest text-slate-400">
            {__("Colores globales")}
          </div>
          <div className="grid grid-cols-6 gap-1">
            {colors.map((color) => (
              <button
                key={color.key}
                onClick={() => onChange(`var(--velocita-${color.key})`)}
                className="w-full aspect-square rounded-md border border-slate-200 hover:scale-110 transition-transform cursor-pointer relative"
                style={{ backgroundColor: color.value }}
                title={color.label}
              >
                {activeToken === color.key && (
                  <Check className="w-2.5 h-2.5 absolute inset-0 m-auto text-white drop-shadow" />
                )}
              </button>
            ))}
          </div>

          {colorVariables.length > 0 && (
            <>
              <div className="mt-2 mb-1 text-[8px] font-bold uppercase tracking-widest text-slate-400">
                {__("Variables de color")}
              </div>
              <div className="grid grid-cols-6 gap-1">
                {colorVariables.map((variable) => (
                  <button
                    key={variable.id}
                    onClick={() => onChange(`var(--vb-${variable.id})`)}
                    className="w-full aspect-square rounded-md border border-slate-200 hover:scale-110 transition-transform cursor-pointer relative"
                    style={{ backgroundColor: resolveCssColor(variable.value) }}
                    title={`${variable.name} (--vb-${variable.id})`}
                  >
                    {activeVariable?.id === variable.id && (
                      <Check className="w-2.5 h-2.5 absolute inset-0 m-auto text-white drop-shadow" />
                    )}
                  </button>
                ))}
              </div>
            </>
          )}

          <div className="mt-2 mb-1 text-[8px] font-bold uppercase tracking-widest text-slate-400">
            {__("Presets")}
          </div>
          <div className="grid grid-cols-5 gap-1">
            {COLOR_PRESETS.slice(0, 15).map((c) => (
              <button
                key={c.value}
                onClick={() => onChange(c.value)}
                className="w-full aspect-square rounded-md border border-slate-200 hover:scale-110 transition-transform cursor-pointer relative"
                style={{ backgroundColor: c.value }}
                title={c.label}
              >
                {value === c.value && (
                  <Check className="w-2.5 h-2.5 absolute inset-0 m-auto text-white drop-shadow" />
                )}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-50">
            <button
              onClick={() => onChange("transparent")}
              className="text-[9px] text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              {__("Transparente")}
            </button>
            <button
              onClick={handleAddGlobal}
              className="text-[9px] text-indigo-500 hover:text-indigo-600 cursor-pointer flex items-center space-x-0.5"
              title={__("Guardar este color en la paleta global")}
            >
              <Plus className="w-2.5 h-2.5" />
              <span>{__("Guardar global")}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
