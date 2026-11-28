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

const RADIUS_PRESETS = ["0px", "0.125rem", "0.25rem", "0.375rem", "0.5rem", "0.75rem", "1rem", "9999px"];

const TYPE_STYLES: Record<VariableType, string> = {
  color: "bg-pink-100 text-pink-700",
  font: "bg-indigo-100 text-indigo-700",
  spacing: "bg-emerald-100 text-emerald-700",
  radius: "bg-amber-100 text-amber-700",
  shadow: "bg-slate-200 text-slate-700",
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

const fieldClass =
  "w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-[11px] text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500";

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
      window.alert("No se pudo importar el archivo de variables.");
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
        <label className="block text-[9px] font-bold uppercase tracking-wider text-slate-400">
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
              className={`rounded border px-1.5 py-0.5 text-[9px] ${
                variable.value === preset.value
                  ? "border-indigo-300 bg-indigo-50 text-indigo-700"
                  : "border-slate-200 bg-slate-50 text-slate-500 hover:border-slate-300"
              }`}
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
          <div className="text-xs text-slate-500" style={{ fontFamily: ref }}>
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
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/50 p-4 pt-14"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[82vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-5 py-3">
          <div className="flex items-center space-x-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-100 text-indigo-600">
              <Braces className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-800">{__("Variables globales")}</h2>
              <p className="text-[10px] text-slate-500">
                Tokens <code>--vb-*</code> en un unico <code>:root</code>{__(", usables en estilos y clases")}
              </p>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <span className="text-[10px] text-slate-400">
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
              className="flex items-center space-x-1 rounded-lg bg-slate-900 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-slate-800 disabled:opacity-40"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{__("Guardar")}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-600"
              title={__("Cerrar")}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {!canEdit && (
          <div className="border-b border-amber-200 bg-amber-50 px-5 py-2 text-[10px] text-amber-800">
            {__("Solo los usuarios con permiso de edicion de tema pueden guardar variables globales.")}
          </div>
        )}

        <fieldset disabled={!canEdit} className="flex min-h-0 flex-1">
          <div className="flex w-72 shrink-0 flex-col border-r border-slate-100">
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
                  className="rounded-lg bg-indigo-600 p-1.5 text-white hover:bg-indigo-700"
                  title={__("Crear variable")}
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-2">
              {variables.length === 0 && (
                <div className="p-4 text-center text-[10px] text-slate-400">
                  {__("Aun no hay variables. Crea una para usarla en estilos y clases.")}
                </div>
              )}
              {variables.map((variable, index) => {
                const active = variable.id === selectedId;
                const usage = countVariableUsage(variable.id, elements, classes);
                return (
                  <div
                    key={variable.id}
                    className={`group mb-1 rounded-lg border px-2 py-1.5 ${
                      active
                        ? "border-indigo-300 bg-indigo-50"
                        : "border-transparent hover:border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedId(variable.id)}
                      className="block w-full text-left"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate text-[11px] font-semibold text-slate-700">
                          {variable.name}
                        </span>
                        <span className={`shrink-0 rounded-full px-1.5 py-0.5 text-[8px] font-bold ${TYPE_STYLES[variable.type]}`}>
                          {VARIABLE_TYPES.find((type) => type.id === variable.type)?.label}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-1">
                        <code className="block truncate text-[9px] text-slate-400">
                          {variableCssName(variable.id)}
                        </code>
                        <span className="shrink-0 text-[8px] text-slate-400">{usage} usos</span>
                      </div>
                    </button>
                    <div className="mt-1 flex items-center space-x-0.5 opacity-0 transition-opacity group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={() => moveVariable(variable.id, "up")}
                        disabled={index === 0}
                        className="rounded p-0.5 text-slate-400 hover:bg-white hover:text-indigo-600 disabled:opacity-30"
                        title={__("Subir")}
                      >
                        <ArrowUp className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveVariable(variable.id, "down")}
                        disabled={index === variables.length - 1}
                        className="rounded p-0.5 text-slate-400 hover:bg-white hover:text-indigo-600 disabled:opacity-30"
                        title={__("Bajar")}
                      >
                        <ArrowDown className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const copy = duplicateVariable(variable.id);
                          if (copy) setSelectedId(copy.id);
                        }}
                        className="rounded p-0.5 text-slate-400 hover:bg-white hover:text-indigo-600"
                        title={__("Duplicar")}
                      >
                        <Copy className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const usage = countVariableUsage(variable.id, elements, classes);
                          const warning = usage
                            ? `La variable "${variable.name}" se usa en ${usage} lugar(es). Al eliminarla esas referencias quedaran sin valor. Continuar?`
                            : `Eliminar la variable "${variable.name}"?`;
                          if (window.confirm(warning)) deleteVariable(variable.id);
                        }}
                        className="rounded p-0.5 text-slate-400 hover:bg-red-50 hover:text-red-500"
                        title={__("Eliminar")}
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center gap-1 border-t border-slate-100 p-2">
              {canExport && (
                <button
                  type="button"
                  onClick={handleExport}
                  className="flex flex-1 items-center justify-center gap-1 rounded border border-slate-200 px-2 py-1 text-[9px] font-semibold text-slate-600 hover:bg-slate-50"
                >
                  <Download className="h-3 w-3" /> Exportar
                </button>
              )}
              {canImport && (
                <button
                  type="button"
                  onClick={() => importRef.current?.click()}
                  className="flex flex-1 items-center justify-center gap-1 rounded border border-slate-200 px-2 py-1 text-[9px] font-semibold text-slate-600 hover:bg-slate-50"
                >
                  <Upload className="h-3 w-3" /> Importar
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
              <div className="flex h-full items-center justify-center text-center text-[11px] text-slate-400">
                {__("Selecciona o crea una variable para editarla.")}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-[1fr_1fr_auto] items-end gap-2">
                  <div>
                    <label className="mb-1 block text-[9px] font-bold uppercase tracking-wider text-slate-400">
                      {__("Nombre")}
                    </label>
                    <input
                      value={selected.name}
                      onChange={(event) => updateVariable(selected.id, { name: event.target.value })}
                      className={fieldClass}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[9px] font-bold uppercase tracking-wider text-slate-400">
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
                  <code className="rounded bg-slate-100 px-2 py-1.5 text-[10px] text-slate-500">
                    {variableCssName(selected.id)}
                  </code>
                </div>

                {renderValueEditor(selected)}

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <div className="mb-2 text-[9px] font-bold uppercase tracking-wider text-slate-400">
                    {__("Vista previa")}
                  </div>
                  {renderPreview(selected)}
                </div>

                <div className="rounded-lg border border-indigo-100 bg-indigo-50/60 p-2 text-[10px] text-indigo-800">
                  Usa <code>{variableReference(selected.id)}</code> en cualquier estilo o clase.
                  Cambiar el valor actualiza todas las referencias al instante.
                </div>
              </div>
            )}
          </div>
        </fieldset>

        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-5 py-2.5">
          <span className="text-[10px] text-slate-400">
            {variables.length} variable{variables.length === 1 ? "" : "s"} global
            {variables.length === 1 ? "" : "es"}
          </span>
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
