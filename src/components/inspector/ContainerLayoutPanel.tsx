import React from "react";
import { Monitor, ArrowRight, ArrowDown, ArrowLeft, ArrowUp, Link } from "lucide-react";

interface Props {
  style: any;
  updateStyle: (p: any) => void;
}

function extractNum(v: string) { const n = parseFloat(v); return isNaN(n) ? 0 : n; }
function extractUnit(v: string) { const m = (v || "0px").match(/[a-z%vh]+$/); return m ? m[0] : "px"; }

export default function ContainerLayoutPanel({ style: s, updateStyle }: Props) {
  return (
    <div className="space-y-3">
      {/* === CONTENEDOR === */}
      <div>
        <div className="text-[9px] text-slate-300 uppercase tracking-widest mb-2">Contenedor</div>
        <div className="grid grid-cols-2 gap-2 mb-2">
          <div>
            <span className="text-[9px] text-slate-400 block mb-1">Diseno</span>
            <select value={s.columnsLayout && s.columnsLayout !== "1-col" ? "grid" : "flex"} onChange={(e) => updateStyle({ columnsLayout: e.target.value === "grid" ? "2-col" : undefined })} className="w-full bg-slate-800 border border-slate-700 rounded px-2 py-1.5 text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500">
              <option value="flex">Flexbox</option>
              <option value="grid">Grid</option>
            </select>
          </div>
          <div>
            <span className="text-[9px] text-slate-400 block mb-1">Ancho</span>
            <select value={s.contentWidth === "full_width" ? "full" : "boxed"} onChange={(e) => updateStyle({ contentWidth: e.target.value === "full" ? "full_width" : "boxed" })} className="w-full bg-slate-800 border border-slate-700 rounded px-2 py-1.5 text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500">
              <option value="boxed">Caja</option>
              <option value="full">Ancho completo</option>
            </select>
          </div>
        </div>
        <div className="space-y-2">
          <div>
            <div className="flex items-center space-x-1 mb-1"><Monitor className="w-3 h-3 text-slate-500" /><span className="text-[9px] text-slate-400">Ancho max</span></div>
            <div className="flex items-center space-x-2">
              <input type="range" min={0} max={1920} value={extractNum(s.maxWidth || "1200")} onChange={(e) => updateStyle({ maxWidth: e.target.value + extractUnit(s.maxWidth || "1200px") })} className="flex-1 h-1 accent-indigo-500" />
              <input type="number" value={extractNum(s.maxWidth || "1200")} onChange={(e) => updateStyle({ maxWidth: e.target.value + extractUnit(s.maxWidth || "1200px") })} className="w-14 bg-slate-800 border border-slate-700 rounded px-1 py-0.5 text-[10px] text-slate-200 font-mono text-center focus:outline-none focus:ring-1 focus:ring-indigo-500 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none" />
              <select value={extractUnit(s.maxWidth || "1200px")} onChange={(e) => updateStyle({ maxWidth: extractNum(s.maxWidth || "1200") + e.target.value })} className="bg-slate-800 border border-slate-700 rounded px-1 py-0.5 text-[10px] text-slate-400 focus:outline-none">
                {["px","%","vw"].map((u) => <option key={u} value={u}>{u}</option>)}
              </select>
            </div>
          </div>
          <div>
            <div className="flex items-center space-x-1 mb-1"><Monitor className="w-3 h-3 text-slate-500" /><span className="text-[9px] text-slate-400">Altura min</span></div>
            <div className="flex items-center space-x-2">
              <input type="range" min={0} max={1080} value={extractNum(s.minHeight || "0")} onChange={(e) => updateStyle({ minHeight: e.target.value + extractUnit(s.minHeight || "0px") })} className="flex-1 h-1 accent-indigo-500" />
              <input type="number" value={extractNum(s.minHeight || "0")} onChange={(e) => updateStyle({ minHeight: e.target.value + extractUnit(s.minHeight || "0px") })} className="w-14 bg-slate-800 border border-slate-700 rounded px-1 py-0.5 text-[10px] text-slate-200 font-mono text-center focus:outline-none focus:ring-1 focus:ring-indigo-500 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none" />
              <select value={extractUnit(s.minHeight || "0px")} onChange={(e) => updateStyle({ minHeight: extractNum(s.minHeight || "0") + e.target.value })} className="bg-slate-800 border border-slate-700 rounded px-1 py-0.5 text-[10px] text-slate-400 focus:outline-none">
                {["px","rem","vh","%"].map((u) => <option key={u} value={u}>{u}</option>)}
              </select>
            </div>
            <p className="text-[8px] text-slate-500 italic mt-0.5">Para altura completa, usa 100vh</p>
          </div>
        </div>
      </div>

      {/* === ELEMENTOS === */}
      {(!s.columnsLayout || s.columnsLayout === "1-col") && (
        <div>
          <div className="text-[9px] text-slate-300 uppercase tracking-widest mb-2">Elementos</div>
          <div className="space-y-2">
            <div>
              <div className="flex items-center space-x-1 mb-1"><Monitor className="w-3 h-3 text-slate-500" /><span className="text-[9px] text-slate-400">Direccion</span></div>
              <div className="flex bg-slate-800 rounded-md overflow-hidden border border-slate-700">
                {[
                  { v: "row", icon: <ArrowRight className="w-3 h-3" /> },
                  { v: "column", icon: <ArrowDown className="w-3 h-3" /> },
                  { v: "row-reverse", icon: <ArrowLeft className="w-3 h-3" /> },
                  { v: "column-reverse", icon: <ArrowUp className="w-3 h-3" /> },
                ].map((d) => (
                  <button key={d.v} onClick={() => updateStyle({ flexDirection: d.v })}
                    className={`flex-1 py-1.5 flex justify-center border-r border-slate-700 last:border-r-0 transition-colors cursor-pointer ${(s.flexDirection || "column") === d.v ? "bg-slate-600 text-white" : "text-slate-400 hover:bg-slate-700"}`}>{d.icon}</button>
                ))}
              </div>
            </div>
            <div>
              <div className="flex items-center space-x-1 mb-1"><Monitor className="w-3 h-3 text-slate-500" /><span className="text-[9px] text-slate-400">Justify Content</span></div>
              <div className="flex bg-slate-800 rounded-md overflow-hidden border border-slate-700">
                {(["flex-start","center","flex-end","space-between","space-around","space-evenly"] as const).map((v) => (
                  <button key={v} onClick={() => updateStyle({ justifyContent: v })}
                    className={`flex-1 py-1.5 flex justify-center border-r border-slate-700 last:border-r-0 transition-colors cursor-pointer ${(s.justifyContent || "flex-start") === v ? "bg-slate-600 text-white" : "text-slate-400 hover:bg-slate-700"}`}>
                    <span className="text-[9px]">{v === "flex-start" ? "\u2190" : v === "center" ? "\u2194" : v === "flex-end" ? "\u2192" : v === "space-between" ? "\u21C6" : v === "space-around" ? "\u21FF" : "\u21FF"}</span>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="flex items-center space-x-1 mb-1"><Monitor className="w-3 h-3 text-slate-500" /><span className="text-[9px] text-slate-400">Align Items</span></div>
              <div className="flex bg-slate-800 rounded-md overflow-hidden border border-slate-700">
                {(["stretch","flex-start","center","flex-end"] as const).map((v) => (
                  <button key={v} onClick={() => updateStyle({ alignItems: v })}
                    className={`flex-1 py-1.5 flex justify-center border-r border-slate-700 last:border-r-0 transition-colors cursor-pointer ${(s.alignItems || "stretch") === v ? "bg-slate-600 text-white" : "text-slate-400 hover:bg-slate-700"}`}>
                    <span className="text-[9px]">{v === "stretch" ? "\u25A1" : v === "flex-start" ? "\u2191" : v === "center" ? "\u25CF" : "\u2193"}</span>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="flex items-center space-x-1 mb-1"><Monitor className="w-3 h-3 text-slate-500" /><span className="text-[9px] text-slate-400">Gap</span></div>
              <div className="flex items-end space-x-1">
                <div className="flex-1">
                  <input type="number" value={extractNum(s.gap || "24")} onChange={(e) => updateStyle({ gap: e.target.value + extractUnit(s.gap || "24px") })} className="w-full bg-slate-800 border border-slate-700 rounded px-1.5 py-1 text-[10px] text-slate-200 font-mono text-center focus:outline-none focus:ring-1 focus:ring-indigo-500 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none" />
                  <span className="text-[7px] text-slate-500 block text-center mt-0.5">Columna</span>
                </div>
                <button className="p-1 text-slate-400 hover:text-slate-200 cursor-pointer"><Link className="w-3 h-3" /></button>
                <div className="flex-1">
                  <input type="number" value={extractNum(s.gap || "24")} onChange={(e) => updateStyle({ gap: e.target.value + extractUnit(s.gap || "24px") })} className="w-full bg-slate-800 border border-slate-700 rounded px-1.5 py-1 text-[10px] text-slate-200 font-mono text-center focus:outline-none focus:ring-1 focus:ring-indigo-500 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none" />
                  <span className="text-[7px] text-slate-500 block text-center mt-0.5">Fila</span>
                </div>
                <select value={extractUnit(s.gap || "24px")} onChange={(e) => updateStyle({ gap: extractNum(s.gap || "24") + e.target.value })} className="bg-slate-800 border border-slate-700 rounded px-1 py-1 text-[10px] text-slate-400 focus:outline-none">
                  {["px","rem","em"].map((u) => <option key={u} value={u}>{u}</option>)}
                </select>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
