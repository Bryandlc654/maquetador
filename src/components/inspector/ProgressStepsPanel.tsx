import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { ProgressStep } from "../../types";
import { __ } from "../../i18n";

const EXAMPLE_STEPS: ProgressStep[] = [
  { label: "Descubre", description: "Explora el catalogo" },
  { label: "Configura", description: "Elige las opciones" },
  { label: "Publica", description: "Lanza tu sitio" },
];

/** P1-19: editor de los pasos del Progress Tracker. */
export function ProgressStepsPanel({
  steps,
  onChange,
}: {
  steps: ProgressStep[];
  onChange: (steps: ProgressStep[]) => void;
}) {
  const safeSteps = Array.isArray(steps) ? steps : [];
  const usingExamples = safeSteps.length === 0;
  const displaySteps = usingExamples ? EXAMPLE_STEPS : safeSteps;

  const update = (index: number, patch: Partial<ProgressStep>) => {
    onChange(displaySteps.map((step, current) => (current === index ? { ...step, ...patch } : step)));
  };

  const move = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= displaySteps.length) return;
    const next = [...displaySteps];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };

  const remove = (index: number) => onChange(displaySteps.filter((_, current) => current !== index));
  const add = () => onChange([...displaySteps, { label: "Nuevo paso", description: "" }]);

  return (
    <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
          {__("Pasos")}
        </span>
        {usingExamples && (
          <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[9px] font-semibold text-indigo-700">
            {__("Ejemplos")}
          </span>
        )}
      </div>

      {usingExamples && (
        <p className="text-[10px] text-slate-600">
          {__("Se muestran 3 pasos por defecto. Edita cualquier campo para personalizarlos.")}
        </p>
      )}

      {displaySteps.map((step, index) => (
        <div key={step.id || index} className="space-y-1.5 rounded-lg border border-slate-200 bg-white p-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
              {__("Paso")} {index + 1}
            </span>
            <div className="flex items-center gap-0.5">
              <button type="button" onClick={() => move(index, -1)} disabled={index === 0} title={__("Subir")} aria-label={__("Subir paso")} className="rounded p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30">
                <ArrowUp className="h-3 w-3" />
              </button>
              <button type="button" onClick={() => move(index, 1)} disabled={index === displaySteps.length - 1} title={__("Bajar")} aria-label={__("Bajar paso")} className="rounded p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30">
                <ArrowDown className="h-3 w-3" />
              </button>
              <button type="button" onClick={() => remove(index)} title={__("Quitar")} aria-label={__("Quitar paso")} className="rounded p-1 text-red-400 hover:bg-red-50">
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          </div>
          <input
            value={step.label || ""}
            onChange={(event) => update(index, { label: event.target.value })}
            aria-label={__("Titulo del paso")}
            placeholder={__("Titulo del paso")}
            className="w-full rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
          <input
            value={step.description || ""}
            onChange={(event) => update(index, { description: event.target.value })}
            aria-label={__("Descripcion del paso")}
            placeholder={__("Descripcion breve")}
            className="w-full rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] text-slate-600 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
        </div>
      ))}

      <button
        type="button"
        onClick={add}
        disabled={displaySteps.length >= 10}
        className="flex w-full items-center justify-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 py-1.5 text-[10px] font-semibold text-indigo-700 hover:bg-indigo-100 disabled:cursor-not-allowed disabled:opacity-40"
      >
        <Plus className="h-3 w-3" />
        {__("Añadir paso")}
      </button>
    </div>
  );
}
