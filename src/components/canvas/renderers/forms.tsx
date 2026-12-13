/**
 * Formularios — render de widgets en el canvas del editor.
 *
 * Modulo extraido de renderWidgetContent.tsx sin cambios de comportamiento:
 * el cuerpo de cada case se conserva tal cual y solo se agrupa por dominio.
 */
import React from "react";
import { ElementType } from "../../../types";
import { WidgetRenderContext } from "./shared";
import { FormPreview } from "../../widgets/FormPreview";
import { __ } from "../../../i18n";

/** Tipos de widget que resuelve este modulo. */
export const formsTypes: readonly ElementType[] = [
  ElementType.FORM,
  ElementType.NEWSLETTER,
  ElementType.LOGIN,
  ElementType.SEARCH,
];

export function renderFormsWidget(ctx: WidgetRenderContext): React.ReactNode {
  const { element, inlineStyle } = ctx;

  switch (element.type) {
    case ElementType.FORM:
      return <FormPreview element={element} />;
    case ElementType.LOGIN:
      return <div style={inlineStyle as React.CSSProperties}><h3 style={{ fontSize: "20px", fontWeight: "700", margin: "0 0 4px 0" }}>{element.content.text || "Iniciar Sesion"}</h3><p style={{ fontSize: "13px", color: "#64748b", margin: "0 0 20px 0" }}>{element.content.subtext || "Accede a tu cuenta"}</p>{["Usuario", "Contraseña"].map((label, i) => <div key={i} style={{ marginBottom: "12px" }}><label style={{ fontSize: "12px", fontWeight: "600", display: "block", marginBottom: "4px", color: "#475569" }}>{label}</label><input type={i === 0 ? "text" : "password"} style={{ width: "100%", padding: "10px 12px", border: "1px solid #e2e8f0", borderRadius: "8px", fontSize: "13px", boxSizing: "border-box" }} disabled /></div>)}<button style={{ width: "100%", padding: "10px", backgroundColor: "#6366f1", color: "#fff", border: "none", borderRadius: "8px", fontSize: "14px", fontWeight: "600", cursor: "pointer" }}>{__("Entrar")}</button></div>;
    case ElementType.SEARCH:
      return <div style={inlineStyle as React.CSSProperties}><div style={{ display: "flex", alignItems: "center", border: "1px solid #e2e8f0", borderRadius: "8px", overflow: "hidden" }}><input type="text" placeholder={element.content.text || "Buscar..."} style={{ flex: 1, padding: "10px 16px", border: "none", fontSize: "14px", outline: "none", minWidth: 0 }} disabled /><button style={{ padding: "10px 20px", backgroundColor: "#6366f1", color: "#fff", border: "none", fontSize: "14px", fontWeight: "600", cursor: "pointer", whiteSpace: "nowrap" }}>{__("Buscar")}</button></div></div>;
    case ElementType.NEWSLETTER:
      return <div style={inlineStyle as React.CSSProperties}><h3 style={{ fontSize: "22px", fontWeight: "800", margin: "0 0 8px 0" }}>{element.content.text || "Suscribete"}</h3><p style={{ fontSize: "14px", opacity: 0.9, margin: "0 0 20px 0", lineHeight: "1.5" }}>{element.content.subtext || "Recibe las ultimas noticias."}</p><div style={{ display: "flex", alignItems: "center", maxWidth: "400px", margin: "0 auto" }}><input type="email" placeholder={__("tu@email.com")} style={{ flex: 1, padding: "10px 16px", border: "2px solid rgba(255,255,255,0.3)", borderRadius: "8px 0 0 8px", fontSize: "14px", outline: "none", backgroundColor: "rgba(255,255,255,0.1)", color: "#fff", minWidth: 0 }} disabled /><button style={{ padding: "10px 20px", backgroundColor: "#10b981", color: "#fff", border: "none", borderRadius: "0 8px 8px 0", fontSize: "14px", fontWeight: "600", cursor: "pointer", whiteSpace: "nowrap" }}>{__("Suscribir")}</button></div></div>;
  }

  return undefined;
}
