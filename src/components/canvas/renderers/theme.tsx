/**
 * Tema y previews del sitio — render de widgets en el canvas del editor.
 *
 * Modulo extraido de renderWidgetContent.tsx sin cambios de comportamiento:
 * el cuerpo de cada case se conserva tal cual y solo se agrupa por dominio.
 */
import React from "react";
import { ElementType } from "../../../types";
import { WidgetRenderContext } from "./shared";
import { ThemePreview } from "../../widgets/ThemePreviews";
import { __ } from "../../../i18n";

/** Tipos de widget que resuelve este modulo. */
export const themeTypes: readonly ElementType[] = [
  ElementType.SITE_LOGO,
  ElementType.SITE_TITLE,
  ElementType.POST_TITLE,
  ElementType.POST_CONTENT,
  ElementType.POST_EXCERPT,
  ElementType.POST_FEATURED_IMAGE,
  ElementType.POST_INFO,
  ElementType.POST_COMMENTS,
  ElementType.POST_NAVIGATION,
  ElementType.AUTHOR_BOX,
  ElementType.ARCHIVE_POSTS,
  ElementType.PORTFOLIO,
];

export function renderThemeWidget(ctx: WidgetRenderContext): React.ReactNode {
  const { element, inlineStyle, resolveText, s } = ctx;

  switch (element.type) {
    case ElementType.SITE_LOGO:
      return <div style={{ ...inlineStyle, display: "flex", alignItems: "center" } as React.CSSProperties}>{element.content.url ? <img src={element.content.url} alt={element.content.alt || "Logo"} style={{ maxWidth: "100%", height: "auto", objectFit: s.objectFit || "contain" as any }} /> : <span style={{ color: "#94a3b8", fontSize: "12px" }}>{__("Site Logo")}</span>}</div>;
    case ElementType.POST_TITLE:
    case ElementType.POST_CONTENT:
    case ElementType.POST_EXCERPT:
    case ElementType.POST_FEATURED_IMAGE:
    case ElementType.POST_INFO:
    case ElementType.POST_COMMENTS:
    case ElementType.POST_NAVIGATION:
    case ElementType.AUTHOR_BOX:
    case ElementType.ARCHIVE_POSTS:
    case ElementType.PORTFOLIO:
      return <ThemePreview element={element} resolveText={resolveText} />;
    case ElementType.SITE_TITLE: {
      const Tag = (element.content.level === "h1" ? "h1" : element.content.level === "h3" ? "h3" : "h2") as React.ElementType;
      const config = typeof window !== "undefined" ? (window as any).velocita_wp_config : undefined;
      const name = config?.site_title || "Velocity Builder";
      const linkHome = element.content.linkHome !== false;
      return (
        <Tag className="vb-site-title" style={{ ...inlineStyle, margin: 0 } as React.CSSProperties}>
          {linkHome ? (
            <a href="/" onClick={(event) => event.preventDefault()} style={{ color: "inherit", textDecoration: "none" }}>{name}</a>
          ) : (
            name
          )}
        </Tag>
      );
    }
  }

  return undefined;
}
