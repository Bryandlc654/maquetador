import React from "react";
import { AlignLeft, AlignCenter, AlignRight, AlignJustify } from "lucide-react";

interface Props {
  value: string;
  onChange: (value: string) => void;
  label?: string;
}

const options = [
  { value: "left", icon: AlignLeft },
  { value: "center", icon: AlignCenter },
  { value: "right", icon: AlignRight },
  { value: "justify", icon: AlignJustify },
];

export default function AlignmentControl({ value, onChange, label }: Props) {
  return (
    <div className="space-y-1.5">
      {label && (
        <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
          {label}
        </label>
      )}
      <div className="flex bg-slate-100 rounded-lg p-0.5">
        {options.map((o) => {
          const Icon = o.icon;
          return (
            <button
              key={o.value}
              onClick={() => onChange(o.value)}
              className={`flex-1 flex items-center justify-center py-1.5 rounded-md transition-colors cursor-pointer ${
                value === o.value
                  ? "bg-white text-indigo-600 shadow-sm"
                  : "text-slate-500 hover:text-slate-700"
              }`}
              title={o.value}
            >
              <Icon className="w-3.5 h-3.5" />
            </button>
          );
        })}
      </div>
    </div>
  );
}
