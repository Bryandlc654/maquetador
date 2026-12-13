import {
  PageElement,
  ElementType,
  WPAdminWidget,
  PerformanceMetrics,
} from "./types";
import { getDefaultStyle, buildInlineStyle } from "./utils/styleBuilder";
import { sanitizeHTML } from "./utils/sanitize";

export const generateId = (): string => {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID().replace(/-/g, "").substring(0, 12);
  }
  return Math.random().toString(36).substring(2, 9);
};

export const defaultStyles = {
  section: getDefaultStyle({
    paddingTop: "64px",
    paddingBottom: "64px",
    paddingLeft: "24px",
    paddingRight: "24px",
    backgroundColor: "var(--velocita-surface)",
    maxWidth: "var(--velocita-content-width)",
    borderRadius: "0px",
  }),
  heading: getDefaultStyle({
    paddingTop: "8px",
    paddingBottom: "16px",
    textAlign: "center",
    textColor: "var(--velocita-heading-color)",
    fontSize: "var(--velocita-h2-size)",
    fontWeight: "var(--velocita-heading-weight)",
    fontFamily: "var(--velocita-heading-font)",
    lineHeight: "var(--velocita-heading-line-height)",
    htmlTag: "h2",
  }),
  paragraph: getDefaultStyle({
    paddingTop: "8px",
    paddingBottom: "16px",
    textAlign: "center",
    textColor: "var(--velocita-body-color)",
    fontSize: "18px",
    maxWidth: "720px",
    lineHeight: "1.7",
  }),
  button: getDefaultStyle({
    paddingTop: "var(--velocita-button-padding-y)",
    paddingBottom: "var(--velocita-button-padding-y)",
    paddingLeft: "var(--velocita-button-padding-x)",
    paddingRight: "var(--velocita-button-padding-x)",
    marginTop: "16px",
    marginBottom: "16px",
    textAlign: "center",
    backgroundColor: "var(--velocita-button-background)",
    textColor: "var(--velocita-button-color)",
    borderRadius: "var(--velocita-button-radius)",
    fontSize: "var(--velocita-button-size)",
    fontWeight: "var(--velocita-button-weight)",
    maxWidth: "fit-content",
  }),
  image: getDefaultStyle({
    paddingTop: "16px",
    paddingBottom: "16px",
    textAlign: "center",
    borderRadius: "12px",
    maxWidth: "600px",
    objectFit: "cover",
  }),
  stat_card: getDefaultStyle({
    paddingTop: "24px",
    paddingBottom: "24px",
    paddingLeft: "24px",
    paddingRight: "24px",
    marginTop: "8px",
    marginBottom: "8px",
    textAlign: "center",
    backgroundColor: "#ffffff",
    textColor: "#047857",
    borderRadius: "12px",
    fontSize: "36px",
    fontWeight: "900",
    borderWidth: "2px",
    borderColor: "#d1fae5",
    maxWidth: "300px",
  }),
  post_list: getDefaultStyle({
    paddingTop: "24px",
    paddingBottom: "24px",
    textColor: "#1e293b",
    maxWidth: "900px",
  }),
  html_block: getDefaultStyle({
    paddingTop: "16px",
    paddingBottom: "16px",
    paddingLeft: "16px",
    paddingRight: "16px",
    backgroundColor: "#0f172a",
    textColor: "#34d399",
    borderRadius: "8px",
    fontSize: "14px",
    fontWeight: "400",
    borderWidth: "1px",
    borderColor: "#1e293b",
    fontFamily: "'Fira Code', monospace",
  }),
  site_logo: getDefaultStyle({
    paddingTop: "8px",
    paddingBottom: "8px",
    maxWidth: "180px",
    borderRadius: "0px",
    objectFit: "contain",
  }),
  video: getDefaultStyle({
    paddingTop: "16px",
    paddingBottom: "16px",
    textAlign: "center",
    borderRadius: "12px",
    maxWidth: "800px",
  }),
  divider: getDefaultStyle({
    marginTop: "24px",
    marginBottom: "24px",
    borderWidth: "1px",
    borderColor: "#e2e8f0",
    borderStyle: "solid",
    maxWidth: "100%",
  }),
  spacer: getDefaultStyle({
    height: "48px",
  }),
  icon_box: getDefaultStyle({
    paddingTop: "24px",
    paddingBottom: "24px",
    paddingLeft: "24px",
    paddingRight: "24px",
    backgroundColor: "#ffffff",
    textColor: "#1e293b",
    borderRadius: "12px",
    borderWidth: "1px",
    borderColor: "#e2e8f0",
    textAlign: "center",
    fontSize: "15px",
    fontWeight: "400",
    lineHeight: "1.6",
  }),
  testimonial: getDefaultStyle({
    paddingTop: "32px",
    paddingBottom: "32px",
    paddingLeft: "24px",
    paddingRight: "24px",
    backgroundColor: "#ffffff",
    borderRadius: "16px",
    borderWidth: "1px",
    borderColor: "#e2e8f0",
    textAlign: "left",
    fontSize: "16px",
    fontWeight: "400",
    lineHeight: "1.7",
  }),
  counter: getDefaultStyle({
    paddingTop: "24px",
    paddingBottom: "24px",
    paddingLeft: "24px",
    paddingRight: "24px",
    textAlign: "center",
    backgroundColor: "#ffffff",
    borderRadius: "12px",
    borderWidth: "1px",
    borderColor: "#e2e8f0",
    fontSize: "36px",
    fontWeight: "900",
    maxWidth: "260px",
  }),
  accordion: getDefaultStyle({ paddingTop: "4px", paddingBottom: "4px", borderRadius: "8px", maxWidth: "100%" }),
  tabs: getDefaultStyle({ paddingTop: "8px", paddingBottom: "8px", borderRadius: "8px", maxWidth: "100%" }),
  progress_bar: getDefaultStyle({ paddingTop: "12px", paddingBottom: "12px", maxWidth: "600px", borderRadius: "8px" }),
  alert: getDefaultStyle({ paddingTop: "16px", paddingBottom: "16px", paddingLeft: "20px", paddingRight: "20px", backgroundColor: "#eff6ff", textColor: "#1e40af", borderRadius: "8px", borderWidth: "1px", borderColor: "#bfdbfe", maxWidth: "100%" }),
  price_table: getDefaultStyle({ paddingTop: "32px", paddingBottom: "32px", paddingLeft: "24px", paddingRight: "24px", backgroundColor: "#ffffff", borderRadius: "16px", borderWidth: "1px", borderColor: "#e2e8f0", textAlign: "center", maxWidth: "320px" }),
  flip_box: getDefaultStyle({ paddingTop: "40px", paddingBottom: "40px", paddingLeft: "24px", paddingRight: "24px", backgroundColor: "#6366f1", textColor: "#ffffff", borderRadius: "12px", textAlign: "center", maxWidth: "350px", minHeight: "200px" }),
  star_rating: getDefaultStyle({ textAlign: "center", fontSize: "24px", textColor: "#fbbf24", paddingTop: "8px", paddingBottom: "8px", maxWidth: "400px" }),
  sharing_buttons: getDefaultStyle({ paddingTop: "16px", paddingBottom: "16px", textAlign: "center" }),
  menu_anchor: getDefaultStyle({ height: "1px", maxWidth: "100%" }),
  google_maps: getDefaultStyle({ paddingTop: "16px", paddingBottom: "16px", borderRadius: "12px", maxWidth: "800px", minHeight: "300px" }),
  cta: getDefaultStyle({ paddingTop: "40px", paddingBottom: "40px", paddingLeft: "32px", paddingRight: "32px", backgroundColor: "#6366f1", textColor: "#ffffff", borderRadius: "16px", textAlign: "center", maxWidth: "800px" }),
  team_member: getDefaultStyle({ paddingTop: "24px", paddingBottom: "24px", paddingLeft: "20px", paddingRight: "20px", backgroundColor: "#ffffff", borderRadius: "12px", borderWidth: "1px", borderColor: "#e2e8f0", textAlign: "center", maxWidth: "280px" }),
  countdown: getDefaultStyle({ paddingTop: "24px", paddingBottom: "24px", backgroundColor: "#0f172a", textColor: "#ffffff", borderRadius: "16px", textAlign: "center", maxWidth: "600px", fontSize: "32px", fontWeight: "900" }),
  social_icons: getDefaultStyle({ paddingTop: "8px", paddingBottom: "8px", textAlign: "center", maxWidth: "600px" }),
  audio: getDefaultStyle({ paddingTop: "12px", paddingBottom: "12px", maxWidth: "600px", borderRadius: "8px" }),
  gallery: getDefaultStyle({ paddingTop: "16px", paddingBottom: "16px", maxWidth: "900px", gap: "12px" }),
  carousel: getDefaultStyle({ backgroundColor: "transparent", maxWidth: "100%", borderRadius: "12px", overflow: "hidden" }),
  image_slider: getDefaultStyle({ paddingTop: "16px", paddingBottom: "16px", maxWidth: "800px", borderRadius: "12px" }),
  form: getDefaultStyle({ paddingTop: "24px", paddingBottom: "24px", paddingLeft: "24px", paddingRight: "24px", backgroundColor: "#ffffff", borderRadius: "12px", borderWidth: "1px", borderColor: "#e2e8f0", maxWidth: "600px" }),
  login: getDefaultStyle({ paddingTop: "32px", paddingBottom: "32px", paddingLeft: "24px", paddingRight: "24px", backgroundColor: "#ffffff", borderRadius: "12px", borderWidth: "1px", borderColor: "#e2e8f0", textAlign: "center", maxWidth: "400px" }),
  table_widget: getDefaultStyle({ paddingTop: "8px", paddingBottom: "8px", maxWidth: "900px" }),
  blockquote: getDefaultStyle({ paddingTop: "24px", paddingBottom: "24px", paddingLeft: "32px", paddingRight: "32px", backgroundColor: "#f8fafc", borderRadius: "12px", borderWidth: "0px", borderColor: "#6366f1" }),
  search: getDefaultStyle({ paddingTop: "8px", paddingBottom: "8px", maxWidth: "600px" }),
  breadcrumbs: getDefaultStyle({ paddingTop: "8px", paddingBottom: "8px", fontSize: "13px", textColor: "#64748b" }),
  scroll_top: getDefaultStyle({ position: "fixed", zIndex: "9999" }),
  whatsapp: getDefaultStyle({ position: "fixed", zIndex: "9999" }),
  newsletter: getDefaultStyle({ paddingTop: "32px", paddingBottom: "32px", paddingLeft: "24px", paddingRight: "24px", backgroundColor: "#6366f1", textColor: "#ffffff", borderRadius: "16px", textAlign: "center", maxWidth: "500px" }),
  product_grid: getDefaultStyle({ paddingTop: "24px", paddingBottom: "24px", maxWidth: "1200px" }),
  add_to_cart: getDefaultStyle({ paddingTop: "12px", paddingBottom: "12px", textAlign: "center" }),
  popup: getDefaultStyle({ backgroundColor: "#ffffff", borderRadius: "16px", maxWidth: "600px", paddingTop: "32px", paddingBottom: "32px", paddingLeft: "24px", paddingRight: "24px" }),
  container: getDefaultStyle({ flexDirection: "column", gap: "24px", maxWidth: "100%" }),
  component: getDefaultStyle({ flexDirection: "column", maxWidth: "100%" }),
  template: getDefaultStyle({ flexDirection: "column", maxWidth: "100%" }),
  menu: getDefaultStyle({
    fontSize: "15px",
    fontWeight: "600",
    textColor: "var(--velocita-body-color)",
    gap: "24px",
    paddingTop: "8px",
    paddingBottom: "8px",
    maxWidth: "100%",
  }),
  post_title: getDefaultStyle({ htmlTag: "h1", fontSize: "36px", fontWeight: "800", lineHeight: "1.2", marginBottom: "12px", maxWidth: "100%" }),
  post_content: getDefaultStyle({ fontSize: "16px", lineHeight: "1.75", maxWidth: "100%" }),
  post_excerpt: getDefaultStyle({ fontSize: "16px", lineHeight: "1.7", maxWidth: "100%" }),
  post_featured_image: getDefaultStyle({ maxWidth: "100%", marginBottom: "16px" }),
  post_info: getDefaultStyle({ fontSize: "13px", textColor: "var(--velocita-muted)", marginBottom: "14px", maxWidth: "100%" }),
  post_comments: getDefaultStyle({ maxWidth: "100%", marginTop: "24px" }),
  post_navigation: getDefaultStyle({ maxWidth: "100%", marginTop: "24px" }),
  author_box: getDefaultStyle({ maxWidth: "100%", marginTop: "24px" }),
  archive_posts: getDefaultStyle({ maxWidth: "100%" }),
  portfolio: getDefaultStyle({ maxWidth: "100%" }),
  icon_list: getDefaultStyle({
    paddingTop: "12px",
    paddingBottom: "12px",
    textColor: "var(--velocita-body-color)",
    fontSize: "15px",
    lineHeight: "1.6",
    gap: "10px",
    maxWidth: "560px",
  }),
  image_box: getDefaultStyle({
    backgroundColor: "#ffffff",
    textColor: "#0f172a",
    borderRadius: "14px",
    borderWidth: "1px",
    borderColor: "#e2e8f0",
    overflow: "hidden",
    maxWidth: "340px",
    fontSize: "15px",
    lineHeight: "1.6",
  }),
  animated_headline: getDefaultStyle({
    paddingTop: "12px",
    paddingBottom: "12px",
    textAlign: "center",
    fontSize: "36px",
    fontWeight: "800",
    lineHeight: "1.2",
    textColor: "var(--velocita-heading-color)",
    maxWidth: "820px",
    htmlTag: "h2",
  }),
  table_of_contents: getDefaultStyle({
    backgroundColor: "#f8fafc",
    textColor: "#334155",
    borderRadius: "12px",
    borderWidth: "1px",
    borderColor: "#e2e8f0",
    paddingTop: "18px",
    paddingBottom: "18px",
    paddingLeft: "20px",
    paddingRight: "20px",
    fontSize: "14px",
    lineHeight: "1.7",
    maxWidth: "380px",
  }),
  shortcode: getDefaultStyle({
    paddingTop: "8px",
    paddingBottom: "8px",
    maxWidth: "100%",
  }),
};

export const initialDashboardWidgets: WPAdminWidget[] = [
  {
    id: "widget-stats",
    title: "Velocity - Diagnóstico de Velocidad",
    type: "performance_gauge",
    enabled: true,
    position: "normal",
    config: { showLegend: true },
  },
  {
    id: "widget-activities",
    title: "Páginas Editadas Recientemente",
    type: "recent_activity",
    enabled: true,
    position: "normal",
    config: { limit: 5 },
  },
  {
    id: "widget-quick-stats",
    title: "Estadísticas del Sitio Ultra-Ligeras",
    type: "quick_stats",
    enabled: true,
    position: "side",
    config: { colorTheme: "green" },
  },
  {
    id: "widget-news",
    title: "Optimizaciones y Novedades del Core",
    type: "velocita_news",
    enabled: true,
    position: "side",
    config: {},
  },
];

export const startingDemoElements: PageElement[] = [
  {
    id: "hero-section",
    type: ElementType.SECTION,
    content: {},
    style: getDefaultStyle({
      backgroundColor: "#0f172a",
      textColor: "#ffffff",
      paddingTop: "96px",
      paddingBottom: "96px",
      maxWidth: "100%",
    }),
    gutenbergComments: {
      open: '<!-- wp:group {"layout":{"type":"constrained"},"tagName":"section",...} -->',
      close: "<!-- /wp:group -->",
    },
    children: [
      {
        id: "hero-heading",
        type: ElementType.HEADING,
        content: { text: "Velocidad Extrema sin Sacrificar Diseño" },
        style: getDefaultStyle({
          textColor: "#ffffff",
          fontSize: "56px",
          fontWeight: "900",
          textAlign: "center",
          lineHeight: "1.1",
        }),
        gutenbergComments: {
          open: '<!-- wp:heading {"level":1,"align":"center","fontSize":"x-large"} -->',
          close: "<!-- /wp:heading -->",
        },
      },
      {
        id: "hero-text",
        type: ElementType.PARAGRAPH,
        content: {
          text: "Olvídate del código inflado de otros constructores. Velocity Builder utiliza bloques nativos estructurados de WordPress con un peso pluma, garantizando un 100/100 constante en Google PageSpeed Insights.",
        },
        style: getDefaultStyle({
          textColor: "#cbd5e1",
          fontSize: "20px",
          textAlign: "center",
          maxWidth: "680px",
          lineHeight: "1.7",
        }),
        gutenbergComments: {
          open: '<!-- wp:paragraph {"align":"center","fontSize":"medium"} -->',
          close: "<!-- /wp:paragraph -->",
        },
      },
      {
        id: "hero-btn",
        type: ElementType.BUTTON,
        content: { label: "Comienza a Crear Gratis", linkUrl: "#start" },
        style: getDefaultStyle({
          backgroundColor: "#10b981",
          textColor: "#022c22",
          fontWeight: "700",
          fontSize: "18px",
          paddingTop: "16px",
          paddingBottom: "16px",
          paddingLeft: "32px",
          paddingRight: "32px",
          borderRadius: "12px",
          marginTop: "24px",
        }),
        gutenbergComments: {
          open: '<!-- wp:button {"className":"is-style-fill"} -->',
          close: "<!-- /wp:button -->",
        },
      },
    ],
  },
  {
    id: "stats-section",
    type: ElementType.SECTION,
    content: {},
    style: getDefaultStyle({
      backgroundColor: "#022c22",
      textColor: "#d1fae5",
      paddingTop: "48px",
      paddingBottom: "48px",
      maxWidth: "100%",
    }),
    children: [
      {
        id: "stats-heading",
        type: ElementType.HEADING,
        content: { text: "Nuestras Métricas Clave de Rendimiento" },
        style: getDefaultStyle({
          textColor: "#a7f3d0",
          fontSize: "28px",
          fontWeight: "700",
          textAlign: "center",
        }),
      },
      {
        id: "stats-wrapper",
        type: ElementType.SECTION,
        content: {},
        style: getDefaultStyle({
          backgroundColor: "transparent",
          paddingTop: "8px",
          paddingBottom: "8px",
          maxWidth: "1200px",
        }),
        children: [
          {
            id: "stat-1",
            type: ElementType.STAT_CARD,
            content: {
              text: "Puntuación Core Web Vitals",
              statValue: "100",
              statSuffix: "/100",
            },
            style: getDefaultStyle({
              backgroundColor: "#0f172a",
              textColor: "#34d399",
              borderColor: "#1e293b",
            }),
          },
          {
            id: "stat-2",
            type: ElementType.STAT_CARD,
            content: {
              text: "Tiempo de Carga de Core",
              statValue: "0.1",
              statSuffix: "s",
            },
            style: getDefaultStyle({
              backgroundColor: "#0f172a",
              textColor: "#34d399",
              borderColor: "#1e293b",
            }),
          },
          {
            id: "stat-3",
            type: ElementType.STAT_CARD,
            content: {
              text: "Peso de JS en Navegador",
              statValue: "0",
              statSuffix: " KB",
            },
            style: getDefaultStyle({
              backgroundColor: "#0f172a",
              textColor: "#34d399",
              borderColor: "#1e293b",
            }),
          },
        ],
      },
    ],
  },
  {
    id: "news-section",
    type: ElementType.SECTION,
    content: {},
    style: getDefaultStyle({
      backgroundColor: "#ffffff",
      textColor: "#0f172a",
      paddingTop: "64px",
      paddingBottom: "64px",
      maxWidth: "100%",
    }),
    children: [
      {
        id: "posts-heading",
        type: ElementType.HEADING,
        content: {
          text: "Artículos del Blog (Visualización Dinámica Nativa)",
        },
        style: getDefaultStyle({
          textColor: "#020617",
          fontSize: "32px",
          fontWeight: "800",
          textAlign: "center",
        }),
      },
      {
        id: "posts-desc",
        type: ElementType.PARAGRAPH,
        content: {
          text: "Este componente realiza una consulta eficiente en la base de datos de WordPress para renderizar posts dinámicamente sin pesados scripts AJAX.",
        },
        style: getDefaultStyle({
          textColor: "#64748b",
          fontSize: "16px",
          textAlign: "center",
          maxWidth: "600px",
        }),
      },
      {
        id: "posts-list-element",
        type: ElementType.POST_LIST,
        content: { queryCategory: "Rendimiento", queryLimit: 3 },
        style: defaultStyles.post_list,
      },
    ],
  },
];

export function calculateMetrics(elements: PageElement[]): PerformanceMetrics {
  let htmlSize = 0;
  let maxDepth = 1;
  let blocksCount = 0;

  function parseNode(node: PageElement, depth: number) {
    blocksCount++;
    maxDepth = Math.max(maxDepth, depth);

    let nodeWeight = 100;
    if (node.content.text) nodeWeight += node.content.text.length * 2;
    if (node.content.label) nodeWeight += node.content.label.length * 2;
    if (node.content.url) nodeWeight += node.content.url.length * 2;

    const stylesStr = JSON.stringify(node.style);
    nodeWeight += stylesStr.length;

    htmlSize += nodeWeight;

    if (node.children) {
      node.children.forEach((child) => parseNode(child, depth + 1));
    }
  }

  elements.forEach((el) => parseNode(el, 1));

  const htmlSizeKb = Number((htmlSize / 1024).toFixed(2)) || 0.45;
  const totalBlocks = blocksCount;

  const coreJsSizeKb = 0;
  const totalCssSizeKb = Number((totalBlocks * 0.15).toFixed(1)) || 0.5;

  const speedIndexMs = Math.round(100 + htmlSizeKb * 50 + maxDepth * 12);

  const lighthousePerformance = Math.max(
    92,
    Math.min(
      100,
      100 -
        Math.max(0, maxDepth - 5) -
        Math.floor(htmlSizeKb * 2)
    )
  );
  const lighthouseA11y = Math.max(
    94,
    Math.min(
      100,
      100 -
        (elements.some(
          (e) => e.type === ElementType.IMAGE && !e.content.alt
        )
          ? 6
          : 0)
    )
  );

  return {
    htmlSizeKb,
    domDepth: maxDepth,
    speedIndexMs,
    lighthousePerformance,
    lighthouseA11y,
    totalBlocks,
    coreJsSizeKb,
    totalCssSizeKb,
  };
}

export function generateWPBlockMarkup(elements: PageElement[]): string {
  let markup = "";

  // Build a declaration block from an ElementStyle, dropping empty values so
  // the exported Gutenberg markup never contains "undefined".
  function cssString(style: Partial<PageElement["style"]>, extra: Record<string, string | number | undefined> = {}): string {
    const css: Record<string, string | number> = { ...(buildInlineStyle(style as PageElement["style"]) as Record<string, any>) };
    Object.entries(extra).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") css[key] = value;
    });
    return Object.entries(css)
      .filter(([, value]) => value !== undefined && value !== null && value !== "" && value !== "undefined")
      .map(([key, value]) => `${key.replace(/[A-Z]/g, (m) => "-" + m.toLowerCase())}:${value}`)
      .join(";");
  }

  function escAttr(value: unknown): string {
    return String(value === undefined || value === null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function serializeNode(node: PageElement): string {
    let output = "";
    const s = node.style;
    const customClasses = `velocita-block velocita-block-${node.type}`;

    switch (node.type) {
      case ElementType.SECTION: {
        const isGrid =
          s.columnsLayout && s.columnsLayout !== "1-col";
        const gridCols =
          s.columnsLayout === "2-col" ? "1fr 1fr"
            : s.columnsLayout === "3-col" ? "1fr 1fr 1fr"
              : s.columnsLayout === "4-col" ? "repeat(4, 1fr)"
                : s.columnsLayout === "sidebar-left" ? "1fr 2.5fr"
                  : "2.5fr 1fr";
        const innerStyle = cssString({}, {
          display: isGrid ? "grid" : "flex",
          gridTemplateColumns: isGrid ? gridCols : undefined,
          flexDirection: isGrid ? undefined : (s.flexDirection || "column"),
          alignItems: s.alignItems || "stretch",
          justifyContent: isGrid ? undefined : s.justifyContent,
          gap: s.gap || "24px",
          maxWidth: "80rem",
          margin: "0 auto",
        });
        output += `<!-- wp:group {"tagName":"section","align":"full","className":"${customClasses}"} -->\n`;
        output += `<section class="wp-block-group alignfull ${customClasses}" style="${cssString(s)}">\n`;
        output += `  <div class="wp-block-group__inner-container" style="${innerStyle}">\n`;
        if (node.children) {
          node.children.forEach((child) => {
            output +=
              serializeNode(child)
                .split("\n")
                .map((line) => "    " + line)
                .join("\n") + "\n";
          });
        }
        output += `  </div>\n</section>\n<!-- /wp:group -->`;
        break;
      }

      case ElementType.HEADING:
        output += `<!-- wp:heading {"align":"${escAttr(s.textAlign)}","className":"${customClasses}"} -->\n`;
        output += `<h2 class="wp-block-heading ${customClasses}" style="${cssString(s)}">${sanitizeHTML(node.content.text || "Encabezado")}</h2>\n`;
        output += `<!-- /wp:heading -->`;
        break;

      case ElementType.PARAGRAPH:
        output += `<!-- wp:paragraph {"align":"${escAttr(s.textAlign)}","className":"${customClasses}"} -->\n`;
        output += `<p class="${customClasses}" style="${cssString(s)}">${sanitizeHTML(node.content.text || "Lorem ipsum dolor sit amet.")}</p>\n`;
        output += `<!-- /wp:paragraph -->`;
        break;

      case ElementType.BUTTON:
        output += `<!-- wp:buttons {"align":"${escAttr(s.textAlign)}"} -->\n`;
        output += `<div class="wp-block-buttons align-${escAttr(s.textAlign)}">\n`;
        output += `  <!-- wp:button {"className":"${customClasses}"} -->\n`;
        output += `  <div class="wp-block-button"><a class="wp-block-button__link ${customClasses}" href="${escAttr(node.content.linkUrl || "#")}" target="${escAttr(s.linkTarget || "_self")}" style="${cssString(s)}">${escAttr(node.content.label || "Botón")}</a></div>\n`;
        output += `  <!-- /wp:button -->\n</div>\n<!-- /wp:buttons -->`;
        break;

      case ElementType.IMAGE:
        output += `<!-- wp:image {"sizeSlug":"large","className":"${customClasses}"} -->\n`;
        output += `<figure class="wp-block-image size-large ${customClasses}" style="${cssString(s)}">\n`;
        output += `  <img src="${escAttr(node.content.url || "https://images.unsplash.com/photo-1486312338219-ce68d2c6f44d?w=800")}" alt="${escAttr(node.content.alt || "Velocity optimized lazy-loaded image")}" loading="lazy" referrerPolicy="no-referrer" style="${cssString({ objectFit: s.objectFit, width: s.width || "100%", height: s.height || "auto", borderRadius: s.borderRadius })}" />\n`;
        output += `</figure>\n<!-- /wp:image -->`;
        break;

      case ElementType.STAT_CARD:
        output += `<!-- wp:velocita/stat-card {"title":"${escAttr(node.content.text)}","value":"${escAttr(node.content.statValue)}","suffix":"${escAttr(node.content.statSuffix)}"} -->\n`;
        output += `<div class="velocita-stat-card ${customClasses}" style="${cssString(s)}">\n`;
        output += `  <span class="block text-xs uppercase tracking-wider" style="opacity:0.6">${escAttr(node.content.text || "Métrica")}</span>\n`;
        output += `  <span class="block" style="${cssString({ fontSize: s.fontSize, fontWeight: s.fontWeight })}">${escAttr(node.content.statValue || "0")}<span style="color:#10b981">${escAttr(node.content.statSuffix || "")}</span></span>\n`;
        output += `</div>\n<!-- /wp:velocita/stat-card -->`;
        break;

      case ElementType.POST_LIST:
        output += `<!-- wp:latest-posts {"postsToShow":${Number(node.content.queryLimit) || 3},"displayPostDate":true,"className":"${customClasses}"} -->\n`;
        output += `<div class="wp-block-latest-posts ${customClasses}" style="${cssString(s)}">\n`;
        output += `  <ul class="wp-block-latest-posts__list">\n`;
        output += `    <li><a href="#">Artículos del blog</a><time>Publicado recientemente</time></li>\n`;
        output += `  </ul>\n</div>\n<!-- /wp:latest-posts -->`;
        break;

      case ElementType.HTML_BLOCK:
        output += `<!-- wp:html -->\n`;
        output += `${node.content.html || "<div>Contenido HTML</div>"}\n`;
        output += `<!-- /wp:html -->`;
        break;
    }

    return output;
  }

  elements.forEach((el) => {
    markup += serializeNode(el) + "\n\n";
  });

  return markup.trim();
}
