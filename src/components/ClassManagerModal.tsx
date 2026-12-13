import React, { useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Boxes,
  Copy,
  Plus,
  Save,
  Trash2,
  X,
} from "lucide-react";
import type { ElementStyle, PageElement } from "../types";
import {
  countClassUsage,
  findClass,
  saveGlobalClassesNow,
  useClassesStore,
} from "../store/classesStore";
import { buildInlineStyle } from "../utils/styleBuilder";
import ClassStyleEditor, { type ClassStateName } from "./inspector/ClassStyleEditor";
import { __ } from "../i18n";
import { useModalA11y } from "./ui/useModalA11y";
import { confirmDialog } from "../utils/dialogs";

type Device = "desktop" | "tablet" | "mobile";

const DEVICE_LABELS: Array<{ id: Device; label: string }> = [
  { id: "desktop", label: "Escritorio" },
  { id: "tablet", label: "Tablet" },
  { id: "mobile", label: "Movil" },
];

export function ClassManagerModal({
  isOpen,
  onClose,
  elements = [],
  onManageVariables,
}: {
  isOpen: boolean;
  onClose: () => void;
  elements?: PageElement[];
  onManageVariables?: () => void;
}) {
  const classes = useClassesStore((state) => state.classes);
  const createClass = useClassesStore((state) => state.createClass);
  const renameClass = useClassesStore((state) => state.renameClass);
  const duplicateClass = useClassesStore((state) => state.duplicateClass);
  const deleteClass = useClassesStore((state) => state.deleteClass);
  const moveClass = useClassesStore((state) => state.moveClass);
  const updateClassStyles = useClassesStore((state) => state.updateClassStyles);
  const updateClassResponsive = useClassesStore((state) => state.updateClassResponsive);

  const [selectedId, setSelectedId] = useState<string>("");
  const [device, setDevice] = useState<Device>("desktop");
  const [newName, setNewName] = useState("");
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "error" | "local">("idle");
  const { dialogRef } = useModalA11y({ open: isOpen, onClose });

  const isWP = typeof window !== "undefined" && !!(window as any).velocita_wp_config?.ajax_url;
  const canEdit =
    typeof window !== "undefined" &&
    (window as any).velocita_wp_config?.global_classes_can_edit !== false;

  useEffect(() => {
    if (!isOpen) return;
    if (selectedId && findClass(classes, selectedId)) return;
    setSelectedId(classes[0]?.id || "");
  }, [classes, isOpen, selectedId]);

  if (!isOpen) return null;

  const selected = findClass(classes, selectedId);

  const handleSave = async () => {
    if (!isWP) {
      setSaveStatus("local");
      return;
    }
    setSaveStatus("saving");
    const ok = await saveGlobalClassesNow();
    setSaveStatus(ok ? "saved" : "error");
  };

  const handleCreate = () => {
    const name = newName.trim() || `Clase ${classes.length + 1}`;
    const created = createClass(name);
    setSelectedId(created.id);
    setNewName("");
  };

  const handleUnset = (state: ClassStateName, key: keyof ElementStyle) => {
    if (!selected) return;
    if (device === "desktop") {
      updateClassStyles(selected.id, state, { [key]: "" } as Partial<ElementStyle>);
    } else {
      updateClassResponsive(selected.id, device, { [key]: "" } as Partial<ElementStyle>);
    }
  };

  const editorStyles = selected
    ? device === "desktop"
      ? selected.styles
      : selected.responsive[device]
    : {};

  return (
    <div
      className="vbe-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="vbe-classes-title"
        tabIndex={-1}
        className="vbe-modal max-w-5xl outline-none"
      >
        <div className="vbe-modal-header">
          <div className="flex items-center gap-2.5">
            <div className="vbe-modal-icon">
              <Boxes aria-hidden="true" className="h-4 w-4" />
            </div>
            <div>
              <h2 id="vbe-classes-title" className="vbe-modal-title">{__("Administrador de clases")}</h2>
              <p className="vbe-modal-sub">
                {__("Clases globales reutilizables, una sola emision de CSS por clase")}
              </p>
            </div>
          </div>
          <div className="ms-auto flex items-center gap-2">
            <span className="vbe-help">
              {!isWP
                ? "Guardado local"
                : !canEdit
                  ? "Solo lectura"
                  : saveStatus === "saving"
                    ? "Guardando..."
                    : saveStatus === "saved"
                      ? "Guardado"
                      : saveStatus === "error"
                        ? "Error al guardar"
                        : "Auto-guardado"}
            </span>
            <button
              type="button"
              onClick={handleSave}
              disabled={!isWP || !canEdit || saveStatus === "saving"}
              className="vbe-btn vbe-btn-sm vbe-btn-primary"
            >
              <Save aria-hidden="true" className="h-3.5 w-3.5" />
              <span>{__("Guardar")}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="vbe-iconbtn"
              title={__("Cerrar")}
              aria-label={__("Cerrar")}
            >
              <X aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>
        </div>

        {!canEdit && (
          <div className="border-b border-amber-200 bg-amber-50 px-5 py-2 text-[11px] text-amber-800">
            {__("Solo los usuarios con permiso de edicion de tema pueden guardar clases globales.")}
          </div>
        )}

        <div className="vbe-modal-body is-flush">
        <fieldset disabled={!canEdit} className="vbe-split flex min-h-0 flex-1">
          <div className="vbe-split-side flex w-72 shrink-0 flex-col border-e border-slate-100">
            <div className="flex items-center space-x-1 border-b border-slate-100 p-3">
              <input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleCreate();
                }}
                placeholder={__("Nombre de la nueva clase")}
                className="vbe-field min-w-0 flex-1 text-[11px]"
              />
              <button
                type="button"
                onClick={handleCreate}
                className="vbe-iconbtn is-primary"
                title={__("Crear clase")}
                aria-label={__("Crear clase")}
              >
                <Plus aria-hidden="true" className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-2">
              {classes.length === 0 && (
                <div className="vbe-empty">
                  <p className="vbe-empty-text">
                    {__("Aun no hay clases. Crea la primera para reutilizar estilos entre elementos.")}
                  </p>
                </div>
              )}
              {classes.map((cls, index) => {
                const active = cls.id === selectedId;
                const usage = countClassUsage(elements, cls.id);
                return (
                  <div
                    key={cls.id}
                    className={`vbe-page-row group ${active ? "is-active" : ""}`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedId(cls.id)}
                      className="block min-w-0 flex-1 text-start"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-[11px] font-semibold text-[color:var(--vbe-text)]">
                          {cls.name}
                        </span>
                        <span className="vbe-badge shrink-0">
                          {usage}
                        </span>
                      </div>
                      <code className="vbe-mono block truncate">
                        .vb-class-{cls.id}
                      </code>
                    </button>
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => moveClass(cls.id, "up")}
                        disabled={index === 0}
                        className="vbe-iconbtn vbe-iconbtn-sm"
                        title={__("Subir prioridad")}
                        aria-label={__("Subir prioridad")}
                      >
                        <ArrowUp aria-hidden="true" className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveClass(cls.id, "down")}
                        disabled={index === classes.length - 1}
                        className="vbe-iconbtn vbe-iconbtn-sm"
                        title={__("Bajar prioridad")}
                        aria-label={__("Bajar prioridad")}
                      >
                        <ArrowDown aria-hidden="true" className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const copy = duplicateClass(cls.id);
                          if (copy) setSelectedId(copy.id);
                        }}
                        className="vbe-iconbtn vbe-iconbtn-sm"
                        title={__("Duplicar")}
                        aria-label={__("Duplicar")}
                      >
                        <Copy aria-hidden="true" className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          void confirmDialog({
                            title: __("Eliminar clase"),
                            message: `${__("¿Eliminar la clase")} "${cls.name}"?`,
                            confirmLabel: __("Eliminar"),
                            danger: true,
                          }).then((confirmed) => {
                            if (confirmed) deleteClass(cls.id);
                          });
                        }}
                        className="vbe-iconbtn vbe-iconbtn-sm is-danger"
                        title={__("Eliminar")}
                        aria-label={__("Eliminar")}
                      >
                        <Trash2 aria-hidden="true" className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="border-t border-[color:var(--vbe-border)] p-3">
              <p className="vbe-help">
                {__("El orden define la prioridad: las clases mas abajo sobrescriben a las anteriores.")}
              </p>
            </div>
          </div>

          <div className="min-w-0 flex-1 overflow-y-auto p-4">
            {!selected ? (
              <div className="flex h-full items-center justify-center text-center text-[11px] vbe-text-muted">
                {__("Selecciona o crea una clase para editarla.")}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-[1fr_auto] items-end gap-2">
                  <div>
                    <label className="vbe-label">
                      {__("Nombre de la clase")}
                    </label>
                    <input
                      value={selected.name}
                      onChange={(e) => renameClass(selected.id, e.target.value)}
                      className="vbe-field text-[12px] font-semibold"
                    />
                  </div>
                  <code className="vbe-code">
                    .vb-class-{selected.id}
                  </code>
                </div>

                <div className="vbe-tabs">
                  {DEVICE_LABELS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setDevice(item.id)}
                      aria-pressed={device === item.id}
                      className={`vbe-tab ${device === item.id ? "is-active" : ""}`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <ClassStyleEditor
                  styles={editorStyles}
                  hover={device === "desktop" ? selected.hover : undefined}
                  active={device === "desktop" ? selected.active : undefined}
                  focus={device === "desktop" ? selected.focus : undefined}
                  visited={device === "desktop" ? selected.visited : undefined}
                  checked={device === "desktop" ? selected.checked : undefined}
                  hideStates={device !== "desktop"}
                  onManageVariables={onManageVariables}
                  onChange={(state, patch) => {
                    if (device === "desktop") {
                      updateClassStyles(selected.id, state, patch);
                    } else {
                      updateClassResponsive(selected.id, device, patch);
                    }
                  }}
                  onUnset={handleUnset}
                />

                <div className="vbe-card space-y-2 p-3">
                  <div className="vbe-section-title">
                    {__("Vista previa")}
                  </div>
                  <div
                    style={buildInlineStyle(selected.styles as ElementStyle)}
                    className="vbe-surface rounded-lg border border-[color:var(--vbe-border)] p-3"
                  >
                    <div className="text-sm font-semibold">{__("Texto de ejemplo")}</div>
                    <p className="text-xs opacity-80">{__("Parrafo de ejemplo con la clase aplicada.")}</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </fieldset>
        </div>

        <div className="vbe-modal-footer">
          <span className="vbe-help">
            {classes.length} clase{classes.length === 1 ? "" : "s"} global
            {classes.length === 1 ? "" : "es"}
          </span>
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
