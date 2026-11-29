import React from "react";
import { AlignLeft, AlignCenter, AlignRight, AlignJustify } from "lucide-react";

interface Props {
  value: string;
  onChange: (value: string) => void;
  label?: string;
}

const options = [
  { value: "left", icon: AlignLeft, label: "Izquierda" },
  { value: "center", icon: AlignCenter, label: "Centro" },
  { value: "right", icon: AlignRight, label: "Derecha" },
  { value: "justify", icon: AlignJustify, label: "Justificar" },
];

export default function AlignmentControl({ value, onChange, label }: Props) {
  return (
    <div className="space-y-1.5">
      {label && (
        <span className="text-[10px] text-slate-600 font-bold uppercase tracking-wider block">
          {label}
        </span>
      )}
      <div role="group" aria-label={label || "Alineación"} className="flex bg-slate-100 rounded-lg p-0.5">
        {options.map((o) => {
          const Icon = o.icon;
          return (
            <button
              key={o.value}
              type="button"
              onClick={() => onChange(o.value)}
              aria-label={o.label}
              aria-pressed={value === o.value}
              className={`flex-1 flex items-center justify-center py-1.5 rounded-md transition-colors cursor-pointer ${
                value === o.value
                  ? "bg-white text-indigo-600 shadow-sm"
                  : "text-slate-500 hover:text-slate-700"
              }`}
              title={o.label}
            >
              <Icon aria-hidden="true" className="w-3.5 h-3.5" />
            </button>
          );
        })}
      </div>
    </div>
  );
}
