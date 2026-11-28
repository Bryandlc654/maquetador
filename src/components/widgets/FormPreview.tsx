import React, { useState } from "react";
import { type FormField, type PageElement } from "../../types";
import { buildInlineStyle } from "../../utils/styleBuilder";
import { __ } from "../../i18n";

const PREVIEW_FIELDS: FormField[] = [
  { id: "p1", type: "text", label: "Nombre", name: "nombre", placeholder: "Tu nombre", required: true, width: "50", step: 1 },
  { id: "p2", type: "email", label: "Email", name: "email", placeholder: "tu@email.com", required: true, width: "50", step: 1 },
  { id: "p3", type: "textarea", label: "Mensaje", name: "mensaje", placeholder: "Escribe tu mensaje...", required: true, width: "100", step: 2 },
];

const fieldInputStyle: React.CSSProperties = {
  width: "100%",
  padding: "9px 12px",
  border: "1px solid #e2e8f0",
  borderRadius: "8px",
  fontSize: "13px",
  boxSizing: "border-box",
  background: "#ffffff",
  color: "#0f172a",
};

const labelStyle: React.CSSProperties = {
  fontSize: "12px",
  fontWeight: 600,
  display: "block",
  marginBottom: "4px",
  color: "#475569",
};

function spanFor(width?: string): number {
  if (width === "50") return 6;
  if (width === "33") return 4;
  return 12;
}

function FormFieldPreview({ field }: { field: FormField }) {
  const options = field.options?.length ? field.options : ["Opcion 1", "Opcion 2", "Opcion 3"];
  const common = { id: field.id, name: field.name, placeholder: field.placeholder };
  return (
    <div style={{ gridColumn: `span ${spanFor(field.width)}` }}>
      {field.type === "hidden" ? (
        <div style={{ fontSize: "10px", color: "#94a3b8", border: "1px dashed #e2e8f0", borderRadius: "6px", padding: "6px 8px" }}>
          Campo oculto: {field.name || "sin nombre"}
        </div>
      ) : (
        <>
          {field.type !== "checkbox" && (
            <label style={labelStyle}>
              {field.label || field.name}
              {field.required && <span style={{ color: "#ef4444" }}> *</span>}
            </label>
          )}
          {field.type === "textarea" ? (
            <textarea {...common} rows={4} style={{ ...fieldInputStyle, resize: "vertical", minHeight: "84px" }} />
          ) : field.type === "select" ? (
            <select {...common} style={fieldInputStyle} defaultValue={field.defaultValue || ""}>
              <option value="">{field.placeholder || "Selecciona..."}</option>
              {options.map((option) => (
                <option key={option} value={option}>{option}</option>
              ))}
            </select>
          ) : field.type === "radio" ? (
            <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", paddingTop: "2px" }}>
              {options.map((option) => (
                <label key={option} style={{ display: "flex", alignItems: "center", gap: "5px", fontSize: "12px", color: "#334155" }}>
                  <input type="radio" name={field.name} value={option} /> {option}
                </label>
              ))}
            </div>
          ) : field.type === "checkbox" ? (
            <label style={{ display: "flex", alignItems: "flex-start", gap: "7px", fontSize: "12px", color: "#334155" }}>
              <input type="checkbox" name={field.name} required={field.required} style={{ marginTop: "2px" }} />
              <span>
                {field.label || field.name}
                {field.required && <span style={{ color: "#ef4444" }}> *</span>}
              </span>
            </label>
          ) : field.type === "file" ? (
            <input type="file" name={field.name} accept={field.accept} style={{ ...fieldInputStyle, padding: "7px" }} />
          ) : (
            <input
              {...common}
              type={field.type === "tel" ? "tel" : field.type === "date" ? "date" : field.type === "number" ? "number" : field.type === "email" ? "email" : "text"}
              style={fieldInputStyle}
            />
          )}
          {field.help && <p style={{ fontSize: "10px", color: "#94a3b8", margin: "4px 0 0" }}>{field.help}</p>}
        </>
      )}
    </div>
  );
}

export function FormPreview({ element }: { element: PageElement }) {
  const s = (element.style || {}) as PageElement["style"];
  const fields = element.content.formFields?.length ? element.content.formFields : PREVIEW_FIELDS;
  const stepCount = Math.max(1, ...fields.map((field) => Math.max(1, field.step || 1)));
  const [step, setStep] = useState(0);
  const [sent, setSent] = useState(false);
  const current = fields.filter((field) => Math.max(1, field.step || 1) === step + 1);
  const stepConfig = element.content.formSteps?.[step];
  const isLast = step >= stepCount - 1;

  return (
    <div style={buildInlineStyle(s) as React.CSSProperties}>
      <div style={{ marginBottom: "16px" }}>
        <h3 style={{ fontSize: "20px", fontWeight: 700, margin: "0 0 6px 0" }}>{element.content.text || "Formulario"}</h3>
        {element.content.subtext && <p style={{ fontSize: "13px", color: "#64748b", margin: 0 }}>{element.content.subtext}</p>}
      </div>
      {sent ? (
        <div style={{ border: "1px solid #bbf7d0", background: "#f0fdf4", color: "#166534", borderRadius: "10px", padding: "16px", fontSize: "13px" }}>
          {element.content.formSuccessMessage || "Gracias, hemos recibido tu mensaje."}
        </div>
      ) : (
        <>
          {stepCount > 1 && (
            <div style={{ marginBottom: "14px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "10px", color: "#64748b", marginBottom: "5px" }}>
                <span>Paso {step + 1} de {stepCount}</span>
                <span>{stepConfig?.title || ""}</span>
              </div>
              <div style={{ height: "5px", background: "#e2e8f0", borderRadius: "999px", overflow: "hidden" }}>
                <div style={{ height: "100%", width: `${((step + 1) / stepCount) * 100}%`, background: "#6366f1", transition: "width .2s" }} />
              </div>
            </div>
          )}
          {stepConfig?.description && (
            <p style={{ fontSize: "11px", color: "#64748b", margin: "0 0 12px" }}>{stepConfig.description}</p>
          )}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(12, minmax(0, 1fr))", gap: "10px 12px" }}>
            {current.map((field) => (
              <React.Fragment key={field.id}>
                <FormFieldPreview field={field} />
              </React.Fragment>
            ))}
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", gap: "8px", marginTop: "14px" }}>
            {step > 0 && (
              <button type="button" onClick={() => setStep((value) => Math.max(0, value - 1))} style={{ padding: "9px 16px", background: "#e2e8f0", color: "#334155", border: "none", borderRadius: "8px", fontSize: "13px", fontWeight: 600, cursor: "pointer" }}>
                {__("Anterior")}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (isLast) setSent(true);
                else setStep((value) => Math.min(stepCount - 1, value + 1));
              }}
              style={{ marginLeft: "auto", padding: "10px 18px", background: "#6366f1", color: "#fff", border: "none", borderRadius: "8px", fontSize: "13px", fontWeight: 600, cursor: "pointer" }}
            >
              {isLast ? element.content.formSubmitLabel || element.content.label || "Enviar" : "Siguiente"}
            </button>
          </div>
        </>
      )}
      <div style={{ fontSize: "10px", color: "#94a3b8", marginTop: "10px", textAlign: "center" }}>
        {fields.length} campo(s) · {stepCount} paso(s) · {element.content.formRecaptcha === false ? "sin reCAPTCHA" : "reCAPTCHA"} · {element.content.formHoneypot === false ? "sin honeypot" : "honeypot"}
      </div>
    </div>
  );
}

/**
 * Preview interactivo del formulario. Canvas lo monta directamente; no se
 * registra como un segundo sistema de widgets.
 */
