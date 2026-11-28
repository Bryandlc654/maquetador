import { Sparkles, Zap } from "lucide-react";
import { __ } from "../../i18n";

export function AIPanel({
  prompt,
  setPrompt,
  blockType,
  setBlockType,
  onGenerate,
  isGenerating,
  message,
}: {
  prompt: string;
  setPrompt: (v: string) => void;
  blockType: string;
  setBlockType: (v: string) => void;
  onGenerate: (prompt: string, type: string) => void;
  isGenerating: boolean;
  message?: string | null;
}) {
  const blockTypes = [
    { value: "hero", label: "Hero / Cabecera" },
    { value: "features", label: "Características" },
    { value: "testimonials", label: "Testimonios" },
    { value: "pricing", label: "Tabla de Precios" },
    { value: "faq", label: "Preguntas Frecuentes" },
    { value: "cta", label: "Call to Action" },
  ];

  return (
    <div className="flex-1 overflow-y-auto p-3 space-y-4">
      <div>
        <h3 className="text-xs font-bold text-slate-800 mb-2">
          {__("Generador de Bloques IA")}
        </h3>
        <p className="text-[10px] text-slate-500 mb-3">
          {__("Describe el bloque que necesitas y la IA lo creará automáticamente optimizado para WordPress.")}
        </p>

        <div className="space-y-2">
          <div className="space-y-1.5">
            <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
              {__("Tipo de Bloque")}
            </label>
            <select
              value={blockType}
              onChange={(e) => setBlockType(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            >
              {blockTypes.map((bt) => (
                <option key={bt.value} value={bt.value}>
                  {bt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
              {__("Descripción")}
            </label>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={5}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500 resize-none"
              placeholder={__("Un hero section con fondo degradado oscuro, título grande, subtítulo y botón de acción verde...")}
            />
          </div>

          <button
            onClick={() => onGenerate(prompt, blockType)}
            disabled={isGenerating || !prompt.trim()}
            className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white font-bold py-2.5 rounded-xl text-xs transition-colors flex items-center justify-center space-x-2 cursor-pointer"
          >
            {isGenerating ? (
              <>
                <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <span>{__("Generando...")}</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                <span>{__("Generar Bloque")}</span>
              </>
            )}
          </button>
          {message && (
            <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[10px] leading-relaxed text-amber-800">
              {message}
            </div>
          )}
        </div>
      </div>

      <div className="bg-slate-50 rounded-xl border border-slate-200 p-3">
        <h4 className="text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-2">
          {__("Estándares de Calidad")}
        </h4>
        <div className="space-y-1.5">
          {[
            "Accesibilidad WCAG AAA",
            "Marcadores Gutenberg nativos",
            "DOM ultra-optimizado",
            "CSS inline mínimo",
          ].map((item) => (
            <div key={item} className="flex items-center space-x-2">
              <Zap className="w-3 h-3 text-emerald-500" />
              <span className="text-[10px] text-slate-600">{item}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
