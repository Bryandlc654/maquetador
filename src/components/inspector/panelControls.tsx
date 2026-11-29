import React, { useId } from "react";

/**
 * Controles ligeros compartidos por los paneles específicos de widgets
 * estructurales (Sección, Container). Mantienen el mismo lenguaje visual que
 * el resto del inspector.
 */

export const fieldClass = "vbe-field";

export const labelClass = "vbe-label";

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
          className="vbe-field vbe-field-compact"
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
    <section className="vbe-card space-y-2.5 p-3">
      <h3 className="vbe-section-title">
        <Icon aria-hidden="true" className="h-3.5 w-3.5" />
        {title}
      </h3>
      {children}
    </section>
  );
}
