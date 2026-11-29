import React, { useState } from "react";
import { X } from "lucide-react";
import type { ElementStyle } from "../../types";
import { BORDER_STYLES, BOX_SHADOWS, FONT_SIZES, FONT_WEIGHTS } from "../../utils/styleBuilder";
import FontSelector from "./FontSelector";
import ColorPicker from "./ColorPicker";
import SelectControl from "./SelectControl";
import VariableApplier from "./VariableApplier";
import { __ } from "../../i18n";

export type ClassStateName =
  | "normal"
  | "hover"
  | "active"
  | "focus"
  | "visited"
  | "checked";

interface Props {
  styles: Partial<ElementStyle>;
  hover?: Partial<ElementStyle>;
  active?: Partial<ElementStyle>;
  focus?: Partial<ElementStyle>;
  visited?: Partial<ElementStyle>;
  checked?: Partial<ElementStyle>;
  onChange: (state: ClassStateName, patch: Partial<ElementStyle>) => void;
  onUnset: (state: ClassStateName, key: keyof ElementStyle) => void;
  hideStates?: boolean;
  onManageVariables?: () => void;
}

const STATE_LABELS: Array<{ id: ClassStateName; label: string }> = [
  { id: "normal", label: "Normal" },
  { id: "hover", label: "Hover" },
  { id: "active", label: "Active" },
  { id: "focus", label: "Focus" },
  { id: "visited", label: "Visited" },
  { id: "checked", label: "Checked" },
];

const STATE_HINTS: Partial<Record<ClassStateName, string>> = {
  focus:
    "Se aplica al enfocar el elemento o un control interno (enlace, botón, campo).",
  visited: "Se aplica a enlaces ya visitados por el usuario.",
  checked: "Se aplica a checkbox/radio marcados dentro del elemento.",
};

const fieldClass =
  "w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-[11px] text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500";
const labelClass =
  "block text-[9px] font-bold uppercase tracking-wider text-slate-600 mb-1";

function TextField({
  label,
  value,
  placeholder,
  onChange,
}: {
  label: string;
  value?: string;
  placeholder?: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label className={labelClass}>{label}</label>
      <input
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder ?? "heredado"}
        className={fieldClass}
      />
    </div>
  );
}

export default function ClassStyleEditor({ styles, hover, active, focus, visited, checked, onChange, onUnset, hideStates, onManageVariables }: Props) {
  const [state, setState] = useState<ClassStateName>("normal");
  const effectiveState: ClassStateName = hideStates ? "normal" : state;
  const stateStyles: Record<ClassStateName, Partial<ElementStyle>> = {
    normal: styles,
    hover: hover || {},
    active: active || {},
    focus: focus || {},
    visited: visited || {},
    checked: checked || {},
  };
  const current: Partial<ElementStyle> = stateStyles[effectiveState];

  const patch = (values: Partial<ElementStyle>) => onChange(effectiveState, values);
  const definedKeys = (Object.keys(current) as Array<keyof ElementStyle>).filter(
    (key) => current[key] !== undefined && current[key] !== "",
  );

  return (
    <div className="space-y-3">
      {!hideStates && (
        <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1">
          {STATE_LABELS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setState(item.id)}
              className={`rounded px-1.5 py-1 text-[9px] font-bold uppercase ${
                state === item.id
                  ? "bg-white text-indigo-600 shadow"
                  : "text-slate-500 hover:text-slate-700"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}

      {!hideStates && STATE_HINTS[effectiveState] && (
        <p className="rounded-lg border border-indigo-100 bg-indigo-50 px-2 py-1.5 text-[9px] leading-relaxed text-indigo-700">
          {STATE_HINTS[effectiveState]}
        </p>
      )}

      <div className="space-y-2">
        <VariableApplier
          onChange={(patch) => onChange(effectiveState, patch)}
          onManage={onManageVariables}
        />
      </div>

      <div className="space-y-2">
        <div className={labelClass}>{__("Tipografia")}</div>
        <FontSelector
          value={String(current.fontFamily || "")}
          onChange={(value) => patch({ fontFamily: value })}
        />
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className={labelClass}>{__("Tamano")}</label>
            <input
              list="vb-class-font-sizes"
              value={String(current.fontSize || "")}
              onChange={(e) => patch({ fontSize: e.target.value })}
              placeholder="heredado"
              className={fieldClass}
            />
            <datalist id="vb-class-font-sizes">
              {FONT_SIZES.map((size) => (
                <option key={size.value} value={size.value} />
              ))}
            </datalist>
          </div>
          <SelectControl
            label={__("Peso")}
            value={String(current.fontWeight || "")}
            onChange={(value) => patch({ fontWeight: value })}
            options={[{ label: "Heredado", value: "" }, ...FONT_WEIGHTS]}
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <TextField
            label={__("Altura de linea")}
            value={current.lineHeight as string}
            onChange={(value) => patch({ lineHeight: value })}
          />
          <TextField
            label={__("Letter spacing")}
            value={current.letterSpacing as string}
            onChange={(value) => patch({ letterSpacing: value })}
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <SelectControl
            label={__("Alineacion")}
            value={String(current.textAlign || "")}
            onChange={(value) => patch({ textAlign: value as ElementStyle["textAlign"] })}
            options={[
              { label: "Heredado", value: "" },
              { label: "Izquierda", value: "left" },
              { label: "Centro", value: "center" },
              { label: "Derecha", value: "right" },
              { label: "Justificado", value: "justify" },
            ]}
          />
          <SelectControl
            label={__("Transformacion")}
            value={String(current.textTransform || "")}
            onChange={(value) =>
              patch({ textTransform: value as ElementStyle["textTransform"] })
            }
            options={[
              { label: "Heredado", value: "" },
              { label: "Ninguna", value: "none" },
              { label: "Mayusculas", value: "uppercase" },
              { label: "Minusculas", value: "lowercase" },
              { label: "Capitalizar", value: "capitalize" },
            ]}
          />
        </div>
        <SelectControl
          label={__("Decoracion")}
          value={String(current.textDecoration || "")}
          onChange={(value) =>
            patch({ textDecoration: value as ElementStyle["textDecoration"] })
          }
          options={[
            { label: "Heredado", value: "" },
            { label: "Ninguna", value: "none" },
            { label: "Subrayado", value: "underline" },
            { label: "Tachado", value: "line-through" },
          ]}
        />
      </div>

      <div className="space-y-2 border-t border-slate-100 pt-3">
        <div className={labelClass}>{__("Colores")}</div>
        <div className="grid grid-cols-2 gap-2">
          <ColorPicker
            label={__("Fondo")}
            value={String(current.backgroundColor || "transparent")}
            onChange={(value) => patch({ backgroundColor: value })}
          />
          <ColorPicker
            label={__("Texto")}
            value={String(current.textColor || "")}
            onChange={(value) => patch({ textColor: value })}
          />
        </div>
      </div>

      <div className="space-y-2 border-t border-slate-100 pt-3">
        <div className={labelClass}>{__("Espaciado")}</div>
        <div className="grid grid-cols-4 gap-1.5">
          {(["paddingTop", "paddingRight", "paddingBottom", "paddingLeft"] as const).map((key) => (
            <div key={key}>
              <TextField
                label={key.replace("padding", "P")}
                value={current[key] as string}
                onChange={(value) => patch({ [key]: value })}
              />
            </div>
          ))}
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {(["marginTop", "marginRight", "marginBottom", "marginLeft"] as const).map((key) => (
            <div key={key}>
              <TextField
                label={key.replace("margin", "M")}
                value={current[key] as string}
                onChange={(value) => patch({ [key]: value })}
              />
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-2 border-t border-slate-100 pt-3">
        <div className={labelClass}>{__("Borde")}</div>
        <div className="grid grid-cols-2 gap-2">
          <TextField
            label={__("Ancho")}
            value={current.borderWidth as string}
            onChange={(value) => patch({ borderWidth: value })}
          />
          <SelectControl
            label={__("Estilo")}
            value={String(current.borderStyle || "")}
            onChange={(value) =>
              patch({ borderStyle: value as ElementStyle["borderStyle"] })
            }
            options={[{ label: "Heredado", value: "" }, ...BORDER_STYLES]}
          />
          <ColorPicker
            label={__("Color")}
            value={String(current.borderColor || "")}
            onChange={(value) => patch({ borderColor: value })}
          />
          <TextField
            label={__("Radio")}
            value={current.borderRadius as string}
            onChange={(value) => patch({ borderRadius: value })}
          />
        </div>
      </div>

      <div className="space-y-2 border-t border-slate-100 pt-3">
        <div className={labelClass}>{__("Efectos")}</div>
        <SelectControl
          label={__("Sombra")}
          value={String(current.boxShadow || "")}
          onChange={(value) => patch({ boxShadow: value })}
          options={[{ label: "Heredado", value: "" }, ...BOX_SHADOWS]}
        />
        <div className="grid grid-cols-2 gap-2">
          <TextField
            label={__("Opacidad")}
            value={current.opacity as string}
            onChange={(value) => patch({ opacity: value })}
            placeholder="1"
          />
          <TextField
            label={__("Max width")}
            value={current.maxWidth as string}
            onChange={(value) => patch({ maxWidth: value })}
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <TextField
            label={__("Gap")}
            value={current.gap as string}
            onChange={(value) => patch({ gap: value })}
          />
          <TextField
            label={__("Background image")}
            value={current.backgroundImage as string}
            onChange={(value) => patch({ backgroundImage: value })}
            placeholder="https://... o gradient"
          />
        </div>
      </div>

      {definedKeys.length > 0 && (
        <div className="border-t border-slate-100 pt-3">
          <div className={labelClass}>{__("Propiedades definidas (")}{definedKeys.length})</div>
          <div className="flex flex-wrap gap-1">
            {definedKeys.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => onUnset(effectiveState, key)}
                className="flex items-center space-x-1 rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[9px] text-slate-600 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                title={__("Quitar esta propiedad de la clase")}
              >
                <span>{key}</span>
                <X className="h-2.5 w-2.5" />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
