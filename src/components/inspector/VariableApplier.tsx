import React, { useEffect, useId, useMemo, useState } from "react";
import { Braces, Settings2 } from "lucide-react";
import type { ElementStyle } from "../../types";
import {
  VARIABLE_PROPERTIES,
  VARIABLE_TYPES,
  variableReference,
  useVariablesStore,
  type VariableType,
} from "../../store/variablesStore";
import { __ } from "../../i18n";

interface Props {
  onChange: (patch: Partial<ElementStyle>) => void;
  onManage?: () => void;
  label?: string;
}

const fieldClass =
  "w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-[11px] text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500";

/**
 * P0-05: aplica una variable (--vb-*) a una propiedad del elemento o clase.
 */
export default function VariableApplier({ onChange, onManage, label }: Props) {
  const variables = useVariablesStore((state) => state.variables);
  const [variableId, setVariableId] = useState("");
  const [property, setProperty] = useState("");
  const variableSelectId = useId();
  const propertySelectId = useId();

  const selected = variables.find((variable) => variable.id === variableId);
  const properties = useMemo(
    () => (selected ? VARIABLE_PROPERTIES[selected.type] : []),
    [selected],
  );

  useEffect(() => {
    if (selected && !properties.some((item) => item.key === property)) {
      setProperty(String(properties[0]?.key || ""));
    }
    if (!selected) setProperty("");
  }, [selected, properties, property]);

  const apply = () => {
    if (!selected || !property) return;
    onChange({ [property]: variableReference(selected.id) } as Partial<ElementStyle>);
  };

  if (variables.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-2.5 py-2 text-[10px] text-slate-500">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1">
            <Braces className="h-3 w-3 text-indigo-500" />
            {__("Sin variables globales")}
          </span>
          {onManage && (
            <button
              type="button"
              onClick={onManage}
              className="font-semibold text-indigo-600 hover:text-indigo-800"
            >
              {__("Crear")}
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <label htmlFor={variableSelectId} className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-600">
          <Braces aria-hidden="true" className="h-3 w-3 text-indigo-500" />
          {label || "Variable global"}
        </label>
        {onManage && (
          <button
            type="button"
            onClick={onManage}
            className="flex items-center gap-0.5 text-[9px] font-semibold text-indigo-600 hover:text-indigo-800"
            title={__("Administrar variables")}
          >
            <Settings2 aria-hidden="true" className="h-2.5 w-2.5" />
            {__("Administrar")}
          </button>
        )}
      </div>
      <div className="grid grid-cols-[1.3fr_1.3fr_auto] gap-1">
        <select
          id={variableSelectId}
          value={variableId}
          onChange={(e) => setVariableId(e.target.value)}
          className={fieldClass}
        >
          <option value="">{__("Variable...")}</option>
          {VARIABLE_TYPES.map((type) => {
            const group = variables.filter((variable) => variable.type === type.id);
            if (!group.length) return null;
            return (
              <optgroup key={type.id} label={type.label}>
                {group.map((variable) => (
                  <option key={variable.id} value={variable.id}>
                    {variable.name}
                  </option>
                ))}
              </optgroup>
            );
          })}
        </select>
        <select
          id={propertySelectId}
          value={property}
          onChange={(e) => setProperty(e.target.value)}
          disabled={!selected}
          aria-label={__("Propiedad de la variable")}
          className={fieldClass}
        >
          {properties.length === 0 && <option value="">{__("Propiedad...")}</option>}
          {properties.map((item) => (
            <option key={String(item.key)} value={String(item.key)}>
              {item.label}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={apply}
          disabled={!selected || !property}
          className="rounded-lg bg-indigo-600 px-2 py-1.5 text-[10px] font-semibold text-white hover:bg-indigo-700 disabled:opacity-40"
          title={__("Aplicar variable")}
        >
          {__("Aplicar")}
        </button>
      </div>
      {selected && (
        <code className="block truncate text-[9px] text-slate-600">
          {`var(--vb-${selected.id})`}
        </code>
      )}
    </div>
  );
}
