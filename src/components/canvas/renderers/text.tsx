/**
 * Contenido y tipografia — render de widgets en el canvas del editor.
 *
 * Modulo extraido de renderWidgetContent.tsx sin cambios de comportamiento:
 * el cuerpo de cada case se conserva tal cual y solo se agrupa por dominio.
 */
import React from "react";
import { ElementType } from "../../../types";
import { WidgetRenderContext, safeWidgetUrl } from "./shared";
import { Box } from "lucide-react";
import { sanitizeRichText } from "../../../utils/sanitize";
import { withoutButtonVisual } from "../../../utils/styleBuilder";
import { ICON_LIST_MAP, DEFAULT_ICON_LIST_ICON } from "../../../utils/iconList";
import { __ } from "../../../i18n";

/** Tipos de widget que resuelve este modulo. */
export const textTypes: readonly ElementType[] = [
  ElementType.HEADING,
  ElementType.PARAGRAPH,
  ElementType.BUTTON,
  ElementType.STAT_CARD,
  ElementType.ICON_BOX,
  ElementType.TESTIMONIAL,
  ElementType.PROGRESS_BAR,
  ElementType.ALERT,
  ElementType.PRICE_TABLE,
  ElementType.FLIP_BOX,
  ElementType.STAR_RATING,
  ElementType.CTA,
  ElementType.TEAM_MEMBER,
  ElementType.BLOCKQUOTE,
  ElementType.ICON_LIST,
  ElementType.IMAGE_BOX,
  ElementType.ANIMATED_HEADLINE,
  ElementType.TABLE_OF_CONTENTS,
  ElementType.PRICE_LIST,
  ElementType.TESTIMONIAL_CAROUSEL,
];

export function renderTextWidget(ctx: WidgetRenderContext): React.ReactNode {
  const { carouselIndex, customIcons, element, handleBlur, handleRichKeyDown, handleRichPaste, inlineStyle, innerInlineStyle, isEditing, resolveText, richEditorRef, richToolbar, s, setCarouselIndex } = ctx;

  switch (element.type) {
    case ElementType.HEADING: {
      const displayText = resolveText(element.content.text);
      const cleanText = sanitizeRichText(displayText, false);
      const HTag = (s.htmlTag || "h2") as React.ElementType;
      if (isEditing) return (
        <>
          {richToolbar(false)}
          <HTag
            ref={(node: HTMLElement | null) => { richEditorRef.current = node; }}
            contentEditable
            suppressContentEditableWarning
            className="vb-rich-text"
            onBlur={handleBlur}
            onKeyDown={handleRichKeyDown}
            onPaste={handleRichPaste}
            style={{ ...inlineStyle, outline: "none", cursor: "text", minWidth: "60px" } as React.CSSProperties}
            dangerouslySetInnerHTML={{ __html: cleanText }}
          />
        </>
      );
      return <HTag className="vb-rich-text" style={{ ...inlineStyle, cursor: "pointer", columnCount: s.columnCount } as React.CSSProperties} dangerouslySetInnerHTML={{ __html: cleanText || "Encabezado" }} />;
    }
    case ElementType.PARAGRAPH: {
      const displayText = resolveText(element.content.text);
      const cleanText = sanitizeRichText(displayText, true);
      const hasBlocks = /<(ul|ol|li|p|div|blockquote)\b/i.test(cleanText);
      const ParagraphTag: React.ElementType = hasBlocks ? "div" : "p";
      if (isEditing) return (
        <>
          {richToolbar(true)}
          <div
            ref={(node) => { richEditorRef.current = node; }}
            contentEditable
            suppressContentEditableWarning
            className="vb-rich-text"
            onBlur={handleBlur}
            onKeyDown={handleRichKeyDown}
            onPaste={handleRichPaste}
            style={{ ...inlineStyle, outline: "none", cursor: "text", minWidth: "60px" } as React.CSSProperties}
            dangerouslySetInnerHTML={{ __html: cleanText }}
          />
        </>
      );
      return <ParagraphTag className="vb-rich-text" style={{ ...inlineStyle, cursor: "pointer", columnCount: s.columnCount } as React.CSSProperties} dangerouslySetInnerHTML={{ __html: cleanText || "Lorem ipsum dolor sit amet." }} />;
    }
    case ElementType.BUTTON:
      return <div style={{ ...withoutButtonVisual(inlineStyle), textAlign: s.textAlign || "center" } as React.CSSProperties}><a href={element.content.linkUrl || "#"} target={s.linkTarget || "_self"} style={{ ...innerInlineStyle, display: "inline-block", cursor: "pointer", textDecoration: (innerInlineStyle as any).textDecoration || "none" }} onClick={(e) => e.preventDefault()}>{element.content.label || "Boton"}</a></div>;
    case ElementType.STAT_CARD:
      return <div style={{ ...inlineStyle, display: "flex", flexDirection: "column", alignItems: "center" } as React.CSSProperties}><span style={{ fontSize: "12px", textTransform: "uppercase", letterSpacing: "0.05em", opacity: 0.6, marginBottom: "4px" }}>{resolveText(element.content.text) || "Metrica"}</span><span style={{ fontSize: s.fontSize || "36px", fontWeight: s.fontWeight || "900" }}>{element.content.statValue || "0"}<span style={{ color: "#10b981", marginLeft: "4px" }}>{element.content.statSuffix || ""}</span></span></div>;
    case ElementType.ICON_BOX:
      {
        const customIcon = customIcons.find((icon) => icon.id === element.content.iconId);
        const iconMarkup = customIcon?.svg
          ? <span className="vb-icon-preview" style={{ display: "flex", width: "24px", height: "24px", color: "#fff" }} dangerouslySetInnerHTML={{ __html: customIcon.svg }} />
          : <Box className="w-6 h-6" />;
        return <div style={{ ...inlineStyle, display: "flex", flexDirection: "column", alignItems: s.textAlign === "center" ? "center" : s.textAlign === "right" ? "flex-end" : "flex-start" } as React.CSSProperties}><div style={{ width: "48px", height: "48px", borderRadius: "12px", backgroundColor: "#6366f1", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: "16px", fontSize: "24px", color: "#fff" }}>{iconMarkup}</div><h3 style={{ fontSize: "20px", fontWeight: "700", margin: 0, marginBottom: "8px", color: s.textColor || "#1e293b" }}>{element.content.text || "Titulo"}</h3><p style={{ fontSize: "14px", color: "#64748b", margin: 0, lineHeight: "1.6" }}>{element.content.subtext || "Descripcion del servicio o caracteristica."}</p></div>;
      }
    case ElementType.TESTIMONIAL:
      return <div style={{ ...inlineStyle, display: "flex", flexDirection: "column" } as React.CSSProperties}><div style={{ fontSize: "32px", color: "#818cf8", lineHeight: "1", marginBottom: "8px", opacity: 0.6 }}>"</div><p style={{ fontSize: s.fontSize || "16px", lineHeight: "1.7", color: s.textColor || "#475569", margin: 0, marginBottom: "16px", fontStyle: "italic" }}>{element.content.text || "Excelente servicio, altamente recomendado."}</p><div style={{ display: "flex", alignItems: "center", marginTop: "auto" }}>{element.content.url ? <img src={element.content.url} alt="" style={{ width: "40px", height: "40px", borderRadius: "50%", objectFit: "cover", marginRight: "12px" }} /> : <div style={{ width: "40px", height: "40px", borderRadius: "50%", backgroundColor: "#e2e8f0", marginRight: "12px" }} />}<div><div style={{ fontSize: "14px", fontWeight: "600", color: s.textColor || "#1e293b" }}>{element.content.subtext || "Cliente"}</div></div></div></div>;
    case ElementType.PROGRESS_BAR:
      return <div style={inlineStyle as React.CSSProperties}><div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px", fontSize: "12px", color: "#475569" }}><span>{element.content.text || "Habilidad"}</span><span>{element.content.statValue || "75"}%</span></div><div style={{ width: "100%", height: "8px", background: "#e2e8f0", borderRadius: "4px", overflow: "hidden" }}><div style={{ width: `${element.content.statValue || "75"}%`, height: "100%", background: "linear-gradient(90deg, #6366f1, #10b981)", borderRadius: "4px", transition: "width 0.5s ease" }} /></div></div>;
    case ElementType.ALERT:
      return <div style={{ ...inlineStyle, display: "flex", alignItems: "flex-start" } as React.CSSProperties}><div style={{ width: "20px", height: "20px", borderRadius: "50%", backgroundColor: "#3b82f6", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "10px", fontWeight: "700", marginRight: "12px", flexShrink: 0, marginTop: "1px" }}>i</div><div><div style={{ fontSize: "14px", fontWeight: "600", marginBottom: "4px" }}>{element.content.text || "Informacion importante"}</div><div style={{ fontSize: "12px", opacity: 0.7 }}>{element.content.subtext || "Detalles adicionales del mensaje."}</div></div></div>;
    case ElementType.PRICE_TABLE:
      return <div style={inlineStyle as React.CSSProperties}><div style={{ fontSize: "14px", fontWeight: "600", color: "#6366f1", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "8px" }}>{element.content.text || "Plan Basico"}</div><div style={{ fontSize: "48px", fontWeight: "900", marginBottom: "4px" }}><span style={{ fontSize: "20px" }}>{element.content.statSuffix || "$"}</span>{element.content.statValue || "29"}<span style={{ fontSize: "14px", color: "#94a3b8", fontWeight: "400" }}>/mes</span></div><div style={{ fontSize: "13px", color: "#64748b", lineHeight: "1.8", marginTop: "16px", borderTop: "1px solid #e2e8f0", paddingTop: "16px" }}>{element.content.subtext || "Incluye todas las caracteristicas basicas."}</div><button style={{ marginTop: "16px", width: "100%", padding: "10px", background: "#6366f1", color: "#fff", border: "none", borderRadius: "8px", fontSize: "13px", fontWeight: "600", cursor: "pointer" }}>{__("Empezar")}</button></div>;
    case ElementType.FLIP_BOX:
      return (
        <div style={inlineStyle as React.CSSProperties}>
          <div className="vb-flip" tabIndex={0}>
            <div className="vb-flip-inner">
              <div className="vb-flip-face vb-flip-front">
                <div style={{ fontSize: "16px", fontWeight: "700", marginBottom: "8px" }}>{element.content.text || "Texto Frontal"}</div>
              </div>
              <div className="vb-flip-face vb-flip-back">
                <div style={{ fontSize: "13px", lineHeight: 1.6 }}>{element.content.subtext || "Texto trasero al hacer hover."}</div>
              </div>
            </div>
          </div>
        </div>
      );
    case ElementType.STAR_RATING:
      return <div style={inlineStyle as React.CSSProperties}>{"★".repeat(parseInt(element.content.statValue || "5")).padEnd(5, "☆").split("").map((s, i) => <span key={i} style={{ color: i < parseInt(element.content.statValue || "5") ? "#fbbf24" : "#d1d5db" }}>{s}</span>)}</div>;
    case ElementType.CTA:
      return <div style={inlineStyle as React.CSSProperties}><h2 style={{ fontSize: "28px", fontWeight: "800", margin: "0 0 12px 0", color: s.textColor || "#fff" }}>{element.content.text || "Llamado a la accion"}</h2><p style={{ fontSize: "16px", opacity: 0.9, margin: "0 0 24px 0", lineHeight: "1.6" }}>{element.content.subtext || "Texto descriptivo del CTA."}</p><a href={element.content.linkUrl || "#"} style={{ display: "inline-block", padding: "12px 28px", backgroundColor: "#ffffff", color: "#6366f1", borderRadius: "8px", fontWeight: "700", fontSize: "14px", textDecoration: "none", cursor: "pointer" }} onClick={(e) => e.preventDefault()}>{element.content.label || "Empezar ahora"}</a></div>;
    case ElementType.TEAM_MEMBER:
      return <div style={inlineStyle as React.CSSProperties}><div style={{ width: "80px", height: "80px", borderRadius: "50%", overflow: "hidden", margin: "0 auto 16px", backgroundColor: "#e2e8f0" }}>{element.content.url ? <img src={element.content.url} alt={element.content.alt || ""} style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", color: "#94a3b8", fontSize: "24px" }}>👤</div>}</div><h3 style={{ fontSize: "16px", fontWeight: "700", margin: "0 0 4px 0" }}>{element.content.text || "Nombre"}</h3><p style={{ fontSize: "13px", color: "#64748b", margin: 0 }}>{element.content.subtext || "Cargo"}</p></div>;
    case ElementType.BLOCKQUOTE:
      return <div style={{ ...inlineStyle, display: "flex", alignItems: "flex-start" } as React.CSSProperties}><div style={{ width: "4px", borderRadius: "2px", backgroundColor: "#6366f1", marginRight: "16px", alignSelf: "stretch", flexShrink: 0 }} /><div><p style={{ fontSize: s.fontSize || "16px", lineHeight: "1.8", color: s.textColor || "#334155", margin: "0 0 12px 0", fontStyle: "italic" }}>{element.content.text || "La innovacion distingue a los lideres de los seguidores."}</p><p style={{ fontSize: "13px", color: "#6366f1", fontWeight: "600", margin: 0 }}>— {element.content.subtext || "Steve Jobs"}</p></div></div>;
    case ElementType.ICON_LIST: {
      const defaults = [
        { icon: "check", text: "Primer beneficio destacado" },
        { icon: "check", text: "Segundo beneficio destacado" },
        { icon: "check", text: "Tercer beneficio destacado" },
      ];
      const items = element.content.items?.length ? element.content.items : defaults;
      return (
        <ul
          style={{
            ...inlineStyle,
            listStyle: "none",
            display: "flex",
            flexDirection: "column",
            gap: s.gap || "10px",
          } as React.CSSProperties}
        >
          {items.map((item, index) => {
            const Icon = ICON_LIST_MAP[item.icon || DEFAULT_ICON_LIST_ICON] || ICON_LIST_MAP[DEFAULT_ICON_LIST_ICON];
            return (
              <li key={item.id || index} style={{ display: "flex", alignItems: "flex-start", gap: "10px" }}>
                <span
                  className="vb-icon-list-icon"
                  aria-hidden="true"
                  style={{ display: "inline-flex", flexShrink: 0, color: s.textColor || "#4f46e5", marginTop: "2px" }}
                >
                  <Icon style={{ width: "1em", height: "1em" }} />
                </span>
                <span className="vb-icon-list-text">{item.text || ""}</span>
              </li>
            );
          })}
        </ul>
      );
    }
    case ElementType.IMAGE_BOX: {
      const imageUrl = safeWidgetUrl(element.content.url);
      const linkUrl = safeWidgetUrl(element.content.linkUrl);
      const title = resolveText(element.content.text) || "Título de la imagen";
      const description = element.content.subtext || "";
      return (
        <div style={{ ...inlineStyle, overflow: "hidden" } as React.CSSProperties}>
          <div style={{ aspectRatio: "16 / 10", backgroundColor: "#f1f5f9", overflow: "hidden" }}>
            {imageUrl ? (
              <img
                src={imageUrl}
                alt={element.content.alt || ""}
                loading="lazy"
                decoding="async"
                style={{ width: "100%", height: "100%", objectFit: s.objectFit || "cover", display: "block" }}
              />
            ) : (
              <div style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center", color: "#94a3b8", fontSize: "12px" }}>
                {__("Selecciona una imagen")}
              </div>
            )}
          </div>
          <div style={{ padding: "16px" }}>
            {linkUrl ? (
              <a
                href={linkUrl}
                target={s.linkTarget || "_self"}
                onClick={(event) => event.preventDefault()}
                style={{ fontSize: "1.2em", fontWeight: "700", color: "inherit", textDecoration: "none", display: "block", marginBottom: "6px" }}
              >
                {title}
              </a>
            ) : (
              <h3 style={{ fontSize: "1.2em", fontWeight: "700", margin: "0 0 6px" }}>{title}</h3>
            )}
            <p style={{ fontSize: "14px", lineHeight: "1.6", color: "#64748b", margin: 0 }}>{description}</p>
            {linkUrl && (
              <span style={{ display: "inline-block", marginTop: "10px", fontSize: "12px", fontWeight: "700", color: "#4f46e5" }}>
                {__("Leer más")} →
              </span>
            )}
          </div>
        </div>
      );
    }
    case ElementType.ANIMATED_HEADLINE: {
      const Tag = (["h1", "h2", "h3", "h4", "h5", "h6", "p", "div"].includes(s.htmlTag) ? s.htmlTag : "h2") as React.ElementType;
      const animation = element.content.headlineAnimation === "underline" ? "underline" : "fade";
      return (
        <Tag
          className={`vb-animated-headline vb-animated-headline--${animation}`}
          style={{ ...inlineStyle, cursor: "pointer" } as React.CSSProperties}
        >
          <span className="vb-animated-headline-text">{resolveText(element.content.text) || "Diseña más rápido con"} </span>
          <span className="vb-animated-headline-highlight">
            <span className="vb-animated-headline-highlight-text">{element.content.subtext || "Velocity Builder"}</span>
          </span>
        </Tag>
      );
    }
    case ElementType.TABLE_OF_CONTENTS: {
      const defaults = [
        { text: "Introducción", linkUrl: "#introduccion", level: 1 as const },
        { text: "Primera sección", linkUrl: "#primera-seccion", level: 2 as const },
        { text: "Segunda sección", linkUrl: "#segunda-seccion", level: 2 as const },
      ];
      const items = element.content.items?.length ? element.content.items : defaults;
      return (
        <nav className="vb-toc" aria-label={__("Tabla de contenidos")} style={inlineStyle as React.CSSProperties}>
          <ol className="vb-toc-list" style={{ listStyle: "none" }}>
            {items.map((item, index) => (
              <li key={item.id || index} style={{ paddingLeft: item.level === 2 ? "16px" : 0 }}>
                <a
                  href={safeWidgetUrl(item.linkUrl) || "#"}
                  onClick={(event) => event.preventDefault()}
                  style={{ color: "inherit", textDecoration: "none", display: "inline-block", padding: "2px 0" }}
                >
                  {item.text || "Sección"}
                </a>
              </li>
            ))}
          </ol>
        </nav>
      );
    }
    case ElementType.TESTIMONIAL_CAROUSEL: {
      const defaults = [
        { text: "Excelente servicio, transformo completamente nuestro sitio web.", author: "Maria Garcia", role: "CEO, Estudio Norte", rating: 5, imageUrl: "" },
        { text: "La velocidad de carga mejoro desde el primer dia.", author: "Carlos Ruiz", role: "Fundador, Cafe Central", rating: 5, imageUrl: "" },
        { text: "El editor es claro y el soporte respondio muy rapido.", author: "Ana Torres", role: "Marketing, Tienda Lunar", rating: 4, imageUrl: "" },
      ];
      const items = element.content.items?.length ? element.content.items : defaults;
      const safeIndex = Math.min(Math.max(0, Number(carouselIndex) || 0), items.length - 1);
      const showDots = element.content.showDots !== false;
      const rtlPreview = typeof document !== "undefined" && document.documentElement.dir === "rtl";
      return (
        <div
          className="vb-testimonial-carousel"
          style={{ ...inlineStyle, position: "relative", overflow: "hidden" } as React.CSSProperties}
          role="region"
          aria-roledescription="carrusel"
          aria-label={__("Testimonios")}
        >
          <div style={{ display: "flex", transition: "transform .3s ease", transform: `translateX(${rtlPreview ? safeIndex * 100 : -safeIndex * 100}%)` }}>
            {items.map((item, index) => {
              const rating = Math.min(5, Math.max(1, Number(item.rating) || 5));
              const image = safeWidgetUrl(item.imageUrl);
              return (
                <div key={item.id || index} style={{ minWidth: "100%", flexShrink: 0 }}>
                  <figure className="vb-tcarousel-card" style={{ margin: 0, padding: "24px", background: "#fff", border: "1px solid #e2e8f0", borderRadius: "14px" }}>
                    <div className="vb-tcarousel-stars" role="img" aria-label={`${rating} ${__("de 5 estrellas")}`} style={{ color: "#f59e0b", fontSize: "14px", letterSpacing: "1px", marginBottom: "10px" }}>
                      {"★".repeat(rating)}{"☆".repeat(5 - rating)}
                    </div>
                    <blockquote style={{ margin: "0 0 16px 0", fontSize: s.fontSize || "16px", lineHeight: 1.7, color: s.textColor || "#334155", fontStyle: "italic" }}>
                      {resolveText(item.text || "")}
                    </blockquote>
                    <figcaption style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                      {image ? (
                        <img src={image} alt="" style={{ width: "40px", height: "40px", borderRadius: "50%", objectFit: "cover" }} />
                      ) : (
                        <span aria-hidden="true" style={{ width: "40px", height: "40px", borderRadius: "50%", background: "#e2e8f0", flexShrink: 0 }} />
                      )}
                      <span>
                        <strong style={{ display: "block", fontSize: "13px", color: s.textColor || "#1e293b" }}>{item.author || __("Cliente")}</strong>
                        <span style={{ display: "block", fontSize: "11px", color: "#64748b" }}>{item.role || ""}</span>
                      </span>
                    </figcaption>
                  </figure>
                </div>
              );
            })}
          </div>
          {items.length > 1 && (
            <>
              <button
                type="button"
                onClick={(event) => { event.stopPropagation(); setCarouselIndex((value: number) => (value - 1 + items.length) % items.length); }}
                aria-label={__("Testimonio anterior")}
                style={{ position: "absolute", left: rtlPreview ? undefined : "8px", right: rtlPreview ? "8px" : undefined, top: "50%", transform: "translateY(-50%)", width: "34px", height: "34px", borderRadius: "50%", border: "none", background: "rgba(15,23,42,.45)", color: "#fff", cursor: "pointer", zIndex: 5 }}
              >
                {rtlPreview ? "›" : "‹"}
              </button>
              <button
                type="button"
                onClick={(event) => { event.stopPropagation(); setCarouselIndex((value: number) => (value + 1) % items.length); }}
                aria-label={__("Testimonio siguiente")}
                style={{ position: "absolute", left: rtlPreview ? "8px" : undefined, right: rtlPreview ? undefined : "8px", top: "50%", transform: "translateY(-50%)", width: "34px", height: "34px", borderRadius: "50%", border: "none", background: "rgba(15,23,42,.45)", color: "#fff", cursor: "pointer", zIndex: 5 }}
              >
                {rtlPreview ? "‹" : "›"}
              </button>
              {showDots && (
                <div style={{ position: "absolute", bottom: "10px", left: "50%", transform: "translateX(-50%)", display: "flex", gap: "6px", zIndex: 5 }}>
                  {items.map((_, index) => (
                    <button
                      key={index}
                      type="button"
                      onClick={(event) => { event.stopPropagation(); setCarouselIndex(index); }}
                      aria-label={`${__("Ir al testimonio")} ${index + 1}`}
                      style={{ width: "8px", height: "8px", borderRadius: "50%", border: "none", padding: 0, cursor: "pointer", background: index === safeIndex ? "#4f46e5" : "#cbd5e1" }}
                    />
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      );
    }
    case ElementType.PRICE_LIST: {
      const defaults = [
        { name: "Cafe de especialidad", description: "Grano de origen, tueste medio", price: "$4.50", badge: "Popular" },
        { name: "Prensa francesa", description: "Para dos personas", price: "$6.00", badge: "" },
        { name: "Postre del dia", description: "Consulta disponibilidad", price: "$5.50", badge: "" },
      ];
      const items = element.content.items?.length ? element.content.items : defaults;
      const showDividers = element.content.showDividers !== false;
      return (
        <div className="vb-price-list" style={{ ...inlineStyle } as React.CSSProperties}>
          <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column" }}>
            {items.map((item, index) => (
              <li
                key={item.id || index}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  gap: "16px",
                  padding: "12px 0",
                  borderBottom: showDividers && index < items.length - 1 ? "1px solid #e2e8f0" : "none",
                }}
              >
                <span style={{ display: "flex", flexDirection: "column", gap: "4px", minWidth: 0 }}>
                  <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px", fontSize: "14px", fontWeight: 700, color: s.textColor || "#1e293b" }}>
                    {resolveText(item.name || "")}
                    {item.badge ? (
                      <span style={{ borderRadius: "999px", background: "#eef2ff", color: "#4338ca", padding: "2px 8px", fontSize: "9px", fontWeight: 700, letterSpacing: ".04em", textTransform: "uppercase" }}>
                        {item.badge}
                      </span>
                    ) : null}
                  </span>
                  {item.description ? (
                    <span style={{ fontSize: "12px", color: "#64748b", lineHeight: 1.5 }}>{resolveText(item.description)}</span>
                  ) : null}
                </span>
                <span style={{ flexShrink: 0, color: "#4f46e5", fontSize: "14px", fontWeight: 800, whiteSpace: "nowrap", textAlign: "end", fontVariantNumeric: "tabular-nums" }}>
                  {resolveText(item.price || "")}
                </span>
              </li>
            ))}
          </ul>
        </div>
      );
    }
  }

  return undefined;
}
