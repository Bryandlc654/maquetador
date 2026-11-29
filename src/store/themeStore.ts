import { create } from "zustand";
import { useVariablesStore, variablesDeclarations } from "./variablesStore";

export interface ThemeColorToken {
  key: string;
  label: string;
  value: string;
}

export interface ThemeValueToken {
  key: string;
  label: string;
  value: string;
}

export interface ThemeFontOption {
  key: string;
  label: string;
  value: string;
}

export interface ThemeFontFace {
  url: string;
  weight: string;
  style: "normal" | "italic";
  format: string;
}

export interface ThemeCustomFont {
  id: string;
  family: string;
  label: string;
  faces: ThemeFontFace[];
}

export interface ThemeCustomIcon {
  id: string;
  name: string;
  url: string;
  svg: string;
}

export interface ThemeStyle {
  body: {
    fontToken: string;
    fontSize: string;
    lineHeight: string;
    colorToken: string;
    backgroundColorToken: string;
  };
  headings: {
    fontToken: string;
    fontWeight: string;
    lineHeight: string;
    colorToken: string;
    letterSpacing: string;
    textTransform: "none" | "uppercase" | "lowercase" | "capitalize";
    sizes: Record<"h1" | "h2" | "h3" | "h4" | "h5" | "h6", string>;
  };
  links: {
    colorToken: string;
    hoverColorToken: string;
    textDecoration: "none" | "underline";
    fontWeight: string;
  };
  buttons: {
    backgroundColorToken: string;
    textColorToken: string;
    hoverBackgroundColorToken: string;
    hoverTextColorToken: string;
    fontSize: string;
    fontWeight: string;
    paddingX: string;
    paddingY: string;
    borderRadiusToken: string;
  };
}

export type PageTransitionStyle = "fade" | "slide" | "scale" | "blur" | "wipe";

export interface PageTransitionSettings {
  enabled: boolean;
  style: PageTransitionStyle;
  /** Duración en milisegundos. */
  duration: number;
  entry: boolean;
  exit: boolean;
}

export interface MaintenanceSettings {
  enabled: boolean;
  mode: "maintenance" | "coming_soon";
  pageId: number;
  excludeAdmins: boolean;
}

export type CookieConsentPosition = "bottom" | "top";

export interface CookieConsentCategories {
  analytics: boolean;
  marketing: boolean;
}

export interface CookieConsentSettings {
  enabled: boolean;
  message: string;
  acceptLabel: string;
  rejectLabel: string;
  policyLabel: string;
  policyUrl: string;
  position: CookieConsentPosition;
  categories: CookieConsentCategories;
  expiryDays: number;
}

export interface SiteSettings {
  logoId: number;
  logoUrl: string;
  faviconId: number;
  faviconUrl: string;
  contentWidth: string;
  tabletBreakpoint: string;
  mobileBreakpoint: string;
  globalCss: string;
  globalJsHead: string;
  globalJsBody: string;
  pageTransition: PageTransitionSettings;
  maintenance: MaintenanceSettings;
  cookieConsent: CookieConsentSettings;
}

export interface DesignSystem {
  colors: ThemeColorToken[];
  fontOptions: ThemeFontOption[];
  customFonts: ThemeCustomFont[];
  customIcons: ThemeCustomIcon[];
  fonts: { body: string; heading: string };
  spacing: ThemeValueToken[];
  radii: ThemeValueToken[];
  shadows: ThemeValueToken[];
  themeStyle: ThemeStyle;
  site: SiteSettings;
}

const STORAGE_KEY = "velocita-design-system";

export const DEFAULT_DESIGN_SYSTEM: DesignSystem = {
  colors: [
    { key: "primary", label: "Primario", value: "#4f46e5" },
    { key: "secondary", label: "Secundario", value: "#f43f5e" },
    { key: "accent", label: "Acento", value: "#10b981" },
    { key: "text", label: "Texto", value: "#0f172a" },
    { key: "muted", label: "Texto suave", value: "#64748b" },
    { key: "background", label: "Fondo", value: "#ffffff" },
    { key: "surface", label: "Superficie", value: "#f8fafc" },
    { key: "border", label: "Borde", value: "#e2e8f0" },
    { key: "success", label: "Exito", value: "#10b981" },
    { key: "warning", label: "Aviso", value: "#f59e0b" },
    { key: "danger", label: "Peligro", value: "#ef4444" },
    { key: "on-primary", label: "Sobre primario", value: "#ffffff" },
  ],
  fontOptions: [
    { key: "system", label: "Sistema", value: "system-ui, -apple-system, sans-serif" },
    { key: "inter", label: "Inter", value: "'Inter', sans-serif" },
    { key: "roboto", label: "Roboto", value: "'Roboto', sans-serif" },
    { key: "open-sans", label: "Open Sans", value: "'Open Sans', sans-serif" },
    { key: "lato", label: "Lato", value: "'Lato', sans-serif" },
    { key: "montserrat", label: "Montserrat", value: "'Montserrat', sans-serif" },
    { key: "poppins", label: "Poppins", value: "'Poppins', sans-serif" },
    { key: "playfair", label: "Playfair Display", value: "'Playfair Display', serif" },
    { key: "merriweather", label: "Merriweather", value: "'Merriweather', serif" },
    { key: "georgia", label: "Georgia", value: "Georgia, serif" },
    { key: "jetbrains", label: "JetBrains Mono", value: "'JetBrains Mono', monospace" },
  ],
  fonts: { body: "system", heading: "system" },
  customFonts: [],
  customIcons: [],
  spacing: [
    { key: "xs", label: "XS", value: "0.25rem" },
    { key: "sm", label: "SM", value: "0.5rem" },
    { key: "md", label: "MD", value: "1rem" },
    { key: "lg", label: "LG", value: "1.5rem" },
    { key: "xl", label: "XL", value: "2rem" },
    { key: "2xl", label: "2XL", value: "3rem" },
  ],
  radii: [
    { key: "sm", label: "SM", value: "0.125rem" },
    { key: "md", label: "MD", value: "0.375rem" },
    { key: "lg", label: "LG", value: "0.5rem" },
    { key: "xl", label: "XL", value: "0.75rem" },
    { key: "full", label: "Full", value: "9999px" },
  ],
  shadows: [
    { key: "sm", label: "SM", value: "0 1px 2px rgba(15,23,42,0.06)" },
    { key: "md", label: "MD", value: "0 8px 24px rgba(15,23,42,0.08)" },
    { key: "lg", label: "LG", value: "0 24px 60px rgba(15,23,42,0.14)" },
  ],
  themeStyle: {
    body: {
      fontToken: "body",
      fontSize: "16px",
      lineHeight: "1.6",
      colorToken: "text",
      backgroundColorToken: "background",
    },
    headings: {
      fontToken: "heading",
      fontWeight: "800",
      lineHeight: "1.2",
      colorToken: "text",
      letterSpacing: "-0.02em",
      textTransform: "none",
      sizes: { h1: "48px", h2: "36px", h3: "30px", h4: "24px", h5: "20px", h6: "18px" },
    },
    links: {
      colorToken: "primary",
      hoverColorToken: "secondary",
      textDecoration: "none",
      fontWeight: "500",
    },
    buttons: {
      backgroundColorToken: "primary",
      textColorToken: "on-primary",
      hoverBackgroundColorToken: "secondary",
      hoverTextColorToken: "on-primary",
      fontSize: "14px",
      fontWeight: "600",
      paddingX: "20px",
      paddingY: "10px",
      borderRadiusToken: "md",
    },
  },
  site: {
    logoId: 0,
    logoUrl: "",
    faviconId: 0,
    faviconUrl: "",
    contentWidth: "1200px",
    tabletBreakpoint: "768",
    mobileBreakpoint: "480",
    globalCss: "",
    globalJsHead: "",
    globalJsBody: "",
    pageTransition: {
      enabled: false,
      style: "fade",
      duration: 500,
      entry: true,
      exit: true,
    },
    maintenance: {
      enabled: false,
      mode: "maintenance",
      pageId: 0,
      excludeAdmins: true,
    },
    cookieConsent: {
      enabled: false,
      message:
        "Usamos cookies para analizar el tráfico y mejorar tu experiencia. Puedes aceptar todas o rechazar las no esenciales.",
      acceptLabel: "Aceptar todo",
      rejectLabel: "Rechazar no esenciales",
      policyLabel: "Política de cookies",
      policyUrl: "",
      position: "bottom",
      categories: {
        analytics: true,
        marketing: true,
      },
      expiryDays: 180,
    },
  },
};

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value));
}

function cleanKey(value: string): string {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function sanitizeTokenArray(
  input: any,
  defaults: ThemeValueToken[],
  prefix: "color" | "space" | "radius" | "shadow",
): ThemeValueToken[] {
  const incoming = Array.isArray(input) ? input : [];
  const byKey = new Map<string, any>();
  for (const item of incoming) {
    if (!item || typeof item !== "object") continue;
    const key = cleanKey(item.key);
    if (!key) continue;
    byKey.set(key, item);
  }

  const merged = defaults.map((entry) => {
    const found = byKey.get(entry.key);
    return found
      ? {
          key: entry.key,
          label: String(found.label ?? entry.label).slice(0, 80),
          value: String(found.value ?? entry.value).slice(0, 240),
        }
      : { ...entry };
  });

  for (const [key, item] of byKey.entries()) {
    if (merged.some((entry) => entry.key === key)) continue;
    merged.push({
      key: prefix === "color" ? key : key,
      label: String(item.label || key).slice(0, 80),
      value: String(item.value || "").slice(0, 240),
    });
  }

  return merged.filter((entry) => entry.value !== "");
}

export function normalizeDesignSystem(input: any): DesignSystem {
  const defaults = clone(DEFAULT_DESIGN_SYSTEM);
  if (!input || typeof input !== "object") return defaults;

  const colors = sanitizeTokenArray(input.colors, defaults.colors, "color") as ThemeColorToken[];
  const spacing = sanitizeTokenArray(input.spacing, defaults.spacing, "space");
  const radii = sanitizeTokenArray(input.radii, defaults.radii, "radius");
  const shadows = sanitizeTokenArray(input.shadows, defaults.shadows, "shadow");

  const fontOptions: ThemeFontOption[] = Array.isArray(input.fontOptions) && input.fontOptions.length
    ? input.fontOptions
        .filter((f: any) => f && f.key && f.value)
        .map((f: any) => ({
          key: cleanKey(f.key) || "font",
          label: String(f.label || f.key).slice(0, 80),
          value: String(f.value).slice(0, 240),
        }))
    : defaults.fontOptions;
  if (!fontOptions.some((f) => f.key === "system")) {
    fontOptions.unshift(defaults.fontOptions[0]);
  }

  const customFonts: ThemeCustomFont[] = (Array.isArray(input.customFonts) ? input.customFonts : defaults.customFonts)
    .filter((font: any) => font && (font.family || font.label))
    .map((font: any, index: number) => ({
      id: cleanKey(font.id || font.family || `font-${index}`) || `font-${index}`,
      family: String(font.family || font.label || "").slice(0, 120),
      label: String(font.label || font.family || "Fuente personalizada").slice(0, 120),
      faces: Array.isArray(font.faces)
        ? font.faces
            .filter((face: any) => face && face.url)
            .map((face: any) => ({
              url: String(face.url).slice(0, 1000),
              weight: String(face.weight || "400").slice(0, 20),
              style: face.style === "italic" ? "italic" : "normal",
              format: ["woff2", "woff", "truetype", "opentype"].includes(face.format) ? face.format : "woff2",
            }))
        : [],
    }));

  for (const font of customFonts) {
    const key = `custom-${font.id}`;
    if (!fontOptions.some((option) => option.key === key)) {
      fontOptions.push({ key, label: font.label, value: `'${font.family}', sans-serif` });
    }
  }

  const customIcons: ThemeCustomIcon[] = (Array.isArray(input.customIcons) ? input.customIcons : defaults.customIcons)
    .filter((icon: any) => icon && (icon.svg || icon.url))
    .map((icon: any, index: number) => ({
      id: cleanKey(icon.id || icon.name || `icon-${index}`) || `icon-${index}`,
      name: String(icon.name || icon.id || "Icono").slice(0, 120),
      url: String(icon.url || "").slice(0, 1000),
      svg: String(icon.svg || "").slice(0, 50000),
    }));

  const bodyFont = fontOptions.some((f) => f.key === input.fonts?.body) ? input.fonts.body : "system";
  const headingFont = fontOptions.some((f) => f.key === input.fonts?.heading) ? input.fonts.heading : "system";

  const body = { ...defaults.themeStyle.body, ...(input.themeStyle?.body || {}) };
  const headings = {
    ...defaults.themeStyle.headings,
    ...(input.themeStyle?.headings || {}),
    sizes: { ...defaults.themeStyle.headings.sizes, ...(input.themeStyle?.headings?.sizes || {}) },
  };
  const links = { ...defaults.themeStyle.links, ...(input.themeStyle?.links || {}) };
  const buttons = { ...defaults.themeStyle.buttons, ...(input.themeStyle?.buttons || {}) };

  const siteInput = input.site && typeof input.site === "object" ? input.site : {};
  const breakpoint = (value: unknown, fallback: string) => {
    const parsed = parseInt(String(value ?? ""), 10);
    return Number.isFinite(parsed) ? String(Math.max(240, Math.min(2000, parsed))) : fallback;
  };
  const globalCss = String(siteInput.globalCss ?? "").replace(/<script/gi, "").replace(/<\/style/gi, "").slice(0, 50000);
  const globalJsHead = String(siteInput.globalJsHead ?? "").replace(/<\/?script[^>]*>/gi, "").slice(0, 100000);
  const globalJsBody = String(siteInput.globalJsBody ?? "").replace(/<\/?script[^>]*>/gi, "").slice(0, 100000);

  const transitionInput =
    siteInput.pageTransition && typeof siteInput.pageTransition === "object"
      ? siteInput.pageTransition
      : defaults.site.pageTransition;
  const transitionStyles: PageTransitionStyle[] = ["fade", "slide", "scale", "blur", "wipe"];
  const transitionStyle = transitionStyles.includes(transitionInput.style)
    ? transitionInput.style
    : "fade";
  const transitionDuration = Number(transitionInput.duration);
  const pageTransition: PageTransitionSettings = {
    enabled: transitionInput.enabled === true,
    style: transitionStyle,
    duration: Number.isFinite(transitionDuration)
      ? Math.max(100, Math.min(3000, Math.round(transitionDuration)))
      : defaults.site.pageTransition.duration,
    entry: transitionInput.entry !== false,
    exit: transitionInput.exit !== false,
  };

  const maintenanceInput =
    siteInput.maintenance && typeof siteInput.maintenance === "object"
      ? siteInput.maintenance
      : defaults.site.maintenance;
  const maintenancePageId = parseInt(String(maintenanceInput.pageId ?? 0), 10);
  const maintenance: MaintenanceSettings = {
    enabled: maintenanceInput.enabled === true,
    mode: maintenanceInput.mode === "coming_soon" ? "coming_soon" : "maintenance",
    pageId: Number.isFinite(maintenancePageId) ? Math.max(0, maintenancePageId) : 0,
    excludeAdmins: maintenanceInput.excludeAdmins !== false,
  };

  const consentInput =
    siteInput.cookieConsent && typeof siteInput.cookieConsent === "object"
      ? siteInput.cookieConsent
      : defaults.site.cookieConsent;
  const consentText = (value: unknown, fallback: string, max: number) => {
    const text = String(value ?? "")
      .replace(/<[^>]*>/g, "")
      .replace(/\s+/g, " ")
      .trim();
    return (text || fallback).slice(0, max);
  };
  const consentUrl = (value: unknown) => {
    const url = String(value ?? "").trim();
    if (!url || url.length > 2048) return "";
    if (/[\u0000-\u0020\u007F<>"'\\]/.test(url)) return "";
    if (/^(javascript|data|vbscript|file):/i.test(url)) return "";
    if (url.startsWith("//")) return "";
    if (url.startsWith("/")) return url;
    if (/^https?:\/\/[^\s]+$/i.test(url)) return url;
    return "";
  };
  const consentDays = Number(consentInput.expiryDays);
  const cookieConsent: CookieConsentSettings = {
    enabled: consentInput.enabled === true,
    message: consentText(consentInput.message, defaults.site.cookieConsent.message, 300),
    acceptLabel: consentText(consentInput.acceptLabel, defaults.site.cookieConsent.acceptLabel, 60),
    rejectLabel: consentText(consentInput.rejectLabel, defaults.site.cookieConsent.rejectLabel, 60),
    policyLabel: consentText(consentInput.policyLabel, defaults.site.cookieConsent.policyLabel, 80),
    policyUrl: consentUrl(consentInput.policyUrl),
    position: consentInput.position === "top" ? "top" : "bottom",
    categories: {
      analytics: consentInput.categories?.analytics !== false,
      marketing: consentInput.categories?.marketing !== false,
    },
    expiryDays: Number.isFinite(consentDays)
      ? Math.max(30, Math.min(365, Math.round(consentDays)))
      : defaults.site.cookieConsent.expiryDays,
  };

  return {
    colors,
    spacing,
    radii,
    shadows,
    fontOptions,
    customFonts,
    customIcons,
    fonts: { body: bodyFont, heading: headingFont },
    themeStyle: {
      body,
      headings,
      links,
      buttons,
    },
    site: {
      ...defaults.site,
      ...siteInput,
      logoId: Math.max(0, parseInt(String(siteInput.logoId ?? defaults.site.logoId), 10) || 0),
      logoUrl: String(siteInput.logoUrl ?? defaults.site.logoUrl).slice(0, 1000),
      faviconId: Math.max(0, parseInt(String(siteInput.faviconId ?? defaults.site.faviconId), 10) || 0),
      faviconUrl: String(siteInput.faviconUrl ?? defaults.site.faviconUrl).slice(0, 1000),
      contentWidth: String(siteInput.contentWidth ?? defaults.site.contentWidth).slice(0, 40),
      tabletBreakpoint: breakpoint(siteInput.tabletBreakpoint, defaults.site.tabletBreakpoint),
      mobileBreakpoint: breakpoint(siteInput.mobileBreakpoint, defaults.site.mobileBreakpoint),
      globalCss,
      globalJsHead,
      globalJsBody,
      pageTransition,
      maintenance,
      cookieConsent,
    },
  };
}

function readStoredDesign(): DesignSystem {
  if (typeof window === "undefined") return clone(DEFAULT_DESIGN_SYSTEM);
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored) return normalizeDesignSystem(JSON.parse(stored));
  } catch {
    /* ignore */
  }
  return clone(DEFAULT_DESIGN_SYSTEM);
}

function persistDesign(design: DesignSystem, scheduleRemote = true) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(design));
  } catch {
    /* ignore */
  }
  if (scheduleRemote) scheduleDesignSystemSave();
}

let designSaveTimer: ReturnType<typeof setTimeout> | null = null;

function canSaveDesignSystem(): boolean {
  if (typeof window === "undefined") return false;
  const config = (window as any).velocita_wp_config;
  return !!config?.ajax_url && config?.design_system_can_edit !== false;
}

function scheduleDesignSystemSave() {
  if (!canSaveDesignSystem()) return;
  if (designSaveTimer) clearTimeout(designSaveTimer);
  designSaveTimer = setTimeout(() => {
    designSaveTimer = null;
    void saveDesignSystemNow();
  }, 900);
}

export async function saveDesignSystemNow(): Promise<boolean> {
  if (typeof window === "undefined") return false;
  const config = (window as any).velocita_wp_config;
  if (!config?.ajax_url || config?.design_system_can_edit === false) return false;
  if (designSaveTimer) {
    clearTimeout(designSaveTimer);
    designSaveTimer = null;
  }

  try {
    const formData = new FormData();
    formData.append("action", "velocita_save_design_system");
    formData.append("nonce", config.nonce);
    formData.append("design_system", JSON.stringify(useThemeStore.getState().design));
    const response = await fetch(config.ajax_url, { method: "POST", body: formData });
    const data = await response.json();
    return !!data.success;
  } catch {
    return false;
  }
}


export function themeVariables(design: DesignSystem): Record<string, string> {
  const vars: Record<string, string> = {};

  for (const color of design.colors) {
    vars[`--velocita-${cleanKey(color.key)}`] = color.value;
  }
  for (const token of design.spacing) {
    vars[`--velocita-space-${cleanKey(token.key)}`] = token.value;
  }
  for (const token of design.radii) {
    vars[`--velocita-radius-${cleanKey(token.key)}`] = token.value;
  }
  for (const token of design.shadows) {
    vars[`--velocita-shadow-${cleanKey(token.key)}`] = token.value;
  }

  const fontValue = (key: string) =>
    design.fontOptions.find((font) => font.key === key)?.value ||
    DEFAULT_DESIGN_SYSTEM.fontOptions[0].value;

  vars["--velocita-font-body"] = fontValue(design.fonts.body);
  vars["--velocita-font-heading"] = fontValue(design.fonts.heading);

  const body = design.themeStyle.body;
  const headings = design.themeStyle.headings;
  const links = design.themeStyle.links;
  const buttons = design.themeStyle.buttons;

  vars["--velocita-body-font"] = "var(--velocita-font-body)";
  vars["--velocita-body-size"] = body.fontSize;
  vars["--velocita-body-line-height"] = body.lineHeight;
  vars["--velocita-body-color"] = `var(--velocita-${cleanKey(body.colorToken)})`;
  vars["--velocita-body-background"] = `var(--velocita-${cleanKey(body.backgroundColorToken)})`;

  vars["--velocita-heading-font"] = "var(--velocita-font-heading)";
  vars["--velocita-heading-weight"] = headings.fontWeight;
  vars["--velocita-heading-line-height"] = headings.lineHeight;
  vars["--velocita-heading-color"] = `var(--velocita-${cleanKey(headings.colorToken)})`;
  vars["--velocita-heading-letter-spacing"] = headings.letterSpacing;
  vars["--velocita-heading-text-transform"] = headings.textTransform;
  for (const tag of ["h1", "h2", "h3", "h4", "h5", "h6"] as const) {
    vars[`--velocita-${tag}-size`] = headings.sizes[tag];
  }

  vars["--velocita-link-color"] = `var(--velocita-${cleanKey(links.colorToken)})`;
  vars["--velocita-link-hover-color"] = `var(--velocita-${cleanKey(links.hoverColorToken)})`;
  vars["--velocita-link-decoration"] = links.textDecoration;
  vars["--velocita-link-weight"] = links.fontWeight;

  vars["--velocita-button-background"] = `var(--velocita-${cleanKey(buttons.backgroundColorToken)})`;
  vars["--velocita-button-color"] = `var(--velocita-${cleanKey(buttons.textColorToken)})`;
  vars["--velocita-button-hover-background"] = `var(--velocita-${cleanKey(buttons.hoverBackgroundColorToken)})`;
  vars["--velocita-button-hover-color"] = `var(--velocita-${cleanKey(buttons.hoverTextColorToken)})`;
  vars["--velocita-button-size"] = buttons.fontSize;
  vars["--velocita-button-weight"] = buttons.fontWeight;
  vars["--velocita-button-padding-x"] = buttons.paddingX;
  vars["--velocita-button-padding-y"] = buttons.paddingY;
  vars["--velocita-button-radius"] = `var(--velocita-radius-${cleanKey(buttons.borderRadiusToken)})`;

  vars["--velocita-content-width"] = design.site.contentWidth;
  return vars;
}

/** Breakpoints globales del sitio (mismos que el frontend). */
export function getSiteBreakpoints(design: DesignSystem): { tablet: number; mobile: number } {
  const tablet = parseInt(String(design.site.tabletBreakpoint || "768"), 10);
  const mobile = parseInt(String(design.site.mobileBreakpoint || "480"), 10);
  return {
    tablet: Number.isFinite(tablet) ? Math.max(240, Math.min(2000, tablet)) : 768,
    mobile: Number.isFinite(mobile) ? Math.max(240, Math.min(2000, mobile)) : 480,
  };
}

/** CSS global del sitio, inyectado al final de la capa base. */
export function siteGlobalCSS(design: DesignSystem): string {
  return String(design.site.globalCss || "")
    .replace(/<\/?style/gi, "")
    .replace(/<script/gi, "")
    .slice(0, 50000);
}

export function customFontsCSS(design: DesignSystem): string {
  return design.customFonts
    .flatMap((font) => {
      const family = font.family.replace(/[^a-zA-Z0-9 _-]/g, "").trim();
      if (!family) return [];
      return (font.faces || []).map((face) => {
        const url = String(face.url || "").replace(/[()'"\\\n\r]/g, "");
        if (!url) return "";
        const format = face.format === "truetype" ? "truetype" : face.format === "opentype" ? "opentype" : face.format === "woff" ? "woff" : "woff2";
        const weight = String(face.weight || "400").replace(/[^0-9a-zA-Z ]/g, "");
        const style = face.style === "italic" ? "italic" : "normal";
        return `@font-face{font-family:'${family}';src:url('${url}') format('${format}');font-weight:${weight};font-style:${style};font-display:swap;}`;
      });
    })
    .filter(Boolean)
    .join("\n");
}

export function themeVariablesCSS(design: DesignSystem, extraDeclarations = ""): string {
  const entries =
    Object.entries(themeVariables(design))
      .map(([key, value]) => `${key}:${value};`)
      .join("") + extraDeclarations;
  return `:root{${entries}}`;
}

export function themeStyleCSS(design: DesignSystem, scope = ""): string {
  // :where() mantiene la especificidad baja (la del elemento) para que las
  // clases globales puedan sobrescribir el Theme Style, igual que en el
  // frontend, donde las reglas se emiten sin prefijo de scope.
  const scoped = scope ? `:where(${scope})` : "";
  const prefix = scoped ? `${scoped} ` : "";
  // El contenedor conserva la clase completa para que el fondo/tipografia del
  // Theme Style se apliquen al canvas; los descendientes usan :where().
  const bodySelector = scope || "body";

  const parts = [
    `${bodySelector}{font-family:var(--velocita-body-font);font-size:var(--velocita-body-size);line-height:var(--velocita-body-line-height);color:var(--velocita-body-color);background-color:var(--velocita-body-background);}`,
    `${prefix}h1,${prefix}h2,${prefix}h3,${prefix}h4,${prefix}h5,${prefix}h6{font-family:var(--velocita-heading-font);font-weight:var(--velocita-heading-weight);line-height:var(--velocita-heading-line-height);letter-spacing:var(--velocita-heading-letter-spacing);text-transform:var(--velocita-heading-text-transform);color:var(--velocita-heading-color);}`,
    ...(["h1", "h2", "h3", "h4", "h5", "h6"] as const).map(
      (tag) => `${prefix}${tag}{font-size:var(--velocita-${tag}-size);}`,
    ),
    `${prefix}a{color:var(--velocita-link-color);text-decoration:var(--velocita-link-decoration);font-weight:var(--velocita-link-weight);}`,
    `${prefix}a:hover{color:var(--velocita-link-hover-color);}`,
    `${prefix}.vb-type-button a{background-color:var(--velocita-button-background);color:var(--velocita-button-color);font-size:var(--velocita-button-size);font-weight:var(--velocita-button-weight);padding:var(--velocita-button-padding-y) var(--velocita-button-padding-x);border-radius:var(--velocita-button-radius);display:inline-block;text-decoration:none;}`,
    `${prefix}.vb-type-button a:hover{background-color:var(--velocita-button-hover-background);color:var(--velocita-button-hover-color);}`,
  ];

  return parts.join("\n");
}

export function designSystemCSS(design: DesignSystem, scope = ""): string {
  const variables = useVariablesStore.getState().variables;
  return `${themeVariablesCSS(design, variablesDeclarations(variables))}\n${themeStyleCSS(design, scope)}`;
}

export function designSystemForExport(design: DesignSystem): Record<string, string> {
  return themeVariables(design);
}

interface ThemeState {
  design: DesignSystem;
  hydrated: boolean;
  replaceDesignSystem: (input: any) => void;
  setColor: (key: string, value: string) => void;
  updateColor: (key: string, patch: Partial<ThemeColorToken>) => void;
  addColor: (value: string, label?: string) => ThemeColorToken;
  removeColor: (key: string) => void;
  addFontOption: (label: string, value: string) => ThemeFontOption;
  removeFontOption: (key: string) => void;
  setGlobalFont: (target: "body" | "heading", key: string) => void;
  updateToken: (
    group: "spacing" | "radii" | "shadows",
    key: string,
    patch: Partial<ThemeValueToken>,
  ) => void;
  addToken: (
    group: "spacing" | "radii" | "shadows",
    label: string,
    value: string,
  ) => ThemeValueToken;
  removeToken: (group: "spacing" | "radii" | "shadows", key: string) => void;
  updateBody: (patch: Partial<ThemeStyle["body"]>) => void;
  updateHeadings: (patch: Partial<ThemeStyle["headings"]>) => void;
  updateHeadingSize: (tag: keyof ThemeStyle["headings"]["sizes"], value: string) => void;
  updateLinks: (patch: Partial<ThemeStyle["links"]>) => void;
  updateButtons: (patch: Partial<ThemeStyle["buttons"]>) => void;
  updateSite: (patch: Partial<SiteSettings>) => void;
  resetTheme: () => void;
}

function nextTokenKey(base: string, existing: Array<{ key: string }>): string {
  const clean = cleanKey(base) || "custom";
  let key = clean;
  let index = 2;
  while (existing.some((item) => item.key === key)) {
    key = `${clean}-${index++}`;
  }
  return key;
}

export const useThemeStore = create<ThemeState>((set) => {
  const update = (fn: (design: DesignSystem) => DesignSystem) => {
    set((state) => {
      const design = fn(state.design);
      persistDesign(design);
      return { design };
    });
  };

  return {
    design: readStoredDesign(),
    hydrated: false,

    replaceDesignSystem: (input) =>
      update(() => normalizeDesignSystem(input)),

    setColor: (key, value) =>
      update((design) => ({
        ...design,
        colors: design.colors.map((color) =>
          color.key === key ? { ...color, value } : color,
        ),
      })),

    updateColor: (key, patch) =>
      update((design) => ({
        ...design,
        colors: design.colors.map((color) =>
          color.key === key ? { ...color, ...patch } : color,
        ),
      })),

    addColor: (value, label) => {
      let created: ThemeColorToken = { key: "custom", label: "Custom", value };
      update((design) => {
        const key = nextTokenKey(label || "custom", design.colors);
        created = {
          key,
          label: label || `Custom ${design.colors.length + 1}`,
          value,
        };
        return { ...design, colors: [...design.colors, created] };
      });
      return created;
    },

    removeColor: (key) =>
      update((design) => ({
        ...design,
        colors: design.colors.filter((color) => color.key !== key),
      })),

    addFontOption: (label, value) => {
      let created: ThemeFontOption = { key: "font", label, value };
      update((design) => {
        const key = nextTokenKey(label || "font", design.fontOptions);
        created = { key, label: label || key, value };
        return { ...design, fontOptions: [...design.fontOptions, created] };
      });
      return created;
    },

    removeFontOption: (key) =>
      update((design) => {
        if (key === design.fonts.body || key === design.fonts.heading) return design;
        return { ...design, fontOptions: design.fontOptions.filter((font) => font.key !== key) };
      }),

    setGlobalFont: (target, key) =>
      update((design) => ({
        ...design,
        fonts: { ...design.fonts, [target]: key },
      })),

    updateToken: (group, key, patch) =>
      update((design) => ({
        ...design,
        [group]: design[group].map((token) =>
          token.key === key ? { ...token, ...patch } : token,
        ),
      })),

    addToken: (group, label, value) => {
      let created: ThemeValueToken = { key: "custom", label, value };
      update((design) => {
        const key = nextTokenKey(label || group, design[group]);
        created = { key, label: label || key, value };
        return { ...design, [group]: [...design[group], created] };
      });
      return created;
    },

    removeToken: (group, key) =>
      update((design) => ({
        ...design,
        [group]: design[group].filter((token) => token.key !== key),
      })),

    updateBody: (patch) =>
      update((design) => ({
        ...design,
        themeStyle: {
          ...design.themeStyle,
          body: { ...design.themeStyle.body, ...patch },
        },
      })),

    updateHeadings: (patch) =>
      update((design) => ({
        ...design,
        themeStyle: {
          ...design.themeStyle,
          headings: { ...design.themeStyle.headings, ...patch },
        },
      })),

    updateHeadingSize: (tag, value) =>
      update((design) => ({
        ...design,
        themeStyle: {
          ...design.themeStyle,
          headings: {
            ...design.themeStyle.headings,
            sizes: { ...design.themeStyle.headings.sizes, [tag]: value },
          },
        },
      })),

    updateLinks: (patch) =>
      update((design) => ({
        ...design,
        themeStyle: {
          ...design.themeStyle,
          links: { ...design.themeStyle.links, ...patch },
        },
      })),

    updateButtons: (patch) =>
      update((design) => ({
        ...design,
        themeStyle: {
          ...design.themeStyle,
          buttons: { ...design.themeStyle.buttons, ...patch },
        },
      })),

    updateSite: (patch) =>
      update((design) => ({
        ...design,
        site: { ...design.site, ...patch },
      })),

    resetTheme: () => update(() => clone(DEFAULT_DESIGN_SYSTEM)),
  };
});

export function hydrateThemeFromConfig() {
  if (typeof window === "undefined") return;
  const config = (window as any).velocita_wp_config;
  const design = config?.design_system;
  if (design) {
    useThemeStore.setState({
      design: normalizeDesignSystem(design),
      hydrated: true,
    });
    persistDesign(normalizeDesignSystem(design), false);
  }
}
