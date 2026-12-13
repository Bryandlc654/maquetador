import React, { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Braces,
  Copy,
  Download,
  Plus,
  Save,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type { PageElement } from "../types";
import {
  VARIABLE_TYPES,
  countVariableUsage,
  saveVariablesNow,
  useVariablesStore,
  variableCssName,
  variableReference,
  type GlobalVariable,
  type VariableType,
} from "../store/variablesStore";
import { useClassesStore } from "../store/classesStore";
import { BOX_SHADOWS, SPACING_PRESETS } from "../utils/styleBuilder";
import ColorPicker from "./inspector/ColorPicker";
import FontSelector from "./inspector/FontSelector";
import { __ } from "../i18n";
import { useModalA11y } from "./ui/useModalA11y";
import { notifyError } from "../utils/notify";
import { confirmDialog } from "../utils/dialogs";

const RADIUS_PRESETS = ["0px", "0.125rem", "0.25rem", "0.375rem", "0.5rem", "0.75rem", "1rem", "9999px"];

const TYPE_STYLES: Record<VariableType, string> = {
  color: "vbe-badge-accent",
  font: "vbe-badge-accent",
  spacing: "vbe-badge-success",
  radius: "vbe-badge-warning",
  shadow: "",
};

function defaultForType(type: VariableType): string {
  switch (type) {
    case "color":
      return "#4f46e5";
    case "font":
      return "system-ui, -apple-system, sans-serif";
    case "spacing":
      return "1rem";
    case "radius":
      return "0.5rem";
    case "shadow":
      return "0 8px 24px rgba(15,23,42,0.08)";
  }
}

const fieldClass = "vbe-field text-[11px]";

export function VariablesManagerModal({
  isOpen,
  onClose,
  elements = [],
}: {
  isOpen: boolean;
  onClose: () => void;
  elements?: PageElement[];
}) {
  const variables = useVariablesStore((state) => state.variables);
  const createVariable = useVariablesStore((state) => state.createVariable);
  const updateVariable = useVariablesStore((state) => state.updateVariable);
  const duplicateVariable = useVariablesStore((state) => state.duplicateVariable);
  const deleteVariable = useVariablesStore((state) => state.deleteVariable);
  const moveVariable = useVariablesStore((state) => state.moveVariable);
  const replaceVariables = useVariablesStore((state) => state.replaceVariables);
  const classes = useClassesStore((state) => state.classes);

  const [selectedId, setSelectedId] = useState("");
  const [newName, setNewName] = useState("");
  const [newType, setNewType] = useState<VariableType>("color");
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "error" | "local">("idle");
  const { dialogRef } = useModalA11y({ open: isOpen, onClose });
  const importRef = useRef<HTMLInputElement>(null);

  const isWP = typeof window !== "undefined" && !!(window as any).velocita_wp_config?.ajax_url;
  const canEdit =
    typeof window !== "undefined" &&
    (window as any).velocita_wp_config?.variables_can_edit !== false;
  const canExport =
    typeof window === "undefined" ||
    (window as any).velocita_wp_config?.export_can_use !== false;
  const canImport =
    typeof window === "undefined" ||
    (window as any).velocita_wp_config?.import_can_use !== false;

  useEffect(() => {
    if (!isOpen) return;
    if (selectedId && variables.some((variable) => variable.id === selectedId)) return;
    setSelectedId(variables[0]?.id || "");
  }, [variables, isOpen, selectedId]);

  if (!isOpen) return null;

  const selected = variables.find((variable) => variable.id === selectedId);

  const handleSave = async () => {
    if (!isWP) {
      setSaveStatus("local");
      return;
    }
    setSaveStatus("saving");
    const ok = await saveVariablesNow();
    setSaveStatus(ok ? "saved" : "error");
  };

  const handleCreate = () => {
    const created = createVariable(
      newName.trim() || `Variable ${variables.length + 1}`,
      newType,
      defaultForType(newType),
    );
    setSelectedId(created.id);
    setNewName("");
  };

  const handleTypeChange = (variable: GlobalVariable, type: VariableType) => {
    if (type === variable.type) return;
    updateVariable(variable.id, { type, value: defaultForType(type) });
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify({ version: 1, variables }, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "velocita-variables.json";
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const incoming = Array.isArray(parsed) ? parsed : parsed.variables;
      if (!Array.isArray(incoming)) throw new Error("Formato invalido");
      replaceVariables(incoming);
    } catch {
      notifyError("No se pudo importar el archivo de variables.");
    }
  };

  const renderValueEditor = (variable: GlobalVariable) => {
    if (variable.type === "color") {
      return (
        <ColorPicker
          label={__("Valor")}
          value={variable.value}
          onChange={(value) => updateVariable(variable.id, { value })}
        />
      );
    }
    if (variable.type === "font") {
      return (
        <FontSelector
          label={__("Valor")}
          value={variable.value}
          onChange={(value) => updateVariable(variable.id, { value })}
        />
      );
    }

    const presets =
      variable.type === "spacing"
        ? SPACING_PRESETS
        : variable.type === "radius"
          ? RADIUS_PRESETS.map((value) => ({ label: value.replace("rem", ""), value }))
          : BOX_SHADOWS;

    return (
      <div className="space-y-1.5">
        <label className="vbe-label">
          {__("Valor")}
        </label>
        <input
          value={variable.value}
          onChange={(event) => updateVariable(variable.id, { value: event.target.value })}
          className={fieldClass}
        />
        <div className="flex flex-wrap gap-1">
          {presets.slice(0, 9).map((preset) => (
            <button
              key={preset.value}
              type="button"
              onClick={() => updateVariable(variable.id, { value: preset.value })}
              aria-pressed={variable.value === preset.value}
              className={`vbe-btn vbe-btn-xs ${variable.value === preset.value ? "is-active" : ""}`}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>
    );
  };

  const renderPreview = (variable: GlobalVariable) => {
    const ref = variableReference(variable.id);
    if (variable.type === "color") {
      return (
        <div className="flex items-center gap-2">
          <span className="h-8 w-8 rounded-lg border border-slate-200" style={{ backgroundColor: ref }} />
          <span className="h-8 flex-1 rounded-lg border border-slate-200" style={{ backgroundColor: ref }} />
        </div>
      );
    }
    if (variable.type === "font") {
      return (
        <div className="space-y-1">
          <div className="text-lg font-bold text-slate-800" style={{ fontFamily: ref }}>
            {__("Titulo de ejemplo")}
          </div>
          <div className="text-xs vbe-text-muted" style={{ fontFamily: ref }}>
            {__("Texto de ejemplo con la variable tipografica.")}
          </div>
        </div>
      );
    }
    if (variable.type === "shadow") {
      return (
        <div
          className="h-16 rounded-xl border border-slate-200 bg-white"
          style={{ boxShadow: ref }}
        />
      );
    }
    return (
      <div
        className="h-16 border border-slate-200 bg-white"
        style={{
          borderRadius: variable.type === "radius" ? ref : "8px",
          margin: variable.type === "spacing" ? ref : undefined,
        }}
      />
    );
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
        aria-labelledby="vbe-variables-title"
        tabIndex={-1}
        className="vbe-modal max-w-4xl outline-none"
      >
        <div className="vbe-modal-header">
          <div className="flex items-center gap-2.5">
            <div className="vbe-modal-icon">
              <Braces aria-hidden="true" className="h-4 w-4" />
            </div>
            <div>
              <h2 id="vbe-variables-title" className="vbe-modal-title">{__("Variables globales")}</h2>
              <p className="vbe-modal-sub">
                Tokens <code>--vb-*</code> en un unico <code>:root</code>{__(", usables en estilos y clases")}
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
            {__("Solo los usuarios con permiso de edicion de tema pueden guardar variables globales.")}
          </div>
        )}

        <div className="vbe-modal-body is-flush">
        <fieldset disabled={!canEdit} className="vbe-split flex min-h-0 flex-1">
          <div className="vbe-split-side flex w-72 shrink-0 flex-col border-e border-slate-100">
            <div className="space-y-1 border-b border-slate-100 p-3">
              <input
                value={newName}
                onChange={(event) => setNewName(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") handleCreate();
                }}
                placeholder={__("Nombre de la variable")}
                className={fieldClass}
              />
              <div className="flex items-center gap-1">
                <select
                  value={newType}
                  onChange={(event) => setNewType(event.target.value as VariableType)}
                  className={fieldClass}
                >
                  {VARIABLE_TYPES.map((type) => (
                    <option key={type.id} value={type.id}>{type.label}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleCreate}
                  className="vbe-iconbtn is-primary"
                  title={__("Crear variable")}
                  aria-label={__("Crear variable")}
                >
                  <Plus aria-hidden="true" className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-2">
              {variables.length === 0 && (
                <div className="vbe-empty">
                  <p className="vbe-empty-text">
                    {__("Aun no hay variables. Crea una para usarla en estilos y clases.")}
                  </p>
                </div>
              )}
              {variables.map((variable, index) => {
                const active = variable.id === selectedId;
                const usage = countVariableUsage(variable.id, elements, classes);
                return (
                  <div
                    key={variable.id}
                    className={`vbe-page-row group ${active ? "is-active" : ""}`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedId(variable.id)}
                      className="block min-w-0 flex-1 text-start"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate text-[11px] font-semibold text-[color:var(--vbe-text)]">
                          {variable.name}
                        </span>
                        <span className={`vbe-badge shrink-0 ${TYPE_STYLES[variable.type]}`}>
                          {VARIABLE_TYPES.find((type) => type.id === variable.type)?.label}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-1">
                        <code className="vbe-mono block truncate">
                          {variableCssName(variable.id)}
                        </code>
                        <span className="vbe-mono shrink-0">{usage} usos</span>
                      </div>
                    </button>
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => moveVariable(variable.id, "up")}
                        disabled={index === 0}
                        className="vbe-iconbtn vbe-iconbtn-sm"
                        title={__("Subir")}
                        aria-label={__("Subir")}
                      >
                        <ArrowUp aria-hidden="true" className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveVariable(variable.id, "down")}
                        disabled={index === variables.length - 1}
                        className="vbe-iconbtn vbe-iconbtn-sm"
                        title={__("Bajar")}
                        aria-label={__("Bajar")}
                      >
                        <ArrowDown aria-hidden="true" className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const copy = duplicateVariable(variable.id);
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
                          void (async () => {
                            const usage = countVariableUsage(variable.id, elements, classes);
                            const confirmed = await confirmDialog({
                              title: __("Eliminar variable"),
                              message: usage
                                ? `${__("La variable")} "${variable.name}" ${__("se usa en")} ${usage} ${__("lugar(es). Al eliminarla, esas referencias quedarán sin valor.")}`
                                : `${__("¿Eliminar la variable")} "${variable.name}"?`,
                              confirmLabel: __("Eliminar"),
                              danger: true,
                            });
                            if (confirmed) deleteVariable(variable.id);
                          })();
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

            <div className="flex items-center gap-1 border-t border-[color:var(--vbe-border)] p-2">
              {canExport && (
                <button
                  type="button"
                  onClick={handleExport}
                  className="vbe-btn vbe-btn-xs flex-1"
                >
                  <Download aria-hidden="true" className="h-3 w-3" /> Exportar
                </button>
              )}
              {canImport && (
                <button
                  type="button"
                  onClick={() => importRef.current?.click()}
                  className="vbe-btn vbe-btn-xs flex-1"
                >
                  <Upload aria-hidden="true" className="h-3 w-3" /> Importar
                </button>
              )}
              <input
                ref={importRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(event) => void handleImport(event.target.files?.[0])}
              />
            </div>
          </div>

          <div className="min-w-0 flex-1 overflow-y-auto p-4">
            {!selected ? (
              <div className="vbe-empty h-full justify-center">
                <p className="vbe-empty-text">
                  {__("Selecciona o crea una variable para editarla.")}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-[1fr_1fr_auto] items-end gap-2">
                  <div>
                    <label className="vbe-label">
                      {__("Nombre")}
                    </label>
                    <input
                      value={selected.name}
                      onChange={(event) => updateVariable(selected.id, { name: event.target.value })}
                      className={fieldClass}
                    />
                  </div>
                  <div>
                    <label className="vbe-label">
                      {__("Tipo")}
                    </label>
                    <select
                      value={selected.type}
                      onChange={(event) => handleTypeChange(selected, event.target.value as VariableType)}
                      className={fieldClass}
                    >
                      {VARIABLE_TYPES.map((type) => (
                        <option key={type.id} value={type.id}>{type.label}</option>
                      ))}
                    </select>
                  </div>
                  <code className="vbe-code">
                    {variableCssName(selected.id)}
                  </code>
                </div>

                {renderValueEditor(selected)}

                <div className="vbe-card space-y-2 p-3">
                  <div className="vbe-section-title">
                    {__("Vista previa")}
                  </div>
                  {renderPreview(selected)}
                </div>

                <div className="vbe-hint">
                  Usa <code>{variableReference(selected.id)}</code> en cualquier estilo o clase.
                  Cambiar el valor actualiza todas las referencias al instante.
                </div>
              </div>
            )}
          </div>
        </fieldset>
        </div>

        <div className="vbe-modal-footer">
          <span className="vbe-help">
            {variables.length} variable{variables.length === 1 ? "" : "s"} global
            {variables.length === 1 ? "" : "es"}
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
