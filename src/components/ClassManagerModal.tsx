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
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/50 p-4 pt-14"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[82vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-5 py-3">
          <div className="flex items-center space-x-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-100 text-indigo-600">
              <Boxes className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-800">{__("Administrador de clases")}</h2>
              <p className="text-[10px] text-slate-500">
                {__("Clases globales reutilizables, una sola emision de CSS por clase")}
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
            {__("Solo los usuarios con permiso de edicion de tema pueden guardar clases globales.")}
          </div>
        )}

        <fieldset disabled={!canEdit} className="flex min-h-0 flex-1">
          <div className="flex w-72 shrink-0 flex-col border-r border-slate-100">
            <div className="flex items-center space-x-1 border-b border-slate-100 p-3">
              <input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleCreate();
                }}
                placeholder={__("Nombre de la nueva clase")}
                className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-[11px] text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
              <button
                type="button"
                onClick={handleCreate}
                className="rounded-lg bg-indigo-600 p-1.5 text-white hover:bg-indigo-700"
                title={__("Crear clase")}
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-2">
              {classes.length === 0 && (
                <div className="p-4 text-center text-[10px] text-slate-400">
                  {__("Aun no hay clases. Crea la primera para reutilizar estilos entre elementos.")}
                </div>
              )}
              {classes.map((cls, index) => {
                const active = cls.id === selectedId;
                const usage = countClassUsage(elements, cls.id);
                return (
                  <div
                    key={cls.id}
                    className={`group mb-1 rounded-lg border px-2 py-1.5 ${
                      active
                        ? "border-indigo-300 bg-indigo-50"
                        : "border-transparent hover:border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedId(cls.id)}
                      className="block w-full text-left"
                    >
                      <div className="flex items-center justify-between">
                        <span className="truncate text-[11px] font-semibold text-slate-700">
                          {cls.name}
                        </span>
                        <span className="ml-2 shrink-0 rounded-full bg-slate-200 px-1.5 py-0.5 text-[8px] font-bold text-slate-600">
                          {usage}
                        </span>
                      </div>
                      <code className="block truncate text-[9px] text-slate-400">
                        .vb-class-{cls.id}
                      </code>
                    </button>
                    <div className="mt-1 flex items-center space-x-0.5 opacity-0 transition-opacity group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={() => moveClass(cls.id, "up")}
                        disabled={index === 0}
                        className="rounded p-0.5 text-slate-400 hover:bg-white hover:text-indigo-600 disabled:opacity-30"
                        title={__("Subir prioridad")}
                      >
                        <ArrowUp className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveClass(cls.id, "down")}
                        disabled={index === classes.length - 1}
                        className="rounded p-0.5 text-slate-400 hover:bg-white hover:text-indigo-600 disabled:opacity-30"
                        title={__("Bajar prioridad")}
                      >
                        <ArrowDown className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const copy = duplicateClass(cls.id);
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
                          if (window.confirm(`Eliminar la clase "${cls.name}"?`)) {
                            deleteClass(cls.id);
                          }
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
            <div className="border-t border-slate-100 p-3 text-[9px] leading-relaxed text-slate-400">
              {__("El orden define la prioridad: las clases mas abajo sobrescriben a las anteriores.")}
            </div>
          </div>

          <div className="min-w-0 flex-1 overflow-y-auto p-4">
            {!selected ? (
              <div className="flex h-full items-center justify-center text-center text-[11px] text-slate-400">
                {__("Selecciona o crea una clase para editarla.")}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-[1fr_auto] items-end gap-2">
                  <div>
                    <label className="mb-1 block text-[9px] font-bold uppercase tracking-wider text-slate-400">
                      {__("Nombre de la clase")}
                    </label>
                    <input
                      value={selected.name}
                      onChange={(e) => renameClass(selected.id, e.target.value)}
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-[12px] font-semibold text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    />
                  </div>
                  <code className="rounded bg-slate-100 px-2 py-1.5 text-[10px] text-slate-500">
                    .vb-class-{selected.id}
                  </code>
                </div>

                <div className="flex rounded-lg bg-slate-100 p-1">
                  {DEVICE_LABELS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setDevice(item.id)}
                      className={`flex-1 rounded px-2 py-1 text-[10px] font-bold uppercase ${
                        device === item.id
                          ? "bg-white text-indigo-600 shadow"
                          : "text-slate-500 hover:text-slate-700"
                      }`}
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

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <div className="mb-2 text-[9px] font-bold uppercase tracking-wider text-slate-400">
                    {__("Vista previa")}
                  </div>
                  <div
                    style={buildInlineStyle(selected.styles as ElementStyle)}
                    className="rounded-lg border border-slate-200 bg-white p-3"
                  >
                    <div className="text-sm font-semibold">{__("Texto de ejemplo")}</div>
                    <p className="text-xs opacity-80">{__("Parrafo de ejemplo con la clase aplicada.")}</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </fieldset>

        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-5 py-2.5">
          <span className="text-[10px] text-slate-400">
            {classes.length} clase{classes.length === 1 ? "" : "s"} global
            {classes.length === 1 ? "" : "es"}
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
