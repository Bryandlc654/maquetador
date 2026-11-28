import React from "react";
import { ElementType, type PageElement } from "../../types";
import { buildInlineStyle } from "../../utils/styleBuilder";
import { __ } from "../../i18n";

interface PreviewProps {
  element: PageElement;
  resolveText?: (text?: string) => string;
}

/**
 * Previews de menu y widgets dinamicos de tema. Canvas es el unico renderer:
 * estos componentes solo aportan el marcado del preview y reciben el texto ya
 * resuelto, sin registrar un segundo sistema de widgets.
 */

const DEMO_ITEMS = ["Inicio", "Servicios", "Blog", "Contacto"];

export function MenuPreview({ element, resolveText }: PreviewProps) {
  const s = (element.style || {}) as PageElement["style"];
  const label = resolveText?.(element.content.menuToggleLabel) || element.content.menuToggleLabel || "Menú";
  const mobileBehavior = element.content.mobileBehavior || "hamburger";
  const submenuStyle = element.content.submenuStyle || "dropdown";
  const isOffcanvas = mobileBehavior === "offcanvas";
  const items = DEMO_ITEMS;

  return (
    <div style={buildInlineStyle(s) as React.CSSProperties}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "16px", flexWrap: "wrap" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "18px", flexWrap: "wrap", fontSize: s.fontSize || "14px", fontWeight: 600 }}>
          {items.map((item: string, index: number) => (
            <span key={`${item}-${index}`} style={{ display: "inline-flex", alignItems: "center", gap: "4px", color: index === 0 ? "#4f46e5" : s.textColor || "#334155" }}>
              {item}
              {index === 1 && <span style={{ fontSize: "8px", opacity: 0.6 }}>▼</span>}
            </span>
          ))}
        </div>
        <span title={mobileBehavior} style={{ display: "inline-flex", alignItems: "center", gap: "4px", padding: "5px 8px", border: "1px solid #e2e8f0", borderRadius: "7px", fontSize: "10px", color: "#64748b" }}>
          ☰ {label}
          {isOffcanvas ? " · off-canvas" : ""}
        </span>
      </div>
      <div style={{ marginTop: "8px", fontSize: "9px", color: "#94a3b8" }}>
        Submenú: {submenuStyle} · Móvil: {mobileBehavior}
      </div>
    </div>
  );
}

function PostTitle({ element, resolveText }: PreviewProps) {
  const s = (element.style || {}) as PageElement["style"];
  return (
    <h1 style={{ ...buildInlineStyle(s), margin: 0, fontSize: s.fontSize || "30px", fontWeight: s.fontWeight || "800", color: s.textColor || "#0f172a" } as React.CSSProperties}>
      {resolveText?.(element.content.text) || element.content.text || "Título de la entrada"}
    </h1>
  );
}

function PostContent({ element }: PreviewProps) {
  const s = (element.style || {}) as PageElement["style"];
  return (
    <div style={{ ...buildInlineStyle(s), fontSize: s.fontSize || "15px", lineHeight: 1.75, color: s.textColor || "#475569" } as React.CSSProperties}>
      <p style={{ margin: "0 0 12px" }}>
        {__("Este es el contenido dinámico de la entrada. En el frontend se sustituye por el contenido real de WordPress.")}
      </p>
      <p style={{ margin: 0 }}>
        {__("Puedes combinar este widget con imagen destacada, metadatos y navegación entre entradas.")}
      </p>
    </div>
  );
}

function PostExcerpt({ element, resolveText }: PreviewProps) {
  const s = (element.style || {}) as PageElement["style"];
  return (
    <p style={{ ...buildInlineStyle(s), margin: 0, fontSize: s.fontSize || "14px", lineHeight: 1.7, color: s.textColor || "#64748b" } as React.CSSProperties}>
      {resolveText?.("{post_excerpt}") || "Resumen breve de la entrada que se muestra en archivos y listados."}
    </p>
  );
}

function PostFeaturedImage({ element }: PreviewProps) {
  const s = (element.style || {}) as PageElement["style"];
  const url = element.content.url || "https://images.unsplash.com/photo-1486312338219-ce68d2c6f44d?w=900";
  return (
    <div style={{ ...buildInlineStyle(s), overflow: "hidden", borderRadius: s.borderRadius || "12px" } as React.CSSProperties}>
      <img src={url} alt={__("Imagen destacada")} style={{ display: "block", width: "100%", height: "auto", objectFit: s.objectFit || "cover" }} />
    </div>
  );
}

function PostInfo({ element, resolveText }: PreviewProps) {
  const s = (element.style || {}) as PageElement["style"];
  const date = resolveText?.("{post_date}") || "1 de enero de 2026";
  const author = resolveText?.("{post_author}") || "Autor";
  const terms = resolveText?.("{post_terms}") || "Categoría";
  return (
    <div style={{ ...buildInlineStyle(s), display: "flex", flexWrap: "wrap", gap: "8px 16px", fontSize: "12px", color: s.textColor || "#64748b" } as React.CSSProperties}>
      <span>{date}</span>
      <span>·</span>
      <span>{author}</span>
      <span>·</span>
      <span style={{ color: "#4f46e5", fontWeight: 600 }}>{terms}</span>
    </div>
  );
}

function PostComments({ element }: PreviewProps) {
  const s = (element.style || {}) as PageElement["style"];
  return (
    <div style={{ ...buildInlineStyle(s) } as React.CSSProperties}>
      <h3 style={{ margin: "0 0 12px", fontSize: "16px", fontWeight: 700 }}>{__("Comentarios (2)")}</h3>
      {["Ana", "Luis"].map((name, index) => (
        <div key={name} style={{ display: "flex", gap: "10px", padding: "10px 0", borderTop: index === 0 ? "none" : "1px solid #f1f5f9" }}>
          <div style={{ width: "32px", height: "32px", borderRadius: "50%", background: "#e0e7ff", color: "#4338ca", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: "12px", flexShrink: 0 }}>
            {name.charAt(0)}
          </div>
          <div>
            <div style={{ fontSize: "12px", fontWeight: 700, color: "#334155" }}>{name}</div>
            <div style={{ fontSize: "12px", color: "#64748b" }}>{__("Comentario de ejemplo pendiente de moderación.")}</div>
          </div>
        </div>
      ))}
    </div>
  );
}

function PostNavigation({ element }: PreviewProps) {
  const s = (element.style || {}) as PageElement["style"];
  return (
    <div style={{ ...buildInlineStyle(s), display: "flex", justifyContent: "space-between", gap: "12px" } as React.CSSProperties}>
      <div style={{ flex: 1, padding: "12px", border: "1px solid #e2e8f0", borderRadius: "10px" }}>
        <div style={{ fontSize: "9px", textTransform: "uppercase", letterSpacing: "0.08em", color: "#94a3b8", fontWeight: 700 }}>{__("Anterior")}</div>
        <div style={{ fontSize: "12px", fontWeight: 600, color: "#334155" }}>{__("Entrada anterior")}</div>
      </div>
      <div style={{ flex: 1, padding: "12px", border: "1px solid #e2e8f0", borderRadius: "10px", textAlign: "right" }}>
        <div style={{ fontSize: "9px", textTransform: "uppercase", letterSpacing: "0.08em", color: "#94a3b8", fontWeight: 700 }}>{__("Siguiente")}</div>
        <div style={{ fontSize: "12px", fontWeight: 600, color: "#334155" }}>{__("Entrada siguiente")}</div>
      </div>
    </div>
  );
}

function AuthorBox({ element, resolveText }: PreviewProps) {
  const s = (element.style || {}) as PageElement["style"];
  const author = resolveText?.("{post_author}") || "Autor del sitio";
  return (
    <div style={{ ...buildInlineStyle(s), display: "flex", gap: "14px", alignItems: "flex-start", padding: "16px", border: "1px solid #e2e8f0", borderRadius: "12px" } as React.CSSProperties}>
      <div style={{ width: "48px", height: "48px", borderRadius: "50%", background: "#e0e7ff", color: "#4338ca", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, flexShrink: 0 }}>
        {author.charAt(0)}
      </div>
      <div>
        <div style={{ fontSize: "14px", fontWeight: 700, color: "#0f172a" }}>{author}</div>
        <p style={{ margin: "4px 0 0", fontSize: "12px", lineHeight: 1.6, color: "#64748b" }}>
          {__("Biografía del autor. Se sustituye automáticamente por la descripción del perfil de WordPress.")}
        </p>
      </div>
    </div>
  );
}

function ArchivePreview({ element }: PreviewProps) {
  const s = (element.style || {}) as PageElement["style"];
  return (
    <div style={{ ...buildInlineStyle(s), display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "16px" } as React.CSSProperties}>
      {[1, 2, 3].map((index) => (
        <div key={index} style={{ border: "1px solid #e2e8f0", borderRadius: "10px", overflow: "hidden", background: "#fff" }}>
          <div style={{ height: "90px", background: "#f1f5f9" }} />
          <div style={{ padding: "10px" }}>
            <div style={{ fontSize: "12px", fontWeight: 700, color: "#334155" }}>Entrada {index}</div>
            <div style={{ fontSize: "10px", color: "#94a3b8", marginTop: "4px" }}>{__("1 de enero de 2026")}</div>
          </div>
        </div>
      ))}
    </div>
  );
}

function Portfolio({ element }: PreviewProps) {
  const s = (element.style || {}) as PageElement["style"];
  return (
    <div style={{ ...buildInlineStyle(s), display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "14px" } as React.CSSProperties}>
      {["Proyecto A", "Proyecto B", "Proyecto C"].map((title, index) => (
        <div key={title} style={{ borderRadius: "10px", overflow: "hidden", border: "1px solid #e2e8f0" }}>
          <div style={{ height: "80px", background: index === 0 ? "#e0e7ff" : index === 1 ? "#dcfce7" : "#fef3c7" }} />
          <div style={{ padding: "9px 10px", fontSize: "11px", fontWeight: 700, color: "#334155" }}>{title}</div>
        </div>
      ))}
    </div>
  );
}

export function ThemePreview({ element, resolveText }: PreviewProps) {
  switch (element.type) {
    case ElementType.POST_TITLE:
      return <PostTitle element={element} resolveText={resolveText} />;
    case ElementType.POST_CONTENT:
      return <PostContent element={element} resolveText={resolveText} />;
    case ElementType.POST_EXCERPT:
      return <PostExcerpt element={element} resolveText={resolveText} />;
    case ElementType.POST_FEATURED_IMAGE:
      return <PostFeaturedImage element={element} resolveText={resolveText} />;
    case ElementType.POST_INFO:
      return <PostInfo element={element} resolveText={resolveText} />;
    case ElementType.POST_COMMENTS:
      return <PostComments element={element} resolveText={resolveText} />;
    case ElementType.POST_NAVIGATION:
      return <PostNavigation element={element} resolveText={resolveText} />;
    case ElementType.AUTHOR_BOX:
      return <AuthorBox element={element} resolveText={resolveText} />;
    case ElementType.ARCHIVE_POSTS:
      return <ArchivePreview element={element} resolveText={resolveText} />;
    case ElementType.PORTFOLIO:
      return <Portfolio element={element} resolveText={resolveText} />;
    default:
      return <div style={buildInlineStyle((element.style || {}) as PageElement["style"]) as React.CSSProperties}>{__("Preview no disponible")}</div>;
  }
}
