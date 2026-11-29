import React, { useId } from "react";

interface Props {
  label: string;
  value: string;
  onChange: (value: string) => void;
  presets?: { label: string; value: string }[];
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
}

export default function SpacingControl({
  label,
  value,
  onChange,
  presets,
  min = 0,
  max = 200,
  step = 1,
  unit = "px",
}: Props) {
  const numericValue = parseInt(value) || 0;
  const fieldId = useId();
  const labelId = `${fieldId}-label`;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <label id={labelId} htmlFor={fieldId} className="text-[10px] text-slate-600 font-bold uppercase tracking-wider">
          {label}
        </label>
        <div className="flex items-center space-x-1">
          <input
            id={fieldId}
            type="number"
            value={numericValue}
            onChange={(e) => onChange(`${e.target.value}${unit}`)}
            min={min}
            max={max}
            step={step}
            inputMode="decimal"
            className="w-14 bg-slate-50 border border-slate-200 rounded px-1.5 py-0.5 text-[11px] font-mono text-slate-700 text-center focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
          <span aria-hidden="true" className="text-[10px] text-slate-600">{unit}</span>
        </div>
      </div>
      <input
        type="range"
        value={numericValue}
        onChange={(e) => onChange(`${e.target.value}${unit}`)}
        min={min}
        max={max}
        step={step}
        aria-labelledby={labelId}
        aria-valuetext={`${numericValue}${unit}`}
        className="w-full h-1.5 bg-slate-200 rounded-full appearance-none cursor-pointer accent-indigo-500"
      />
      {presets && presets.length > 0 && (
        <div className="flex flex-wrap gap-1 mt-1">
          {presets.map((p) => (
            <button
              key={p.value}
              type="button"
              onClick={() => onChange(p.value)}
              aria-pressed={value === p.value}
              className={`text-[9px] px-1.5 py-0.5 rounded border transition-colors cursor-pointer ${
                value === p.value
                  ? "bg-indigo-50 border-indigo-300 text-indigo-700"
                  : "bg-slate-50 border-slate-200 text-slate-600 hover:border-slate-300"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
