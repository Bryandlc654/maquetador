import React, { useState, useEffect } from "react";
import { Plus, X } from "lucide-react";

const STORAGE_KEY_COLORS = "velocita-global-colors";
const STORAGE_KEY_FONTS = "velocita-global-fonts";

const DEFAULT_COLORS: string[] = [
  "#6366f1", "#4f46e5", "#4338ca", "#10b981", "#059669", "#047857",
  "#0f172a", "#1e293b", "#475569", "#64748b", "#94a3b8", "#e2e8f0",
  "#f1f5f9", "#f8fafc", "#ffffff", "#000000",
];

const DEFAULT_FONTS: Array<{ label: string; value: string }> = [
  { label: "Sistema", value: "system-ui, -apple-system, sans-serif" },
  { label: "Inter", value: "'Inter', sans-serif" },
  { label: "Roboto", value: "'Roboto', sans-serif" },
  { label: "Poppins", value: "'Poppins', sans-serif" },
];

export function useGlobalColors() {
  const [colors, setColors] = useState<string[]>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY_COLORS);
      return stored ? JSON.parse(stored) : DEFAULT_COLORS;
    } catch { return DEFAULT_COLORS; }
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY_COLORS, JSON.stringify(colors));
  }, [colors]);

  const addColor = (color: string) => {
    if (!colors.includes(color)) setColors([color, ...colors].slice(0, 32));
  };
  const removeColor = (color: string) => {
    setColors(colors.filter((c) => c !== color));
  };

  return { globalColors: colors, addGlobalColor: addColor, removeGlobalColor: removeColor };
}

export function useGlobalFonts() {
  const [fonts, setFonts] = useState<Array<{ label: string; value: string }>>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY_FONTS);
      return stored ? JSON.parse(stored) : DEFAULT_FONTS;
    } catch { return DEFAULT_FONTS; }
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY_FONTS, JSON.stringify(fonts));
  }, [fonts]);

  const addFont = (font: { label: string; value: string }) => {
    if (!fonts.some((f) => f.value === font.value)) setFonts([...fonts, font]);
  };
  const removeFont = (fontValue: string) => {
    if (fonts.length <= 1) return;
    setFonts(fonts.filter((f) => f.value !== fontValue));
  };

  return { globalFonts: fonts, addGlobalFont: addFont, removeGlobalFont: removeFont };
}

export function GlobalDesignPanel({ onClose }: { onClose: () => void }) {
  const { globalColors, addGlobalColor, removeGlobalColor } = useGlobalColors();
  const { globalFonts, addGlobalFont, removeGlobalFont } = useGlobalFonts();
  const [newColor, setNewColor] = useState("#6366f1");
  const [newFont, setNewFont] = useState("");

  return (
    <div className="fixed inset-0 z-40 flex items-start justify-center pt-20" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-96 overflow-hidden" style={{ pointerEvents: "auto" }}>
        <div className="flex items-center justify-between px-4 h-10 border-b border-slate-100 bg-slate-50">
          <span className="text-xs font-semibold text-slate-700">Diseno Global</span>
          <button onClick={onClose} className="p-1 rounded hover:bg-slate-200 text-slate-400 cursor-pointer"><X className="w-3.5 h-3.5" /></button>
        </div>
        <div className="p-4 space-y-4 max-h-96 overflow-y-auto">
          <div>
            <label className="text-[10px] text-slate-400 font-medium uppercase tracking-wider block mb-2">Colores globales</label>
            <div className="flex space-x-1 mb-2">
              <input type="color" value={newColor} onChange={(e) => setNewColor(e.target.value)} className="w-7 h-7 rounded border border-slate-200 cursor-pointer p-0" />
              <button onClick={() => addGlobalColor(newColor)} className="flex items-center space-x-1 px-2 py-1 text-[10px] bg-indigo-500 text-white rounded hover:bg-indigo-600 cursor-pointer"><Plus className="w-3 h-3" /><span>Agregar</span></button>
            </div>
            <div className="grid grid-cols-8 gap-1">
              {globalColors.map((c) => (
                <div key={c} className="group relative">
                  <button onClick={() => removeGlobalColor(c)} className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-white border border-slate-300 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 cursor-pointer"><X className="w-2 h-2 text-slate-500" /></button>
                  <div className="w-full aspect-square rounded-md border border-slate-200 cursor-pointer" style={{ backgroundColor: c }} title={c} />
                </div>
              ))}
            </div>
          </div>
          <div>
            <label className="text-[10px] text-slate-400 font-medium uppercase tracking-wider block mb-2">Fuentes globales</label>
            <div className="flex space-x-1 mb-2">
              <input type="text" value={newFont} onChange={(e) => setNewFont(e.target.value)} placeholder="Nombre de la fuente" className="flex-1 bg-slate-50 border border-slate-200 rounded px-2 py-1 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-slate-300" />
              <button onClick={() => newFont && addGlobalFont({ label: newFont, value: `'${newFont}', sans-serif` })} className="flex items-center space-x-1 px-2 py-1 text-[10px] bg-indigo-500 text-white rounded hover:bg-indigo-600 cursor-pointer"><Plus className="w-3 h-3" /><span>Agregar</span></button>
            </div>
            <div className="space-y-0.5">
              {globalFonts.map((f) => (
                <div key={f.value} className="flex items-center justify-between px-2 py-1 rounded hover:bg-slate-50 group"><span className="text-xs text-slate-600 truncate flex-1">{f.label}</span><button onClick={() => removeGlobalFont(f.value)} className="p-0.5 rounded text-slate-400 hover:text-red-500 opacity-0 group-hover:opacity-100 cursor-pointer"><X className="w-3 h-3" /></button></div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}