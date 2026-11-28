import React, { useState } from "react";
import {
  Boxes,
  Copy,
  Layers,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import type { PageElement } from "../types";
import {
  collectOverrideTargets,
  useComponentsStore,
} from "../store/componentsStore";
import { useGlobalsStore } from "../store/globalsStore";
import { __ } from "../i18n";

function countInstances(elements: PageElement[], componentId: string): number {
  let total = 0;
  const walk = (list: PageElement[]) => {
    for (const element of list) {
      if (element.type === ("component" as any) && element.content.componentId === componentId) {
        total += 1;
      }
      if (element.children?.length) walk(element.children);
    }
  };
  walk(elements);
  return total;
}

export function ComponentsManagerModal({
  isOpen,
  onClose,
  elements = [],
  selection = [],
  onInsertComponent,
  onEditComponent,
  onInsertGlobal,
  onCreated,
}: {
  isOpen: boolean;
  onClose: () => void;
  elements?: PageElement[];
  selection?: PageElement[];
  onInsertComponent?: (componentId: string) => void;
  onEditComponent?: (componentId: string) => void;
  onInsertGlobal?: (globalId: string) => void;
  onCreated?: (componentId: string) => void;
}) {
  const components = useComponentsStore((state) => state.components);
  const createComponent = useComponentsStore((state) => state.createComponent);
  const deleteComponent = useComponentsStore((state) => state.deleteComponent);
  const globals = useGlobalsStore((state) => state.globals);

  const [tab, setTab] = useState<"components" | "globals">("components");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  if (!isOpen) return null;

  const handleCreate = async () => {
    if (!selection.length) return;
    setBusy(true);
    const created = await createComponent(name.trim() || "Componente", selection);
    setBusy(false);
    if (created) {
      setName("");
      onCreated?.(created.id);
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/50 p-4 pt-14"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[82vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-5 py-3">
          <div className="flex items-center space-x-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-100 text-indigo-600">
              <Boxes className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-800">{__("Componentes y widgets globales")}</h2>
              <p className="text-[10px] text-slate-500">
                {__("Instancias sincronizadas con overrides por instancia")}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-600"
            title={__("Cerrar")}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex border-b border-slate-100 px-3">
          {[
            { id: "components" as const, label: "Componentes", count: components.length },
            { id: "globals" as const, label: "Widgets globales", count: globals.length },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex items-center gap-1 border-b-2 px-3 py-2 text-[10px] font-bold uppercase tracking-wider ${
                tab === item.id
                  ? "border-indigo-600 text-indigo-600"
                  : "border-transparent text-slate-400 hover:text-slate-600"
              }`}
            >
              {item.label}
              <span className="rounded-full bg-slate-200 px-1.5 text-[8px] text-slate-600">{item.count}</span>
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {tab === "components" && (
            <div className="space-y-4">
              <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 p-3">
                <div className="mb-2 text-[10px] font-bold uppercase tracking-wider text-indigo-700">
                  {__("Crear componente desde seleccion")}
                </div>
                <p className="mb-2 text-[10px] text-indigo-900/70">
                  {selection.length
                    ? `${selection.length} elemento(s) seleccionado(s).`
                    : "Selecciona uno o varios elementos en el canvas para crear un componente."}
                </p>
                <div className="flex gap-1">
                  <input
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder={__("Nombre del componente")}
                    className="min-w-0 flex-1 rounded-lg border border-indigo-200 bg-white px-2 py-1.5 text-[11px] text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                  <button
                    type="button"
                    onClick={handleCreate}
                    disabled={!selection.length || busy}
                    className="flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-[10px] font-semibold text-white hover:bg-indigo-700 disabled:opacity-40"
                  >
                    <Plus className="h-3 w-3" />
                    {busy ? "Creando..." : "Crear"}
                  </button>
                </div>
              </div>

              {components.length === 0 && (
                <div className="py-8 text-center text-[11px] text-slate-400">
                  {__("Aun no hay componentes. Selecciona elementos y crea el primero.")}
                </div>
              )}

              <div className="space-y-1">
                {components.map((component) => {
                  const usage = countInstances(elements, component.id);
                  const targets = collectOverrideTargets(component.elements).length;
                  return (
                    <div
                      key={component.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-[12px] font-semibold text-slate-700">
                          {component.title}
                        </div>
                        <div className="text-[9px] text-slate-400">
                          {component.elements.length} bloque(s) · {targets} override(s) · {usage} instancia(s)
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            onInsertComponent?.(component.id);
                            onClose();
                          }}
                          className="flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-[10px] font-semibold text-white hover:bg-indigo-700"
                        >
                          <Copy className="h-3 w-3" />
                          {__("Insertar")}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onEditComponent?.(component.id);
                            onClose();
                          }}
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:border-indigo-300 hover:text-indigo-600"
                          title={__("Editar componente")}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            if (window.confirm(`Eliminar el componente "${component.title}"? Las instancias quedaran sin origen.`)) {
                              await deleteComponent(component.id);
                            }
                          }}
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-400 hover:border-red-200 hover:text-red-500"
                          title={__("Eliminar componente")}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === "globals" && (
            <div className="space-y-1">
              {globals.length === 0 && (
                <div className="py-8 text-center text-[11px] text-slate-400">
                  {__("No hay widgets globales. Usa clic derecho → “Hacer widget global”.")}
                </div>
              )}
              {globals.map((global) => (
                <div
                  key={global.globalId}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <Layers className="h-4 w-4 shrink-0 text-emerald-500" />
                    <div className="min-w-0">
                      <div className="truncate text-[12px] font-semibold text-slate-700">
                        {global.title}
                      </div>
                      <code className="block truncate text-[9px] text-slate-400">
                        {global.globalId}
                      </code>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onInsertGlobal?.(global.globalId);
                      onClose();
                    }}
                    className="flex shrink-0 items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[10px] font-semibold text-emerald-700 hover:bg-emerald-100"
                  >
                    <Copy className="h-3 w-3" />
                    {__("Insertar")}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end border-t border-slate-100 bg-slate-50 px-5 py-2.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-slate-900 px-4 py-1.5 text-[11px] font-semibold text-white hover:bg-slate-800"
          >
            {__("Listo")}
          </button>
        </div>
      </div>
    </div>
  );
}
