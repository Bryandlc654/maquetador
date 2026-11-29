import React, { useId } from "react";

/**
 * Controles ligeros compartidos por los paneles específicos de widgets
 * estructurales (Sección, Container). Mantienen el mismo lenguaje visual que
 * el resto del inspector.
 */

export const fieldClass =
  "w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500";

export const labelClass =
  "mb-1 block text-[9px] font-bold uppercase tracking-wider text-slate-600";

export function parseSize(
  value: string | undefined,
  fallbackNumber = 0,
  fallbackUnit = "px",
) {
  const raw = String(value || "").trim();
  const match = raw.match(/^(-?\d*\.?\d+)\s*([a-z%]+)?$/i);
  return {
    number: match ? String(parseFloat(match[1])) : String(fallbackNumber),
    unit: match?.[2] || fallbackUnit,
  };
}

export function SizeField({
  label,
  value,
  units = ["px", "%", "rem", "em", "vh", "vw"],
  placeholder,
  onChange,
}: {
  label: string;
  value?: string;
  units?: string[];
  placeholder?: string;
  onChange: (value: string) => void;
}) {
  const parsed = parseSize(value, 0, units[0]);
  const fieldId = useId();
  const unitId = `${fieldId}-unit`;
  return (
    <div>
      <label htmlFor={fieldId} className={labelClass}>{label}</label>
      <div className="flex items-center gap-1.5">
        <input
          id={fieldId}
          type="number"
          value={parsed.number}
          onChange={(event) => onChange(`${event.target.value}${parsed.unit}`)}
          placeholder={placeholder || "0"}
          inputMode="decimal"
          className={`${fieldClass} min-w-0 flex-1 font-mono`}
        />
        <select
          id={unitId}
          value={parsed.unit}
          onChange={(event) => onChange(`${parsed.number}${event.target.value}`)}
          aria-label={`${label}: unidad`}
          className="rounded-lg border border-slate-200 bg-white px-1.5 py-1.5 text-[10px] text-slate-600 focus:outline-none"
        >
          {units.map((unit) => (
            <option key={unit} value={unit}>{unit}</option>
          ))}
        </select>
      </div>
    </div>
  );
}

export function PanelBlock({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: React.ElementType;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-3">
      <h3 className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-600">
        <Icon className="h-3.5 w-3.5 text-indigo-500" />
        {title}
      </h3>
      {children}
    </section>
  );
}
