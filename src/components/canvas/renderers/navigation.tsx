/**
 * Navegacion — render de widgets en el canvas del editor.
 *
 * Modulo extraido de renderWidgetContent.tsx sin cambios de comportamiento:
 * el cuerpo de cada case se conserva tal cual y solo se agrupa por dominio.
 */
import React from "react";
import { ElementType } from "../../../types";
import { WidgetRenderContext } from "./shared";
import { MenuPreview } from "../../widgets/ThemePreviews";

/** Tipos de widget que resuelve este modulo. */
export const navigationTypes: readonly ElementType[] = [
  ElementType.MENU,
  ElementType.ACCORDION,
  ElementType.TABS,
  ElementType.MENU_ANCHOR,
  ElementType.BREADCRUMBS,
];

export function renderNavigationWidget(ctx: WidgetRenderContext): React.ReactNode {
  const { accordionOpen, activeTab, element, inlineStyle, resolveText, setAccordionOpen, setActiveTab } = ctx;

  switch (element.type) {
    case ElementType.ACCORDION:
      return (
        <div style={inlineStyle as React.CSSProperties}>
          <div className={`vb-accordion${accordionOpen ? " is-open" : ""}`} style={{ border: "1px solid #e2e8f0", borderRadius: "8px", overflow: "hidden" }}>
            <button type="button" className="vb-accordion-header" aria-expanded={accordionOpen} onClick={() => setAccordionOpen((value) => !value)} style={{ width: "100%", padding: "12px 16px", background: "#f8fafc", cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center", border: "none", font: "inherit", textAlign: "left" }}>
              <span style={{ fontSize: "14px", fontWeight: "600" }}>{element.content.text || "Titulo del acordeon"}</span>
              <span style={{ fontSize: "12px", display: "inline-block", transform: accordionOpen ? "rotate(180deg)" : "none", transition: "transform .2s" }}>&#9660;</span>
            </button>
            {accordionOpen && (
              <div className="vb-accordion-panel" style={{ padding: "12px 16px", borderTop: "1px solid #e2e8f0", fontSize: "13px", color: "#475569", lineHeight: "1.6" }}>{element.content.subtext || "Contenido del acordeon desplegable."}</div>
            )}
          </div>
        </div>
      );
    case ElementType.TABS: {
      const tabTitles = element.content.tabTitles?.length ? element.content.tabTitles : ["Tab 1", "Tab 2", "Tab 3"];
      const tabContents = element.content.tabContents?.length
        ? element.content.tabContents
        : [element.content.text || "Contenido de la pestana 1.", element.content.subtext || "Contenido de la pestana 2.", "Contenido de la pestana 3."];
      const safeTab = Math.min(activeTab, tabTitles.length - 1);
      return (
        <div className="vb-tabs" style={inlineStyle as React.CSSProperties}>
          <div className="vb-tabs-nav" role="tablist" style={{ display: "flex", borderBottom: "1px solid #e2e8f0", gap: "0", flexWrap: "wrap" }}>
            {tabTitles.map((title, index) => (
              <button
                key={index}
                type="button"
                role="tab"
                aria-selected={index === safeTab}
                onClick={() => setActiveTab(index)}
                style={{ padding: "8px 16px", fontSize: "13px", fontWeight: index === safeTab ? "600" : "400", color: index === safeTab ? "#6366f1" : "#64748b", border: "none", borderBottom: index === safeTab ? "2px solid #6366f1" : "2px solid transparent", background: "transparent", cursor: "pointer", whiteSpace: "nowrap" }}
              >
                {title}
              </button>
            ))}
          </div>
          <div className="vb-tabs-panel" role="tabpanel" style={{ padding: "16px", fontSize: "13px", color: "#475569", lineHeight: "1.6" }}>{tabContents[safeTab] || ""}</div>
        </div>
      );
    }
    case ElementType.MENU_ANCHOR:
      return <div style={{ ...inlineStyle, display: "flex", alignItems: "center", justifyContent: "center", border: "1px dashed #818cf8", borderRadius: "4px", minHeight: "4px" } as React.CSSProperties}><span style={{ fontSize: "9px", color: "#818cf8", fontWeight: "600", padding: "2px 6px" }}>{element.content.text ? "#" + element.content.text : "Anchor"}</span></div>;
    case ElementType.MENU:
      return <MenuPreview element={element} resolveText={resolveText} />;
    case ElementType.BREADCRUMBS:
      const crumbs = ["Inicio", "Categoria", element.content.text || "Pagina actual"];
      return <div style={inlineStyle as React.CSSProperties}>{crumbs.map((c, i) => <span key={i}><a href="#" style={{ color: i < crumbs.length - 1 ? "#6366f1" : "#475569", textDecoration: "none", fontWeight: i < crumbs.length - 1 ? "400" : "600" }} onClick={(e) => e.preventDefault()}>{c}</a>{i < crumbs.length - 1 && <span style={{ color: "#94a3b8", margin: "0 8px" }}>/</span>}</span>)}</div>;
  }

  return undefined;
}
