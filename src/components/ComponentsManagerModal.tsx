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
import { useModalA11y } from "./ui/useModalA11y";
import { confirmDialog } from "../utils/dialogs";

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
  const { dialogRef } = useModalA11y({ open: isOpen, onClose });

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
      className="vbe-overlay"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="vbe-components-title"
        tabIndex={-1}
        className="vbe-modal max-w-3xl outline-none"
      >
        <div className="vbe-modal-header">
          <div className="flex items-center gap-2.5">
            <div className="vbe-modal-icon">
              <Boxes aria-hidden="true" className="h-4 w-4" />
            </div>
            <div>
              <h2 id="vbe-components-title" className="vbe-modal-title">{__("Componentes y widgets globales")}</h2>
              <p className="vbe-modal-sub">
                {__("Instancias sincronizadas con overrides por instancia")}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="vbe-iconbtn ms-auto"
            title={__("Cerrar")}
            aria-label={__("Cerrar")}
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>

        <div className="px-4 pt-2">
          <div role="tablist" aria-label={__("Componentes y widgets globales")} className="vbe-tabs-underline">
            {[
              { id: "components" as const, label: "Componentes", count: components.length },
              { id: "globals" as const, label: "Widgets globales", count: globals.length },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                id={`vbe-components-tab-${item.id}`}
                aria-selected={tab === item.id}
                aria-controls="vbe-components-panel"
                onClick={() => setTab(item.id)}
                className={`vbe-tab-underline ${tab === item.id ? "is-active" : ""}`}
              >
                {item.label}
                <span className="vbe-badge">{item.count}</span>
              </button>
            ))}
          </div>
        </div>

        <div
          className="vbe-modal-body"
          id="vbe-components-panel"
          role="tabpanel"
          aria-labelledby={`vbe-components-tab-${tab}`}
        >
          {tab === "components" && (
            <div className="space-y-4">
              <div className="vbe-card space-y-2 p-3">
                <div className="vbe-section-title">
                  {__("Crear componente desde seleccion")}
                </div>
                <p className="vbe-help">
                  {selection.length
                    ? `${selection.length} elemento(s) seleccionado(s).`
                    : "Selecciona uno o varios elementos en el canvas para crear un componente."}
                </p>
                <div className="flex gap-1">
                  <input
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder={__("Nombre del componente")}
                    className="vbe-field min-w-0 flex-1"
                  />
                  <button
                    type="button"
                    onClick={handleCreate}
                    disabled={!selection.length || busy}
                    className="vbe-btn vbe-btn-sm vbe-btn-primary"
                  >
                    <Plus aria-hidden="true" className="h-3 w-3" />
                    {busy ? "Creando..." : "Crear"}
                  </button>
                </div>
              </div>

              {components.length === 0 && (
                <div className="vbe-empty">
                  <Boxes aria-hidden="true" className="vbe-empty-icon h-5 w-5" />
                  <p className="vbe-empty-text">
                    {__("Aun no hay componentes. Selecciona elementos y crea el primero.")}
                  </p>
                </div>
              )}

              <div className="space-y-1.5">
                {components.map((component) => {
                  const usage = countInstances(elements, component.id);
                  const targets = collectOverrideTargets(component.elements).length;
                  return (
                    <div
                      key={component.id}
                      className="vbe-row-item"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-[12px] font-semibold text-[color:var(--vbe-text)]">
                          {component.title}
                        </div>
                        <div className="vbe-help">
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
                          className="vbe-btn vbe-btn-xs vbe-btn-primary"
                        >
                          <Copy aria-hidden="true" className="h-3 w-3" />
                          {__("Insertar")}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onEditComponent?.(component.id);
                            onClose();
                          }}
                          className="vbe-iconbtn vbe-iconbtn-sm"
                          title={__("Editar componente")}
                          aria-label={__("Editar componente")}
                        >
                          <Pencil aria-hidden="true" className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const confirmed = await confirmDialog({
                              title: __("Eliminar componente"),
                              message: `${__("¿Eliminar el componente")} "${component.title}"? ${__("Las instancias quedarán sin origen.")}`,
                              confirmLabel: __("Eliminar"),
                              danger: true,
                            });
                            if (confirmed) {
                              await deleteComponent(component.id);
                            }
                          }}
                          className="vbe-iconbtn vbe-iconbtn-sm is-danger"
                          title={__("Eliminar componente")}
                          aria-label={__("Eliminar componente")}
                        >
                          <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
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
                <div className="vbe-empty">
                  <Layers aria-hidden="true" className="vbe-empty-icon h-5 w-5" />
                  <p className="vbe-empty-text">
                    {__("No hay widgets globales. Usa clic derecho → “Hacer widget global”.")}
                  </p>
                </div>
              )}
              {globals.map((global) => (
                <div
                  key={global.globalId}
                  className="vbe-row-item"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <Layers aria-hidden="true" className="h-4 w-4 shrink-0 text-[color:var(--vbe-success)]" />
                    <div className="min-w-0">
                      <div className="truncate text-[12px] font-semibold text-[color:var(--vbe-text)]">
                        {global.title}
                      </div>
                      <code className="vbe-mono block truncate">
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
                    className="vbe-btn vbe-btn-xs shrink-0"
                  >
                    <Copy aria-hidden="true" className="h-3 w-3" />
                    {__("Insertar")}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="vbe-modal-footer is-end">
          <button
            type="button"
            onClick={onClose}
            className="vbe-btn vbe-btn-sm"
          >
            {__("Listo")}
          </button>
        </div>
      </div>
    </div>
  );
}
