import React, { useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import type { FormField, FormFieldType, PageElement } from "../../types";
import { __ } from "../../i18n";

const FIELD_TYPES: Array<{ value: FormFieldType; label: string }> = [
  { value: "text", label: "Texto" },
  { value: "email", label: "Email" },
  { value: "tel", label: "Telefono" },
  { value: "textarea", label: "Textarea" },
  { value: "select", label: "Select" },
  { value: "radio", label: "Radio" },
  { value: "checkbox", label: "Checkbox" },
  { value: "date", label: "Fecha" },
  { value: "number", label: "Numero" },
  { value: "file", label: "Archivo" },
  { value: "hidden", label: "Hidden" },
];

const DEFAULT_LABEL: Record<FormFieldType, string> = {
  text: "Nombre",
  email: "Email",
  tel: "Telefono",
  textarea: "Mensaje",
  select: "Asunto",
  radio: "Opcion",
  checkbox: "Acepto las condiciones",
  date: "Fecha",
  number: "Cantidad",
  file: "Archivo",
  hidden: "Campo oculto",
};

const inputClass =
  "w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-[11px] text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500";
const labelClass =
  "block text-[9px] font-bold uppercase tracking-wider text-slate-600 mb-1";

function fieldDomId(fieldId: string, key: string): string {
  return `vb-form-field-${fieldId}-${key}`;
}

function slug(value: string, fallback: string): string {
  return (
    value
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "") || fallback
  );
}

export function FormBuilderPanel({
  element,
  updateContent,
}: {
  element: PageElement;
  updateContent: (partial: Partial<PageElement["content"]>) => void;
}) {
  const fields = element.content.formFields || [];
  const steps = element.content.formSteps || [];
  const stepCount = Math.max(
    1,
    ...fields.map((field) => Math.max(1, field.step || 1)),
    steps.length || 1,
  );
  const [newType, setNewType] = useState<FormFieldType>("text");
  const [showSettings, setShowSettings] = useState(false);

  const setFields = (next: FormField[]) => updateContent({ formFields: next });
  const updateField = (id: string, patch: Partial<FormField>) =>
    setFields(fields.map((field) => (field.id === id ? { ...field, ...patch } : field)));

  const addField = () => {
    const base = DEFAULT_LABEL[newType];
    const index = fields.length + 1;
    const field: FormField = {
      id: `f-${Date.now().toString(36)}`,
      type: newType,
      label: base,
      name: slug(base, `campo_${index}`),
      placeholder: "",
      required: newType !== "hidden",
      width: "100",
      step: 1,
      options: ["select", "radio"].includes(newType) ? ["Opcion 1", "Opcion 2"] : undefined,
      accept: newType === "file" ? "image/*,.pdf" : undefined,
    };
    setFields([...fields, field]);
  };

  const removeField = (id: string) => setFields(fields.filter((field) => field.id !== id));

  const moveField = (id: string, direction: -1 | 1) => {
    const index = fields.findIndex((field) => field.id === id);
    if (index === -1) return;
    const target = index + direction;
    if (target < 0 || target >= fields.length) return;
    const next = [...fields];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    setFields(next);
  };

  const setStepCount = (count: number) => {
    const safe = Math.max(1, Math.min(6, count));
    const nextSteps = Array.from({ length: safe }, (_, index) => steps[index] || { title: `Paso ${index + 1}`, description: "" });
    updateContent({
      formSteps: nextSteps,
      formFields: fields.map((field) => ({ ...field, step: Math.min(safe, Math.max(1, field.step || 1)) })),
    });
  };

  const updateStep = (index: number, patch: { title?: string; description?: string }) => {
    const next = Array.from({ length: stepCount }, (_, i) => steps[i] || { title: `Paso ${i + 1}`, description: "" });
    next[index] = { ...next[index], ...patch };
    updateContent({ formSteps: next });
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-[11px] font-bold text-slate-800">{__("Constructor de formulario")}</h3>
          <p className="text-[9px] text-slate-500">{__("Campos, pasos y acciones.")}</p>
        </div>
        <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[9px] font-bold text-indigo-700">
          {fields.length} campos
        </span>
      </div>

      <div className="flex items-center gap-1">
        <select
          value={newType}
          onChange={(event) => setNewType(event.target.value as FormFieldType)}
          aria-label={__("Tipo de campo nuevo")}
          className={inputClass}
        >
          {FIELD_TYPES.map((type) => (
            <option key={type.value} value={type.value}>{type.label}</option>
          ))}
        </select>
        <button
          type="button"
          onClick={addField}
          className="flex shrink-0 items-center gap-1 rounded-lg bg-indigo-600 px-2 py-1.5 text-[10px] font-semibold text-white hover:bg-indigo-700"
        >
          <Plus className="h-3 w-3" /> Campo
        </button>
      </div>

      {fields.length === 0 && (
        <p className="rounded-lg border border-dashed border-slate-200 p-3 text-center text-[10px] text-slate-600">
          {__("Añade el primer campo para empezar.")}
        </p>
      )}

      <div className="space-y-2">
        {fields.map((field, index) => (
          <div key={field.id} className="rounded-lg border border-slate-200 bg-white p-2">
            <div className="mb-1 flex items-center justify-between gap-1">
              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wider text-slate-500">
                {FIELD_TYPES.find((type) => type.value === field.type)?.label || field.type}
              </span>
              <div className="flex items-center gap-0.5">
                <button type="button" onClick={() => moveField(field.id, -1)} disabled={index === 0} className="rounded p-0.5 text-slate-500 hover:text-indigo-600 disabled:opacity-30" aria-label={__("Subir campo")} title={__("Subir")}>
                  <ArrowUp aria-hidden="true" className="h-3 w-3" />
                </button>
                <button type="button" onClick={() => moveField(field.id, 1)} disabled={index === fields.length - 1} className="rounded p-0.5 text-slate-500 hover:text-indigo-600 disabled:opacity-30" aria-label={__("Bajar campo")} title={__("Bajar")}>
                  <ArrowDown aria-hidden="true" className="h-3 w-3" />
                </button>
                <button type="button" onClick={() => removeField(field.id)} className="rounded p-0.5 text-slate-500 hover:bg-red-50 hover:text-red-500" aria-label={__("Eliminar campo")} title={__("Eliminar")}>
                  <Trash2 aria-hidden="true" className="h-3 w-3" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <div>
                <label htmlFor={fieldDomId(field.id, "label")} className={labelClass}>{__("Etiqueta")}</label>
                <input id={fieldDomId(field.id, "label")} value={field.label} onChange={(event) => updateField(field.id, { label: event.target.value })} className={inputClass} />
              </div>
              <div>
                <label htmlFor={fieldDomId(field.id, "name")} className={labelClass}>{__("Nombre interno")}</label>
                <input id={fieldDomId(field.id, "name")} value={field.name} onChange={(event) => updateField(field.id, { name: slug(event.target.value, field.id) })} className={inputClass} />
              </div>
              <div>
                <label htmlFor={fieldDomId(field.id, "type")} className={labelClass}>{__("Tipo")}</label>
                <select
                  id={fieldDomId(field.id, "type")}
                  value={field.type}
                  onChange={(event) => {
                    const type = event.target.value as FormFieldType;
                    updateField(field.id, {
                      type,
                      options: ["select", "radio"].includes(type) ? field.options || ["Opcion 1", "Opcion 2"] : field.options,
                      accept: type === "file" ? field.accept || "image/*,.pdf" : field.accept,
                    });
                  }}
                  className={inputClass}
                >
                  {FIELD_TYPES.map((type) => (
                    <option key={type.value} value={type.value}>{type.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor={fieldDomId(field.id, "width")} className={labelClass}>{__("Ancho")}</label>
                <select id={fieldDomId(field.id, "width")} value={field.width || "100"} onChange={(event) => updateField(field.id, { width: event.target.value as FormField["width"] })} className={inputClass}>
                  <option value="100">100%</option>
                  <option value="50">50%</option>
                  <option value="33">33%</option>
                </select>
              </div>
              {!["hidden", "checkbox", "radio", "file"].includes(field.type) && (
                <div className="col-span-2">
                  <label htmlFor={fieldDomId(field.id, "placeholder")} className={labelClass}>{__("Placeholder")}</label>
                  <input id={fieldDomId(field.id, "placeholder")} value={field.placeholder || ""} onChange={(event) => updateField(field.id, { placeholder: event.target.value })} className={inputClass} />
                </div>
              )}
              {field.type === "file" && (
                <div className="col-span-2">
                  <label htmlFor={fieldDomId(field.id, "accept")} className={labelClass}>{__("Tipos aceptados (accept)")}</label>
                  <input id={fieldDomId(field.id, "accept")} value={field.accept || ""} onChange={(event) => updateField(field.id, { accept: event.target.value })} className={inputClass} placeholder={__("image/*,.pdf")} />
                </div>
              )}
              {["select", "radio"].includes(field.type) && (
                <div className="col-span-2">
                  <label htmlFor={fieldDomId(field.id, "options")} className={labelClass}>{__("Opciones (una por linea)")}</label>
                  <textarea
                    id={fieldDomId(field.id, "options")}
                    value={(field.options || []).join("\n")}
                    onChange={(event) => updateField(field.id, { options: event.target.value.split("\n").map((item) => item.trim()).filter(Boolean) })}
                    rows={3}
                    className={`${inputClass} resize-none font-mono`}
                  />
                </div>
              )}
              <div>
                <label htmlFor={fieldDomId(field.id, "step")} className={labelClass}>{__("Paso")}</label>
                <select id={fieldDomId(field.id, "step")} value={String(field.step || 1)} onChange={(event) => updateField(field.id, { step: Number(event.target.value) })} className={inputClass}>
                  {Array.from({ length: stepCount }, (_, i) => (
                    <option key={i} value={String(i + 1)}>Paso {i + 1}</option>
                  ))}
                </select>
              </div>
              <label className="mt-4 flex items-center gap-1 text-[10px] text-slate-600">
                <input type="checkbox" checked={!!field.required} onChange={(event) => updateField(field.id, { required: event.target.checked })} />
                {__("Obligatorio")}
              </label>
            </div>
          </div>
        ))}
      </div>

      <div className="rounded-lg border border-slate-200 bg-slate-50 p-2">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{__("Pasos")}</span>
          <select value={String(stepCount)} onChange={(event) => setStepCount(Number(event.target.value))} aria-label={__("Número de pasos")} className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px]">
            {[1, 2, 3, 4, 5, 6].map((value) => (
              <option key={value} value={String(value)}>{value} paso(s)</option>
            ))}
          </select>
        </div>
        <div className="mt-2 space-y-1.5">
          {Array.from({ length: stepCount }, (_, index) => {
            const step = steps[index] || { title: `Paso ${index + 1}`, description: "" };
            return (
              <div key={index} className="grid grid-cols-2 gap-1.5">
                <input value={step.title || ""} onChange={(event) => updateStep(index, { title: event.target.value })} aria-label={`${__("Titulo del paso")} ${index + 1}`} className={inputClass} placeholder={`Titulo paso ${index + 1}`} />
                <input value={step.description || ""} onChange={(event) => updateStep(index, { description: event.target.value })} aria-label={`${__("Descripcion del paso")} ${index + 1}`} className={inputClass} placeholder={__("Descripcion")} />
              </div>
            );
          })}
        </div>
      </div>

      <button
        type="button"
        onClick={() => setShowSettings((value) => !value)}
        aria-expanded={showSettings}
        aria-controls={showSettings ? "vb-form-send-settings" : undefined}
        className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[10px] font-semibold text-slate-600 hover:bg-slate-50"
      >
        {showSettings ? __("Ocultar ajustes de envío") : __("Ajustes de envío y post-envío")}
      </button>

      {showSettings && (
        <div id="vb-form-send-settings" className="space-y-2 rounded-lg border border-slate-200 bg-white p-2">
          <div>
            <label htmlFor="vb-form-submit-label" className={labelClass}>{__("Texto del boton")}</label>
            <input id="vb-form-submit-label" value={element.content.formSubmitLabel || ""} onChange={(event) => updateContent({ formSubmitLabel: event.target.value })} className={inputClass} placeholder={__("Enviar formulario")} />
          </div>
          <div>
            <label htmlFor="vb-form-success-message" className={labelClass}>{__("Mensaje de exito")}</label>
            <input id="vb-form-success-message" value={element.content.formSuccessMessage || ""} onChange={(event) => updateContent({ formSuccessMessage: event.target.value })} className={inputClass} />
          </div>
          <div className="rounded-lg border border-slate-100 p-2">
            <label className="flex items-center gap-1 text-[10px] font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={element.content.formPopup?.enabled !== false}
                onChange={(event) => updateContent({ formPopup: { ...(element.content.formPopup || {}), enabled: event.target.checked } })}
              />
              {__("Mostrar popup de confirmacion")}
            </label>
            {element.content.formPopup?.enabled !== false && (
              <div className="mt-1.5 space-y-1.5">
                <input value={element.content.formPopup?.title || ""} onChange={(event) => updateContent({ formPopup: { ...(element.content.formPopup || {}), title: event.target.value } })} aria-label={__("Titulo del popup")} className={inputClass} placeholder={__("Titulo del popup")} />
                <textarea value={element.content.formPopup?.message || ""} onChange={(event) => updateContent({ formPopup: { ...(element.content.formPopup || {}), message: event.target.value } })} aria-label={__("Mensaje del popup")} rows={2} className={`${inputClass} resize-none`} placeholder={__("Mensaje del popup")} />
              </div>
            )}
          </div>
          <div className="rounded-lg border border-slate-100 p-2">
            <label className="flex items-center gap-1 text-[10px] font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={element.content.formConfirmation?.enabled === true}
                onChange={(event) => updateContent({ formConfirmation: { ...(element.content.formConfirmation || {}), enabled: event.target.checked } })}
              />
              {__("Enviar email de confirmación al usuario")}
            </label>
            {element.content.formConfirmation?.enabled === true && (
              <div className="mt-1.5 space-y-1.5">
                <input value={element.content.formConfirmation?.subject || ""} onChange={(event) => updateContent({ formConfirmation: { ...(element.content.formConfirmation || {}), subject: event.target.value } })} aria-label={__("Asunto del email de confirmación")} className={inputClass} placeholder={__("Asunto")} />
                <textarea value={element.content.formConfirmation?.message || ""} onChange={(event) => updateContent({ formConfirmation: { ...(element.content.formConfirmation || {}), message: event.target.value } })} aria-label={__("Mensaje del email de confirmación")} aria-describedby="vb-form-confirmation-vars" rows={3} className={`${inputClass} resize-none`} placeholder={__("Gracias por contactar con {site}...")} />
                <p id="vb-form-confirmation-vars" className="text-[8px] text-slate-600">
                  {__("Variables disponibles: {name}, {email}, {site}.")}
                </p>
                <p className="text-[8px] leading-relaxed text-slate-600">
                  {__("Solo se envía si el formulario supera el captcha y el visitante no puede inyectar texto libre.")}
                </p>
              </div>
            )}
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <label className="flex items-center gap-1 text-[10px] text-slate-600">
              <input type="checkbox" checked={element.content.formRecaptcha !== false} onChange={(event) => updateContent({ formRecaptcha: event.target.checked })} />
              {__("reCAPTCHA v3")}
            </label>
            <label className="flex items-center gap-1 text-[10px] text-slate-600">
              <input type="checkbox" checked={element.content.formHoneypot !== false} onChange={(event) => updateContent({ formHoneypot: event.target.checked })} />
              {__("Honeypot")}
            </label>
          </div>
          <div>
            <label htmlFor="vb-form-max-file-size" className={labelClass}>{__("Tamaño máximo de archivo (MB)")}</label>
            <input id="vb-form-max-file-size" type="number" min={1} max={25} inputMode="numeric" value={element.content.formMaxFileSize || 5} onChange={(event) => updateContent({ formMaxFileSize: Number(event.target.value) })} className={inputClass} />
          </div>
          <p className="text-[9px] text-slate-500">
            {__("Email destino, webhook, redirect y CRM se configuran en la sección CRM de abajo.")}
          </p>
        </div>
      )}
    </div>
  );
}
