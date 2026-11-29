import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  Boxes,
  Command,
  CornerDownLeft,
  FileText,
  LayoutTemplate,
  Newspaper,
  Search,
  Settings,
  X,
  Zap,
} from "lucide-react";
import { finderRegistry, type FinderCategory } from "../finder/FinderRegistry";
import { __ } from "../i18n";
import { useModalA11y } from "./ui/useModalA11y";

interface FinderProps {
  isOpen: boolean;
  onClose: () => void;
}

const CATEGORY_META: Record<FinderCategory, { label: string; icon: React.ComponentType<{ className?: string }>; className: string }> = {
  page: { label: "Página", icon: FileText, className: "bg-sky-100 text-sky-700" },
  post: { label: "Entrada", icon: Newspaper, className: "bg-emerald-100 text-emerald-700" },
  template: { label: "Plantilla", icon: LayoutTemplate, className: "bg-violet-100 text-violet-700" },
  widget: { label: "Widget", icon: Boxes, className: "bg-indigo-100 text-indigo-700" },
  setting: { label: "Ajuste", icon: Settings, className: "bg-amber-100 text-amber-700" },
  action: { label: "Acción", icon: Zap, className: "bg-slate-100 text-slate-600" },
};

export const Finder: React.FC<FinderProps> = ({ isOpen, onClose }) => {
  const commands = useSyncExternalStore(finderRegistry.subscribe, finderRegistry.getSnapshot, finderRegistry.getSnapshot);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const results = useMemo(() => finderRegistry.search(query), [commands, query]);

  useEffect(() => {
    if (!isOpen) return;
    setQuery("");
    setActiveIndex(0);
    const timer = window.setTimeout(() => inputRef.current?.focus(), 30);
    return () => window.clearTimeout(timer);
  }, [isOpen]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!isOpen) return;
    const element = document.getElementById(`finder-result-${activeIndex}`);
    element?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, isOpen]);

  const { dialogRef } = useModalA11y({ open: isOpen, onClose });

  if (!isOpen) return null;

  const execute = (index = activeIndex) => {
    const command = results[index];
    if (!command) return;
    onClose();
    try {
      Promise.resolve(command.run()).catch((error) => console.error("Finder command failed", error));
    } catch (error) {
      console.error("Finder command failed", error);
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((current) => (results.length ? (current + 1) % results.length : 0));
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((current) => (results.length ? (current - 1 + results.length) % results.length : 0));
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      execute();
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
    }
  };

  return (
    <div
      ref={dialogRef}
      className="fixed inset-0 z-[100000] flex items-start justify-center bg-slate-950/55 p-4 pt-[10vh] backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={__("Buscador global")}
    >
      <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-3">
          <Search className="h-5 w-5 shrink-0 text-indigo-500" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={__("Buscar páginas, entradas, plantillas, widgets o ajustes...")}
            className="min-w-0 flex-1 border-0 bg-transparent text-sm text-slate-800 outline-none placeholder:text-[color:var(--vbe-muted)]"
            aria-label={__("Buscar en Velocita")}
            role="combobox"
            aria-expanded={results.length > 0}
            aria-controls="vbe-finder-results"
            aria-autocomplete="list"
            aria-activedescendant={results.length > 0 ? `finder-result-${activeIndex}` : undefined}
            autoComplete="off"
            spellCheck={false}
          />
          {query ? (
            <button
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                setQuery("");
                inputRef.current?.focus();
              }}
              className="vbe-iconbtn vbe-iconbtn-sm"
              aria-label={__("Limpiar búsqueda")}
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            <span className="hidden items-center gap-1 rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-semibold vbe-text-muted sm:flex">
              <Command className="h-3 w-3" /> K
            </span>
          )}
        </div>

        <span className="sr-only" role="status" aria-live="polite">
          {results.length} {__("resultados")}
        </span>
        <div id="vbe-finder-results" className="max-h-[56vh] overflow-y-auto p-2" role="listbox" aria-label={__("Resultados")}>
          {results.length === 0 ? (
            <div className="px-4 py-12 text-center text-sm vbe-text-muted">
              No hay resultados para <strong className="text-slate-700">“{query}”</strong>.
              <p className="mt-1 text-xs vbe-text-muted">{__("Prueba con una página, “sitio”, “popup” o el nombre de un widget.")}</p>
            </div>
          ) : (
            results.map((command, index) => {
              const meta = CATEGORY_META[command.category];
              const Icon = meta.icon;
              const isActive = index === activeIndex;
              return (
                <button
                  key={command.id}
                  id={`finder-result-${index}`}
                  type="button"
                  role="option"
                  aria-selected={isActive}
                  onMouseEnter={() => setActiveIndex(index)}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => execute(index)}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-start transition-colors ${
                    isActive ? "bg-indigo-50 ring-1 ring-indigo-200" : "hover:bg-slate-50"
                  }`}
                >
                  <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${meta.className}`}>
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-slate-800">{command.title}</span>
                    {command.description && <span className="block truncate text-[11px] vbe-text-muted">{command.description}</span>}
                  </span>
                  <span className="hidden shrink-0 rounded bg-white px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide vbe-text-muted ring-1 ring-slate-200 sm:block">
                    {meta.label}
                  </span>
                  {command.shortcut && (
                    <span className="hidden shrink-0 rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-semibold vbe-text-muted md:block">
                      {command.shortcut}
                    </span>
                  )}
                  {isActive && <CornerDownLeft className="h-3.5 w-3.5 shrink-0 text-indigo-500" />}
                </button>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-4 py-2 text-[10px] vbe-text-muted">
          <span>{results.length} resultado{results.length === 1 ? "" : "s"}</span>
          <span className="flex items-center gap-3">
            <span><kbd className="rounded border border-slate-200 bg-white px-1">↑</kbd> <kbd className="rounded border border-slate-200 bg-white px-1">↓</kbd> navegar</span>
            <span><kbd className="rounded border border-slate-200 bg-white px-1">↵</kbd> abrir</span>
            <span><kbd className="rounded border border-slate-200 bg-white px-1">Esc</kbd> cerrar</span>
          </span>
        </div>
      </div>
    </div>
  );
};
