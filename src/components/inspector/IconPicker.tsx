import React, { useEffect, useRef, useState } from "react";
import { ChevronDown, ImageOff, Shapes } from "lucide-react";
import { useThemeStore } from "../../store/themeStore";
import { __ } from "../../i18n";

interface IconPickerProps {
  value?: string;
  onChange: (value: string) => void;
  label?: string;
}

export function IconPicker({ value = "", onChange, label }: IconPickerProps) {
  const icons = useThemeStore((state) => state.design.customIcons);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const selected = icons.find((icon) => icon.id === value);

  useEffect(() => {
    function handleClick(event: MouseEvent) {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  return (
    <div className="relative" ref={ref}>
      {label && (
        <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-500">
          {label}
        </label>
      )}
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        className="flex w-full items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-700 hover:border-indigo-300"
      >
        <span className="flex min-w-0 items-center gap-2">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-indigo-50 text-indigo-600">
            {selected ? (
              <span className="vb-icon-preview flex h-4 w-4 items-center justify-center" dangerouslySetInnerHTML={{ __html: selected.svg }} />
            ) : (
              <ImageOff className="h-3.5 w-3.5" />
            )}
          </span>
          <span className="truncate">{selected?.name || "Sin icono"}</span>
        </span>
        <ChevronDown className={`h-3.5 w-3.5 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="absolute left-0 top-full z-50 mt-1 w-full rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
          {icons.length === 0 ? (
            <div className="px-2 py-3 text-center text-[10px] leading-relaxed text-slate-500">
              <Shapes className="mx-auto mb-1 h-4 w-4 text-slate-300" />
              {__("No hay iconos personalizados. Súbelos en Ajustes del sitio → Iconos.")}
            </div>
          ) : (
            <div className="grid grid-cols-5 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onChange("");
                  setOpen(false);
                }}
                className={`flex h-9 items-center justify-center rounded-lg border text-[9px] font-semibold ${
                  value === "" ? "border-indigo-400 bg-indigo-50 text-indigo-700" : "border-slate-200 text-slate-500 hover:border-indigo-200"
                }`}
                title={__("Sin icono")}
              >
                {__("Ninguno")}
              </button>
              {icons.map((icon) => (
                <button
                  key={icon.id}
                  type="button"
                  onClick={() => {
                    onChange(icon.id);
                    setOpen(false);
                  }}
                  className={`flex h-9 items-center justify-center rounded-lg border p-1.5 ${
                    value === icon.id ? "border-indigo-400 bg-indigo-50 text-indigo-700" : "border-slate-200 text-slate-600 hover:border-indigo-200"
                  }`}
                  title={icon.name}
                >
                  <span className="vb-icon-preview flex h-5 w-5 items-center justify-center" dangerouslySetInnerHTML={{ __html: icon.svg }} />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
