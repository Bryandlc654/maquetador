import type { ElementStyle, GlobalClass } from "../types";
import type React from "react";

export function buildInlineStyle(s: ElementStyle): React.CSSProperties {
  const css: React.CSSProperties = {};

  if (s.backgroundColor && s.backgroundColor !== "transparent")
    css.backgroundColor = s.backgroundColor;
  if (s.textColor && s.textColor !== "transparent") css.color = s.textColor;
  if (s.fontSize) css.fontSize = s.fontSize;
  if (s.fontWeight) css.fontWeight = s.fontWeight as any;
  if (s.fontFamily) css.fontFamily = s.fontFamily;
  if (s.lineHeight) css.lineHeight = s.lineHeight;
  if (s.letterSpacing) css.letterSpacing = s.letterSpacing;
  if (s.textAlign) css.textAlign = s.textAlign;
  if (s.textTransform && s.textTransform !== "none")
    css.textTransform = s.textTransform;
  if (s.textDecoration && s.textDecoration !== "none")
    css.textDecoration = s.textDecoration;
  if (s.opacity && s.opacity !== "1") css.opacity = Number(s.opacity) || 1;

  if (s.paddingTop) css.paddingTop = s.paddingTop;
  if (s.paddingBottom) css.paddingBottom = s.paddingBottom;
  if (s.paddingLeft) css.paddingLeft = s.paddingLeft;
  if (s.paddingRight) css.paddingRight = s.paddingRight;
  if (s.marginTop) css.marginTop = s.marginTop;
  if (s.marginBottom) css.marginBottom = s.marginBottom;
  if (s.marginLeft) css.marginLeft = s.marginLeft;
  if (s.marginRight) css.marginRight = s.marginRight;

  if (s.borderRadius && s.borderRadius !== "0")
    css.borderRadius = s.borderRadius;
  if (s.borderWidth && s.borderWidth !== "0")
    css.borderWidth = s.borderWidth;
  if (s.borderStyle && s.borderStyle !== "none") css.borderStyle = s.borderStyle;
  if (s.borderColor && s.borderColor !== "transparent")
    css.borderColor = s.borderColor;
  if (s.boxShadow && s.boxShadow !== "none" && s.backgroundOverlay && s.backgroundOverlay !== "transparent")
    css.boxShadow = `${s.boxShadow}, inset 0 0 0 9999px ${s.backgroundOverlay}`;
  else if (s.boxShadow && s.boxShadow !== "none")
    css.boxShadow = s.boxShadow;
  else if (s.backgroundOverlay && s.backgroundOverlay !== "transparent")
    css.boxShadow = `inset 0 0 0 9999px ${s.backgroundOverlay}`;

  if (s.maxWidth) css.maxWidth = s.maxWidth;
  if (s.minWidth) css.minWidth = s.minWidth;
  if (s.width) css.width = s.width;
  if (s.height) css.height = s.height;
  if (s.minHeight) css.minHeight = s.minHeight;
  if (s.maxHeight) css.maxHeight = s.maxHeight;
  if (s.objectFit) css.objectFit = s.objectFit;
  if (s.aspectRatio) css.aspectRatio = s.aspectRatio;
  if (s.gap) css.gap = s.gap;
  if (s.flexDirection) css.flexDirection = s.flexDirection as any;
  if (s.justifyContent) css.justifyContent = s.justifyContent;
  if (s.alignItems) css.alignItems = s.alignItems;
  if (s.alignContent) css.alignContent = s.alignContent as any;
  if (s.alignSelf) css.alignSelf = s.alignSelf;
  if (s.columnCount) (css as any).columnCount = s.columnCount;
  if (s.flexWrap) css.flexWrap = s.flexWrap as any;
  if (s.order) css.order = Number(s.order) || undefined;
  if (s.flexGrow) css.flexGrow = Number(s.flexGrow) || undefined;
  if (s.flexShrink) css.flexShrink = Number(s.flexShrink) || undefined;
  if (s.backgroundImage) css.backgroundImage = s.backgroundImage.startsWith("linear-gradient") || s.backgroundImage.startsWith("radial-gradient") || s.backgroundImage.startsWith("conic-gradient") || s.backgroundImage.startsWith("repeating-") ? s.backgroundImage : `url(${s.backgroundImage})`;
  if (s.backgroundPosition) css.backgroundPosition = s.backgroundPosition;
  if (s.backgroundAttachment) css.backgroundAttachment = s.backgroundAttachment;
  if (s.backgroundRepeat) css.backgroundRepeat = s.backgroundRepeat;
  if (s.backgroundSize) css.backgroundSize = s.backgroundSize;
  if (s.position && s.position !== "static") css.position = s.position;
  if (s.zIndex) css.zIndex = Number(s.zIndex) || undefined;
  if (s.overflow && s.overflow !== "visible") css.overflow = s.overflow;

  // Individual border radius
  if (s.borderRadiusTopLeft) css.borderTopLeftRadius = s.borderRadiusTopLeft;
  if (s.borderRadiusTopRight) css.borderTopRightRadius = s.borderRadiusTopRight;
  if (s.borderRadiusBottomRight) css.borderBottomRightRadius = s.borderRadiusBottomRight;
  if (s.borderRadiusBottomLeft) css.borderBottomLeftRadius = s.borderRadiusBottomLeft;

  // Transform — combine rotate/scale/translate/skew into single transform
  const transforms: string[] = [];
  if (s.rotate) transforms.push(`rotate(${s.rotate})`);
  if (s.scale) transforms.push(`scale(${s.scale})`);
  if (s.translateX) transforms.push(`translateX(${s.translateX})`);
  if (s.translateY) transforms.push(`translateY(${s.translateY})`);
  if (s.skewX) transforms.push(`skewX(${s.skewX})`);
  if (s.skewY) transforms.push(`skewY(${s.skewY})`);
  if (transforms.length > 0) css.transform = transforms.join(" ");
  if (s.transform) css.transform = s.transform;

  // Text shadow
  if (s.textShadow && s.textShadow !== "none") css.textShadow = s.textShadow;

  // CSS Filters
  const filters: string[] = [];
  if (s.filterBlur) filters.push(`blur(${s.filterBlur})`);
  if (s.filterBrightness) filters.push(`brightness(${s.filterBrightness})`);
  if (s.filterContrast) filters.push(`contrast(${s.filterContrast})`);
  if (s.filterGrayscale) filters.push(`grayscale(${s.filterGrayscale})`);
  if (s.filterSepia) filters.push(`sepia(${s.filterSepia})`);
  if (filters.length > 0) (css as any).filter = filters.join(" ");

  // Animation
  if (s.animationType && s.animationType !== "none") (css as any).animation = `${s.animationType} ${s.animationDuration || "0.5s"} ${s.animationDelay || "0s"} both`;

  // Motion — Sticky
  if (s.motionSticky === "1") { (css as any).position = "sticky"; (css as any).top = (s.motionStickyOffset || "0") + "px"; (css as any).zIndex = 100; }

  return css;
}

export function buildTailwindClasses(s: ElementStyle, type?: string): string {
  const classes: string[] = [];
  if (type === "section") classes.push("w-full");
  if (s.backgroundColor && s.backgroundColor !== "transparent")
    classes.push(s.backgroundColor);
  if (s.textColor && s.textColor !== "transparent") classes.push(s.textColor);
  if (s.fontSize) classes.push(s.fontSize);
  if (s.fontWeight) classes.push(s.fontWeight);
  if (s.textAlign) classes.push(`text-${s.textAlign}`);
  if (s.borderRadius && s.borderRadius !== "0") classes.push(s.borderRadius);
  if (s.maxWidth) classes.push(s.maxWidth);
  return classes.filter(Boolean).join(" ");
}

export const COLOR_PRESETS: { label: string; value: string }[] = [
  { label: "Transparente", value: "transparent" },
  { label: "Blanco", value: "#ffffff" },
  { label: "Gris 50", value: "#f8fafc" },
  { label: "Gris 100", value: "#f1f5f9" },
  { label: "Gris 200", value: "#e2e8f0" },
  { label: "Gris 500", value: "#64748b" },
  { label: "Gris 800", value: "#1e293b" },
  { label: "Gris 900", value: "#0f172a" },
  { label: "Gris 950", value: "#020617" },
  { label: "Negro", value: "#000000" },
  { label: "Índigo 500", value: "#6366f1" },
  { label: "Índigo 600", value: "#4f46e5" },
  { label: "Índigo 700", value: "#4338ca" },
  { label: "Emerald 400", value: "#34d399" },
  { label: "Emerald 500", value: "#10b981" },
  { label: "Emerald 600", value: "#059669" },
  { label: "Emerald 700", value: "#047857" },
  { label: "Emerald 950", value: "#022c22" },
  { label: "Rojo 500", value: "#ef4444" },
  { label: "Rojo 600", value: "#dc2626" },
  { label: "Ámbar 400", value: "#fbbf24" },
  { label: "Ámbar 500", value: "#f59e0b" },
  { label: "Azul 500", value: "#3b82f6" },
  { label: "Azul 600", value: "#2563eb" },
  { label: "Rosa 500", value: "#ec4899" },
];

export const FONT_FAMILIES = [
  { label: "Sistema", value: "system-ui, -apple-system, sans-serif" },
  { label: "Inter", value: "'Inter', sans-serif" },
  { label: "Roboto", value: "'Roboto', sans-serif" },
  { label: "Open Sans", value: "'Open Sans', sans-serif" },
  { label: "Lato", value: "'Lato', sans-serif" },
  { label: "Montserrat", value: "'Montserrat', sans-serif" },
  { label: "Poppins", value: "'Poppins', sans-serif" },
  { label: "Raleway", value: "'Raleway', sans-serif" },
  { label: "Playfair Display", value: "'Playfair Display', serif" },
  { label: "Merriweather", value: "'Merriweather', serif" },
  { label: "Georgia", value: "Georgia, serif" },
  { label: "Fira Code", value: "'Fira Code', monospace" },
  { label: "JetBrains Mono", value: "'JetBrains Mono', monospace" },
];

export const FONT_SIZES = [
  { label: "XS", value: "12px" },
  { label: "SM", value: "14px" },
  { label: "Base", value: "16px" },
  { label: "LG", value: "18px" },
  { label: "XL", value: "20px" },
  { label: "2XL", value: "24px" },
  { label: "3XL", value: "30px" },
  { label: "4XL", value: "36px" },
  { label: "5XL", value: "48px" },
  { label: "6XL", value: "60px" },
  { label: "7XL", value: "72px" },
];

export const FONT_WEIGHTS = [
  { label: "Light", value: "300" },
  { label: "Regular", value: "400" },
  { label: "Medium", value: "500" },
  { label: "SemiBold", value: "600" },
  { label: "Bold", value: "700" },
  { label: "ExtraBold", value: "800" },
  { label: "Black", value: "900" },
];

export const SPACING_PRESETS = [
  { label: "0", value: "0px" },
  { label: "XS", value: "4px" },
  { label: "SM", value: "8px" },
  { label: "MD", value: "16px" },
  { label: "LG", value: "24px" },
  { label: "XL", value: "32px" },
  { label: "2XL", value: "48px" },
  { label: "3XL", value: "64px" },
  { label: "4XL", value: "96px" },
];

export const BORDER_STYLES = [
  { label: "Ninguno", value: "none" },
  { label: "Sólido", value: "solid" },
  { label: "Discontinuo", value: "dashed" },
  { label: "Punteado", value: "dotted" },
];

export const BOX_SHADOWS = [
  { label: "Ninguna", value: "none" },
  { label: "Sutil", value: "0 1px 3px rgba(0,0,0,0.1)" },
  { label: "Media", value: "0 4px 6px -1px rgba(0,0,0,0.1)" },
  { label: "Fuerte", value: "0 10px 15px -3px rgba(0,0,0,0.1)" },
  { label: "XL", value: "0 20px 25px -5px rgba(0,0,0,0.1)" },
  { label: "2XL", value: "0 25px 50px -12px rgba(0,0,0,0.25)" },
  { label: "Interno", value: "inset 0 2px 4px rgba(0,0,0,0.06)" },
];

export const POSITION_OPTIONS = [
  { label: "Estático", value: "static" },
  { label: "Relativo", value: "relative" },
  { label: "Absoluto", value: "absolute" },
  { label: "Fijo", value: "fixed" },
  { label: "Sticky", value: "sticky" },
];

export function getDefaultStyle(overrides?: Partial<ElementStyle>): ElementStyle {
  return {    paddingTop: "0px",
    paddingBottom: "0px",
    paddingLeft: "0px",
    paddingRight: "0px",
    marginTop: "0px",
    marginBottom: "0px",
    marginLeft: "0px",
    marginRight: "0px",
    textAlign: "left",
    backgroundColor: "transparent",
    textColor: "var(--velocita-body-color)",
    borderRadius: "0px",
    fontSize: "16px",
    fontWeight: "400",
    borderWidth: "0px",
    borderColor: "transparent",
    maxWidth: "100%",
    fontFamily: "var(--velocita-body-font)",
    lineHeight: "1.5",
    letterSpacing: "normal",
    textTransform: "none",
    textDecoration: "none",
    opacity: "1",
    boxShadow: "none",
    borderStyle: "none",
    position: "static",
    zIndex: "",
    overflow: "visible",
    width: "",
    minWidth: "",
    height: "",
    maxHeight: "",
    minHeight: "",
    gap: "",
    customCss: "",
    customClass: "",
    htmlTag: "section",
    hiddenOn: "none",
    linkTarget: "_self",
    objectFit: "cover",
    ...overrides,
  };
}

/**
 * P0-04: claves que nunca se consideran "estilos locales" para el sistema de
 * prioridad (no son propiedades visuales).
 */
export const NON_OVERRIDABLE_STYLE_KEYS = new Set<string>([
  "classes",
  "localClass",
  "localOverrides",
  "customClass",
  "customCss",
  "cssId",
  "htmlTag",
  "hiddenOn",
  "responsive",
  "hover",
  "active",
  "focus",
  "visited",
  "checked",
  "linkTarget",
  "sectionLink",
  "sectionLinkTarget",
  "animationType",
  "animationDuration",
  "animationDelay",
  "animationTrigger",
  "motionSticky",
  "motionStickyOffset",
  "motionParallax",
  "motionParallaxSpeed",
  "motionParallaxAxis",
  "motionEntrance",
  "motionEntranceOffset",
  "motionScrollVertical",
  "motionScrollHorizontal",
  "motionScrollRotate",
  "motionScrollScale",
  "motionScrollBlur",
  "motionScrollOpacity",
  "motionMouseTilt",
  "motionMouseTrack",
  "motionScrollSnap",
  "motionScrollSnapAxis",
  "motionScrollSnapAlign",
  "motionMobile",
  "shapeDividerTop",
  "shapeDividerBottom",
  "shapeDividerColor",
  "shapeDividerHeight",
  "backgroundVideo",
  "backgroundVideoFallback",
  "columnsLayout",
  "contentWidth",
]);

/**
 * Propiedades cuyo valor aporta una clase (global o local) asignada al
 * elemento. Esas propiedades dejan de aplicarse como estilo inline salvo que
 * el usuario las haya sobrescrito localmente.
 */
export function getClassControlledKeys(
  style: Partial<ElementStyle>,
  classes: GlobalClass[],
): Set<string> {
  const controlled = new Set<string>();
  const assigned = Array.isArray(style.classes) ? style.classes : [];
  for (const id of assigned) {
    const cls = classes.find((item) => item.id === id);
    if (!cls) continue;
    for (const key of Object.keys(cls.styles)) controlled.add(key);
  }
  if (style.localClass?.styles) {
    for (const key of Object.keys(style.localClass.styles)) controlled.add(key);
  }
  return controlled;
}

/**
 * Estilos de las clases asignadas, en orden de prioridad (las posteriores
 * ganan). No incluye el estilo propio del elemento.
 */
export function getMergedClassStyles(
  style: Partial<ElementStyle>,
  classes: GlobalClass[],
): Partial<ElementStyle> {
  const merged: Partial<ElementStyle> = {};
  const assigned = new Set(Array.isArray(style.classes) ? style.classes : []);
  // Se respeta el orden del manager (prioridad), no el orden en el elemento.
  for (const cls of classes) {
    if (!assigned.has(cls.id)) continue;
    Object.assign(merged, cls.styles);
  }
  if (style.localClass?.styles) {
    Object.assign(merged, style.localClass.styles);
  }
  return merged;
}

/** Objeto de estilo efectivo (sin clases), antes de convertirlo a inline. */
export function getEffectiveStyleObject(
  style: ElementStyle,
  classes: GlobalClass[],
  localDeviceKeys: string[] = [],
): Partial<ElementStyle> {
  const controlled = getClassControlledKeys(style, classes);
  const overrides = new Set(style.localOverrides || []);
  const deviceLocal = new Set(localDeviceKeys);
  const filtered: Record<string, unknown> = { ...style };
  for (const key of controlled) {
    if (overrides.has(key) || deviceLocal.has(key)) continue;
    delete filtered[key];
  }
  return filtered as unknown as Partial<ElementStyle>;
}

/**
 * Estilo inline que incluye las clases. Se usa en descendientes internos
 * (por ejemplo el <a> de un boton), donde el CSS de la clase del wrapper no
 * llega por herencia.
 */
export function buildClassComputedInlineStyle(
  style: ElementStyle,
  classes: GlobalClass[],
  localDeviceKeys: string[] = [],
): React.CSSProperties {
  const merged = {
    ...getMergedClassStyles(style, classes),
    ...getEffectiveStyleObject(style, classes, localDeviceKeys),
  };
  return buildInlineStyle(merged as ElementStyle);
}

/**
 * Estilo inline efectivo: aplica la prioridad local > clase local > clase
 * global. Las claves controladas por clases se omiten del inline para que el
 * CSS de la clase (emitido una sola vez) pueda aplicarse.
 */
export function buildEffectiveInlineStyle(
  style: ElementStyle,
  classes: GlobalClass[],
  localDeviceKeys: string[] = [],
): React.CSSProperties {
  const controlled = getClassControlledKeys(style, classes);
  if (controlled.size === 0) return buildInlineStyle(style);
  return buildInlineStyle(
    getEffectiveStyleObject(style, classes, localDeviceKeys) as ElementStyle,
  );
}

/** Marca propiedades editadas a mano como prioridad local. */
export function mergeLocalOverrides(
  style: ElementStyle,
  patch: Partial<ElementStyle>,
): string[] {
  const current = new Set(style.localOverrides || []);
  for (const key of Object.keys(patch)) {
    if (NON_OVERRIDABLE_STYLE_KEYS.has(key)) continue;
    current.add(key);
  }
  return Array.from(current);
}


/**
 * Lo visual del boton (padding, fondo, borde, radio, sombra) se aplica solo al
 * enlace interior. Este helper lo quita del estilo del wrapper para que no se
 * dibuje una caja dentro de otra (mismo criterio que el CSS del frontend).
 */
export function withoutButtonVisual(style: React.CSSProperties): React.CSSProperties {
  return Object.fromEntries(
    Object.entries(style).filter(([key]) => !/^(padding|background|border|boxShadow)/.test(key)),
  ) as React.CSSProperties;
}
