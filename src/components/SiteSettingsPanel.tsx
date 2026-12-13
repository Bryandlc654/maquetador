import React, { useEffect, useId, useState } from "react";
import { Image as ImageIcon, Save, Trash2, X, Upload, Type, Shapes, Wrench, Cookie } from "lucide-react";
import { saveDesignSystemNow, useThemeStore } from "../store/themeStore";
import type { CookieConsentSettings } from "../store/themeStore";
import { usePagesStore } from "../store/pagesStore";
import { useWpMedia } from "../hooks/useWpMedia";
import { __ } from "../i18n";
import { confirmDialog } from "../utils/dialogs";

const fieldClass = "vbe-field";
const labelClass = "vbe-label";

function colorValue(design: ReturnType<typeof useThemeStore.getState>["design"], key: string): string {
  return design.colors.find((color) => color.key === key)?.value || "#000000";
}

export function SiteSettingsPanel({ onClose }: { onClose: () => void }) {
  const design = useThemeStore((state) => state.design);
  const pages = usePagesStore((state) => state.pages);
  const setColor = useThemeStore((state) => state.setColor);
  const setGlobalFont = useThemeStore((state) => state.setGlobalFont);
  const updateBody = useThemeStore((state) => state.updateBody);
  const updateSite = useThemeStore((state) => state.updateSite);
  const replaceDesignSystem = useThemeStore((state) => state.replaceDesignSystem);

  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error" | "local">("idle");
  const fieldId = useId();
  const [globalCss, setGlobalCss] = useState(design.site.globalCss || "");
  const [globalJsHead, setGlobalJsHead] = useState(design.site.globalJsHead || "");
  const [globalJsBody, setGlobalJsBody] = useState(design.site.globalJsBody || "");
  const [fontFamily, setFontFamily] = useState("");
  const [fontWeight, setFontWeight] = useState("400");
  const [fontStyle, setFontStyle] = useState<"normal" | "italic">("normal");
  const [fontFile, setFontFile] = useState<File | null>(null);
  const [iconName, setIconName] = useState("");
  const [iconFile, setIconFile] = useState<File | null>(null);
  const [assetBusy, setAssetBusy] = useState(false);
  const [assetMessage, setAssetMessage] = useState("");

  const isWP = typeof window !== "undefined" && !!(window as any).velocita_wp_config?.ajax_url;
  const canEdit =
    typeof window !== "undefined" &&
    (window as any).velocita_wp_config?.design_system_can_edit !== false;
  const canEditCode =
    typeof window !== "undefined" &&
    (window as any).velocita_wp_config?.code_can_edit !== false;

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if ((design.site.globalCss || "") !== globalCss) updateSite({ globalCss });
    }, 500);
    return () => window.clearTimeout(timer);
  }, [globalCss, design.site.globalCss, updateSite]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if ((design.site.globalJsHead || "") !== globalJsHead) {
        updateSite({ globalJsHead });
      }
    }, 500);
    return () => window.clearTimeout(timer);
  }, [globalJsHead, design.site.globalJsHead, updateSite]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if ((design.site.globalJsBody || "") !== globalJsBody) {
        updateSite({ globalJsBody });
      }
    }, 500);
    return () => window.clearTimeout(timer);
  }, [globalJsBody, design.site.globalJsBody, updateSite]);

  const openLogo = useWpMedia((url, _alt, id) => updateSite({ logoId: id || 0, logoUrl: url }));
  const openFavicon = useWpMedia((url, _alt, id) => updateSite({ faviconId: id || 0, faviconUrl: url }));
  const cookieConsent = design.site.cookieConsent;
  const updateCookieConsent = (patch: Partial<CookieConsentSettings>) =>
    updateSite({ cookieConsent: { ...cookieConsent, ...patch } });

  const save = async () => {
    if ((design.site.globalCss || "") !== globalCss) {
      updateSite({ globalCss });
    }
    if ((design.site.globalJsHead || "") !== globalJsHead) {
      updateSite({ globalJsHead });
    }
    if ((design.site.globalJsBody || "") !== globalJsBody) {
      updateSite({ globalJsBody });
    }
    if (!isWP) {
      setStatus("local");
      return;
    }
    if (!canEdit) {
      setStatus("error");
      return;
    }
    setStatus("saving");
    const ok = await saveDesignSystemNow();
    setStatus(ok ? "saved" : "error");
  };

  const postAsset = async (action: string, formData: FormData) => {
    const config = (window as any).velocita_wp_config;
    if (!config?.ajax_url || !canEdit) {
      setAssetMessage("Necesitas permisos de administración.");
      return null;
    }
    formData.append("action", action);
    formData.append("nonce", config.nonce || "");
    const response = await fetch(config.ajax_url, { method: "POST", body: formData });
    const data = await response.json();
    if (!data?.success) {
      setAssetMessage(data?.data?.message || "No se pudo completar la operación.");
      return null;
    }
    if (data.data?.design) replaceDesignSystem(data.data.design);
    setAssetMessage(data.data?.message || "Listo.");
    return data.data;
  };

  const uploadFont = async () => {
    if (!fontFamily.trim() || !fontFile) {
      setAssetMessage("Indica la familia y selecciona un archivo de fuente.");
      return;
    }
    setAssetBusy(true);
    setAssetMessage("");
    const formData = new FormData();
    formData.append("family", fontFamily.trim());
    formData.append("label", fontFamily.trim());
    formData.append("weight", fontWeight);
    formData.append("style", fontStyle);
    formData.append("file", fontFile);
    const result = await postAsset("velocita_upload_font", formData);
    setAssetBusy(false);
    if (result) {
      setFontFamily("");
      setFontFile(null);
    }
  };

  const removeFont = async (fontId: string) => {
    const confirmed = await confirmDialog({
      title: __("Eliminar familia tipográfica"),
      message: __("¿Eliminar esta familia y sus archivos del CSS global?"),
      confirmLabel: __("Eliminar"),
      danger: true,
    });
    if (!confirmed) return;
    setAssetBusy(true);
    const formData = new FormData();
    formData.append("font_id", fontId);
    await postAsset("velocita_delete_custom_font", formData);
    setAssetBusy(false);
  };

  const uploadIcon = async () => {
    if (!iconFile) {
      setAssetMessage("Selecciona un archivo SVG.");
      return;
    }
    setAssetBusy(true);
    setAssetMessage("");
    const formData = new FormData();
    if (iconName.trim()) formData.append("name", iconName.trim());
    formData.append("file", iconFile);
    const result = await postAsset("velocita_upload_icon", formData);
    setAssetBusy(false);
    if (result) {
      setIconName("");
      setIconFile(null);
    }
  };

  const removeIcon = async (iconId: string) => {
    const confirmed = await confirmDialog({
      title: __("Eliminar icono"),
      message: __("¿Eliminar este icono personalizado?"),
      confirmLabel: __("Eliminar"),
      danger: true,
    });
    if (!confirmed) return;
    setAssetBusy(true);
    const formData = new FormData();
    formData.append("icon_id", iconId);
    await postAsset("velocita_delete_custom_icon", formData);
    setAssetBusy(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/50 p-4 pt-12"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[84vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-5 py-3">
          <div>
            <h2 className="text-sm font-bold text-slate-800">{__("Ajustes del sitio")}</h2>
            <p className="text-[10px] vbe-text-muted">
              {__("Una sola pantalla alimenta el CSS global: identidad, tipografía, colores, breakpoints y CSS.")}
            </p>
          </div>
          <div className="flex items-center space-x-2">
            <span className="text-[10px] vbe-text-muted">
              {!isWP
                ? "Guardado local"
                : !canEdit
                  ? "Solo lectura"
                  : status === "saving"
                    ? "Guardando..."
                    : status === "saved"
                      ? "Guardado"
                      : status === "error"
                        ? "Error al guardar"
                        : "Auto-guardado"}
            </span>
            <button
              type="button"
              onClick={() => void save()}
              disabled={!isWP || !canEdit || status === "saving"}
              className="flex items-center space-x-1 rounded-lg bg-slate-900 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-slate-800 disabled:opacity-40"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{__("Guardar")}</span>
            </button>
            <button type="button" onClick={onClose} className="vbe-iconbtn" aria-label={__("Cerrar")} title={__("Cerrar")}>
              <X aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>
        </div>

        {!canEdit && (
          <div className="border-b border-amber-200 bg-amber-50 px-5 py-2 text-[10px] text-amber-800">
            {__("Solo los usuarios con permiso de edición de tema pueden guardar los ajustes del sitio.")}
          </div>
        )}

        <fieldset disabled={!canEdit} className="flex-1 overflow-y-auto p-5">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <section className="space-y-3 rounded-xl border border-slate-200 p-3">
              <h3 className="text-[11px] font-bold text-slate-800">{__("Identidad")}</h3>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <label className={labelClass}>{__("Logo")}</label>
                  {design.site.logoUrl ? (
                    <div className="flex items-center gap-2">
                      <img src={design.site.logoUrl} alt="" className="h-10 w-24 rounded border border-slate-200 object-contain" />
                      <button type="button" onClick={() => updateSite({ logoId: 0, logoUrl: "" })} className="vbe-iconbtn vbe-iconbtn-sm is-danger" title={__("Quitar logo")} aria-label={__("Quitar logo")}>
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <button type="button" onClick={openLogo} className="flex w-full items-center justify-center gap-1 rounded-lg border border-dashed border-slate-300 py-4 text-[10px] vbe-text-muted hover:border-indigo-300">
                      <ImageIcon className="h-4 w-4" /> Seleccionar logo
                    </button>
                  )}
                  {design.site.logoUrl && (
                    <button type="button" onClick={openLogo} className="text-[10px] font-semibold text-indigo-600">{__("Cambiar logo")}</button>
                  )}
                </div>
                <div className="space-y-2">
                  <label className={labelClass}>{__("Favicon")}</label>
                  {design.site.faviconUrl ? (
                    <div className="flex items-center gap-2">
                      <img src={design.site.faviconUrl} alt="" className="h-10 w-10 rounded border border-slate-200 object-contain" />
                      <button type="button" onClick={() => updateSite({ faviconId: 0, faviconUrl: "" })} className="vbe-iconbtn vbe-iconbtn-sm is-danger" title={__("Quitar favicon")} aria-label={__("Quitar favicon")}>
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <button type="button" onClick={openFavicon} className="flex w-full items-center justify-center gap-1 rounded-lg border border-dashed border-slate-300 py-4 text-[10px] vbe-text-muted hover:border-indigo-300">
                      <ImageIcon className="h-4 w-4" /> Seleccionar favicon
                    </button>
                  )}
                  {design.site.faviconUrl && (
                    <button type="button" onClick={openFavicon} className="text-[10px] font-semibold text-indigo-600">{__("Cambiar favicon")}</button>
                  )}
                </div>
              </div>
              <div>
                <label htmlFor={`${fieldId}-content-width`} className={labelClass}>{__("Ancho de contenido global")}</label>
                <input id={`${fieldId}-content-width`} aria-describedby={`${fieldId}-content-width-help`} value={design.site.contentWidth} onChange={(event) => updateSite({ contentWidth: event.target.value })} className={fieldClass} placeholder="1200px" />
                <p id={`${fieldId}-content-width-help`} className="vbe-help mt-1">Disponible como <code>var(--velocita-content-width)</code>.</p>
              </div>
            </section>

            <section className="space-y-3 rounded-xl border border-slate-200 p-3">
              <h3 className="text-[11px] font-bold text-slate-800">{__("Tipografía base")}</h3>
              <div>
                <label htmlFor={`${fieldId}-body-font`} className={labelClass}>{__("Fuente del cuerpo")}</label>
                <select id={`${fieldId}-body-font`} value={design.fonts.body} onChange={(event) => setGlobalFont("body", event.target.value)} className={fieldClass}>
                  {design.fontOptions.map((font) => (
                    <option key={font.key} value={font.key}>{font.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor={`${fieldId}-heading-font`} className={labelClass}>{__("Fuente de títulos")}</label>
                <select id={`${fieldId}-heading-font`} value={design.fonts.heading} onChange={(event) => setGlobalFont("heading", event.target.value)} className={fieldClass}>
                  {design.fontOptions.map((font) => (
                    <option key={font.key} value={font.key}>{font.label}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor={`${fieldId}-base-size`} className={labelClass}>{__("Tamaño base")}</label>
                  <input id={`${fieldId}-base-size`} value={design.themeStyle.body.fontSize} onChange={(event) => updateBody({ fontSize: event.target.value })} className={fieldClass} placeholder="16px" />
                </div>
                <div>
                  <label htmlFor={`${fieldId}-line-height`} className={labelClass}>{__("Altura de línea")}</label>
                  <input id={`${fieldId}-line-height`} value={design.themeStyle.body.lineHeight} onChange={(event) => updateBody({ lineHeight: event.target.value })} className={fieldClass} placeholder="1.6" />
                </div>
              </div>
            </section>

            <section className="space-y-3 rounded-xl border border-slate-200 p-3">
              <div className="flex items-center gap-2">
                <Type className="h-4 w-4 text-indigo-500" />
                <h3 className="text-[11px] font-bold text-slate-800">{__("Fuentes personalizadas")}</h3>
              </div>
              <p className="vbe-help">
                {__("Sube woff2, woff, ttf u otf. Cada archivo representa un peso y estilo de la familia. La familia aparecerá automáticamente en los selectores.")}
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input value={fontFamily} onChange={(event) => setFontFamily(event.target.value)} className={fieldClass} placeholder={__("Familia (ej. Mi Fuente)")} />
                <div className="grid grid-cols-2 gap-2">
                  <select value={fontWeight} onChange={(event) => setFontWeight(event.target.value)} className={fieldClass}>
                    {["100", "200", "300", "400", "500", "600", "700", "800", "900", "normal", "bold"].map((weight) => (
                      <option key={weight} value={weight}>{weight}</option>
                    ))}
                  </select>
                  <select value={fontStyle} onChange={(event) => setFontStyle(event.target.value as "normal" | "italic")} className={fieldClass}>
                    <option value="normal">{__("Normal")}</option>
                    <option value="italic">{__("Italic")}</option>
                  </select>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="file"
                  accept=".woff2,.woff,.ttf,.otf"
                  onChange={(event) => setFontFile(event.target.files?.[0] || null)}
                  className="min-w-0 flex-1 rounded-lg border border-dashed border-slate-300 px-2 py-1.5 text-[10px] vbe-text-muted"
                />
                <button type="button" onClick={uploadFont} disabled={assetBusy || !canEdit} className="flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-[10px] font-semibold text-white disabled:opacity-40">
                  <Upload className="h-3.5 w-3.5" /> Subir fuente
                </button>
              </div>

              {(design.customFonts || []).length > 0 && (
                <div className="space-y-1.5">
                  {(design.customFonts || []).map((font) => (
                    <div key={font.id} className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5">
                      <div className="min-w-0">
                        <div className="truncate text-[11px] font-semibold text-slate-700" style={{ fontFamily: `'${font.family}', sans-serif` }}>{font.label}</div>
                        <div className="vbe-help">{font.faces.length} archivo(s) · {font.family}</div>
                      </div>
                      <button type="button" onClick={() => removeFont(font.id)} disabled={assetBusy} className="vbe-iconbtn vbe-iconbtn-sm is-danger" title={__("Eliminar fuente")} aria-label={__("Eliminar fuente")}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="space-y-3 rounded-xl border border-slate-200 p-3">
              <div className="flex items-center gap-2">
                <Shapes className="h-4 w-4 text-emerald-500" />
                <h3 className="text-[11px] font-bold text-slate-800">{__("Iconos personalizados")}</h3>
              </div>
              <p className="vbe-help">
                {__("Sube SVG limpios. El saneado elimina scripts, eventos y enlaces peligrosos. Podrás elegirlos en el widget Icono + Texto.")}
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input value={iconName} onChange={(event) => setIconName(event.target.value)} className={fieldClass} placeholder={__("Nombre del icono (opcional)")} />
                <input
                  type="file"
                  accept=".svg,image/svg+xml"
                  onChange={(event) => setIconFile(event.target.files?.[0] || null)}
                  className="min-w-0 rounded-lg border border-dashed border-slate-300 px-2 py-1.5 text-[10px] vbe-text-muted"
                />
              </div>
              <button type="button" onClick={uploadIcon} disabled={assetBusy || !canEdit} className="flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-[10px] font-semibold text-white disabled:opacity-40">
                <Upload className="h-3.5 w-3.5" /> Subir icono
              </button>

              {(design.customIcons || []).length > 0 && (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {(design.customIcons || []).map((icon) => (
                    <div key={icon.id} className="relative flex flex-col items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-2">
                      <span className="vb-icon-preview flex h-7 w-7 items-center justify-center text-slate-700" dangerouslySetInnerHTML={{ __html: icon.svg }} />
                      <span className="w-full truncate text-center text-[9px] vbe-text-muted">{icon.name}</span>
                      <button type="button" onClick={() => removeIcon(icon.id)} disabled={assetBusy} className="absolute right-1 top-1 rounded p-0.5 text-slate-300 hover:bg-red-50 hover:text-red-500" title={__("Eliminar icono")}>
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {assetMessage && (
              <div className="rounded-lg border border-indigo-100 bg-indigo-50 px-3 py-2 text-[10px] font-medium text-indigo-700">
                {assetMessage}
              </div>
            )}

            <section className="space-y-3 rounded-xl border border-slate-200 p-3">
              <h3 className="text-[11px] font-bold text-slate-800">{__("Colores base")}</h3>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { key: "primary", label: "Primario" },
                  { key: "text", label: "Texto" },
                  { key: "background", label: "Fondo" },
                ].map((color) => (
                  <div key={color.key}>
                    <label className={labelClass}>{color.label}</label>
                    <div className="flex items-center gap-1">
                      <input
                        type="color"
                        value={/^#[0-9a-f]{6}$/i.test(colorValue(design, color.key)) ? colorValue(design, color.key) : "#000000"}
                        onChange={(event) => setColor(color.key, event.target.value)}
                        className="h-7 w-8 cursor-pointer rounded border border-slate-200 p-0"
                      />
                      <input value={colorValue(design, color.key)} onChange={(event) => setColor(color.key, event.target.value)} className={`${fieldClass} min-w-0 flex-1 font-mono`} />
                    </div>
                  </div>
                ))}
              </div>
              <p className="vbe-help">
                {__("El texto y el fondo base también se aplican al Theme Style del body.")}
              </p>
            </section>

            <section className="space-y-3 rounded-xl border border-slate-200 p-3">
              <h3 className="text-[11px] font-bold text-slate-800">{__("Breakpoints")}</h3>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className={labelClass}>{__("Tablet (px)")}</label>
                  <input type="number" min={320} max={2000} value={design.site.tabletBreakpoint} onChange={(event) => updateSite({ tabletBreakpoint: event.target.value })} className={fieldClass} />
                </div>
                <div>
                  <label className={labelClass}>{__("Móvil (px)")}</label>
                  <input type="number" min={240} max={1999} value={design.site.mobileBreakpoint} onChange={(event) => updateSite({ mobileBreakpoint: event.target.value })} className={fieldClass} />
                </div>
              </div>
              <p className="vbe-help">
                {__("Se sincronizan con los breakpoints de WordPress y el CSS generado.")}
              </p>
            </section>
          </div>

          <section className="mt-5 space-y-3 rounded-xl border border-slate-200 p-3">
            <div>
              <h3 className="text-[11px] font-bold text-slate-800">{__("Transiciones de página")}</h3>
              <p className="vbe-help">
                {__("Anima la entrada y la salida al navegar entre páginas del sitio. Se respeta la preferencia del usuario de movimiento reducido.")}
              </p>
            </div>

            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-100 bg-slate-50 px-2.5 py-2">
              <input
                type="checkbox"
                checked={!!design.site.pageTransition.enabled}
                onChange={(event) =>
                  updateSite({
                    pageTransition: {
                      ...design.site.pageTransition,
                      enabled: event.target.checked,
                    },
                  })
                }
                className="rounded accent-indigo-600"
              />
              <span className="text-[10px] font-semibold text-slate-700">
                {__("Activar transiciones entre páginas")}
              </span>
            </label>

            {design.site.pageTransition.enabled && (
              <>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div>
                    <label className={labelClass}>{__("Estilo")}</label>
                    <select
                      value={design.site.pageTransition.style}
                      onChange={(event) =>
                        updateSite({
                          pageTransition: {
                            ...design.site.pageTransition,
                            style: event.target.value as any,
                          },
                        })
                      }
                      className={fieldClass}
                    >
                      <option value="fade">{__("Fundido")}</option>
                      <option value="slide">{__("Deslizar")}</option>
                      <option value="scale">{__("Escalar")}</option>
                      <option value="blur">{__("Desenfoque")}</option>
                      <option value="wipe">{__("Barrido")}</option>
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>{__("Duración (ms)")}</label>
                    <input
                      type="number"
                      min={100}
                      max={3000}
                      step={50}
                      value={design.site.pageTransition.duration}
                      onChange={(event) =>
                        updateSite({
                          pageTransition: {
                            ...design.site.pageTransition,
                            duration: Math.max(100, Math.min(3000, parseInt(event.target.value, 10) || 500)),
                          },
                        })
                      }
                      className={fieldClass}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-100 bg-white px-2 py-1.5">
                    <input
                      type="checkbox"
                      checked={design.site.pageTransition.entry !== false}
                      onChange={(event) =>
                        updateSite({
                          pageTransition: {
                            ...design.site.pageTransition,
                            entry: event.target.checked,
                          },
                        })
                      }
                      className="rounded accent-indigo-600"
                    />
                    <span className="text-[10px] font-medium text-slate-600">
                      {__("Entrada")}
                    </span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-100 bg-white px-2 py-1.5">
                    <input
                      type="checkbox"
                      checked={design.site.pageTransition.exit !== false}
                      onChange={(event) =>
                        updateSite({
                          pageTransition: {
                            ...design.site.pageTransition,
                            exit: event.target.checked,
                          },
                        })
                      }
                      className="rounded accent-indigo-600"
                    />
                    <span className="text-[10px] font-medium text-slate-600">
                      {__("Salida")}
                    </span>
                  </label>
                </div>
              </>
            )}
          </section>

          <section className="mt-5 space-y-3 rounded-xl border border-slate-200 p-3">
            <div>
              <div className="flex items-center gap-2">
                <Wrench className="h-4 w-4 text-amber-500" />
                <h3 className="text-[11px] font-bold text-slate-800">{__("Mantenimiento / Próximamente")}</h3>
              </div>
              <p className="vbe-help mt-1">
                {__("Muestra una página creada con el builder a los visitantes mientras trabajas en el sitio.")}
              </p>
            </div>

            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-100 bg-slate-50 px-2.5 py-2">
              <input
                type="checkbox"
                checked={!!design.site.maintenance.enabled}
                onChange={(event) =>
                  updateSite({
                    maintenance: {
                      ...design.site.maintenance,
                      enabled: event.target.checked,
                    },
                  })
                }
                className="rounded accent-indigo-600"
              />
              <span className="text-[10px] font-semibold text-slate-700">
                {__("Activar modo mantenimiento / próximamente")}
              </span>
            </label>

            {design.site.maintenance.enabled && (
              <>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div>
                    <label className={labelClass}>{__("Modo")}</label>
                    <select
                      value={design.site.maintenance.mode}
                      onChange={(event) =>
                        updateSite({
                          maintenance: {
                            ...design.site.maintenance,
                            mode: event.target.value as "maintenance" | "coming_soon",
                          },
                        })
                      }
                      className={fieldClass}
                    >
                      <option value="maintenance">{__("Mantenimiento (503)")}</option>
                      <option value="coming_soon">{__("Próximamente (200)")}</option>
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>{__("Página del builder")}</label>
                    <select
                      value={String(design.site.maintenance.pageId || 0)}
                      onChange={(event) =>
                        updateSite({
                          maintenance: {
                            ...design.site.maintenance,
                            pageId: parseInt(event.target.value, 10) || 0,
                          },
                        })
                      }
                      className={fieldClass}
                    >
                      <option value="0">{__("Contenido por defecto")}</option>
                      {pages
                        .filter((page) => (page.type || "page") === "page" && page.status === "publish")
                        .map((page) => (
                          <option key={page.id} value={page.id}>
                            {page.title || page.slug || page.id}
                          </option>
                        ))}
                    </select>
                  </div>
                </div>

                <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-indigo-100 bg-indigo-50 px-2 py-2">
                  <input
                    type="checkbox"
                    checked={design.site.maintenance.excludeAdmins !== false}
                    onChange={(event) =>
                      updateSite({
                        maintenance: {
                          ...design.site.maintenance,
                          excludeAdmins: event.target.checked,
                        },
                      })
                    }
                    className="mt-0.5 rounded accent-indigo-600"
                  />
                  <span>
                    <span className="block text-[10px] font-semibold text-indigo-800">
                      {__("Excluir administradores")}
                    </span>
                    <span className="block text-[8px] leading-relaxed text-indigo-700/70">
                      {__("Los administradores seguirán viendo el sitio normal y podrán editar la página.")}
                    </span>
                  </span>
                </label>

                {design.site.maintenance.pageId > 0 ? (
                  <p className="vbe-help">
                    {__("Los visitantes verán la página seleccionada. Publica esa página para que sus cambios estén disponibles.")}
                  </p>
                ) : (
                  <p className="text-[9px] leading-relaxed text-amber-700">
                    {__("No has seleccionado página. Se mostrará un mensaje genérico.")}
                  </p>
                )}
              </>
            )}
          </section>

          <section className="mt-5 space-y-3 rounded-xl border border-slate-200 p-3">
            <div>
              <div className="flex items-center gap-2">
                <Cookie className="h-4 w-4 text-rose-500" />
                <h3 className="text-[11px] font-bold text-slate-800">{__("Cookies")}</h3>
              </div>
              <p className="vbe-help mt-1">
                {__("Banner de consentimiento en el frontend. Guarda la elección en la cookie velocita_consent y activa solo los scripts opt-in marcados. No es un CMP certificado.")}
              </p>
            </div>

            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-100 bg-slate-50 px-2.5 py-2">
              <input
                type="checkbox"
                checked={cookieConsent.enabled}
                onChange={(event) => updateCookieConsent({ enabled: event.target.checked })}
                className="rounded accent-indigo-600"
              />
              <span className="text-[10px] font-semibold text-slate-700">
                {__("Activar banner de consentimiento")}
              </span>
            </label>

            {cookieConsent.enabled && (
              <>
                <div>
                  <label className={labelClass} htmlFor="vb-cookie-message">
                    {__("Mensaje")}
                  </label>
                  <textarea
                    id="vb-cookie-message"
                    value={cookieConsent.message}
                    onChange={(event) => updateCookieConsent({ message: event.target.value.slice(0, 300) })}
                    maxLength={300}
                    rows={3}
                    className={fieldClass}
                  />
                  <p className="vbe-help mt-1">
                    {__("Texto plano, sin HTML.")} {cookieConsent.message.length}/300
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div>
                    <label className={labelClass} htmlFor="vb-cookie-accept">
                      {__("Botón aceptar")}
                    </label>
                    <input
                      id="vb-cookie-accept"
                      value={cookieConsent.acceptLabel}
                      onChange={(event) => updateCookieConsent({ acceptLabel: event.target.value.slice(0, 60) })}
                      maxLength={60}
                      className={fieldClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass} htmlFor="vb-cookie-reject">
                      {__("Botón rechazar")}
                    </label>
                    <input
                      id="vb-cookie-reject"
                      value={cookieConsent.rejectLabel}
                      onChange={(event) => updateCookieConsent({ rejectLabel: event.target.value.slice(0, 60) })}
                      maxLength={60}
                      className={fieldClass}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div>
                    <label className={labelClass} htmlFor="vb-cookie-policy-label">
                      {__("Texto del enlace")}
                    </label>
                    <input
                      id="vb-cookie-policy-label"
                      value={cookieConsent.policyLabel}
                      onChange={(event) => updateCookieConsent({ policyLabel: event.target.value.slice(0, 80) })}
                      maxLength={80}
                      className={fieldClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass} htmlFor="vb-cookie-policy-url">
                      {__("URL de la política")}
                    </label>
                    <input
                      id="vb-cookie-policy-url"
                      value={cookieConsent.policyUrl}
                      onChange={(event) => updateCookieConsent({ policyUrl: event.target.value.slice(0, 2048) })}
                      placeholder="/politica-de-cookies"
                      className={fieldClass}
                    />
                    <p className="vbe-help mt-1">
                      {__("URL http(s) o ruta del sitio. Si se deja vacía no se muestra el enlace.")}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div>
                    <label className={labelClass} htmlFor="vb-cookie-position">
                      {__("Posición")}
                    </label>
                    <select
                      id="vb-cookie-position"
                      value={cookieConsent.position}
                      onChange={(event) =>
                        updateCookieConsent({ position: event.target.value === "top" ? "top" : "bottom" })
                      }
                      className={fieldClass}
                    >
                      <option value="bottom">{__("Abajo")}</option>
                      <option value="top">{__("Arriba")}</option>
                    </select>
                  </div>
                  <div>
                    <label className={labelClass} htmlFor="vb-cookie-expiry">
                      {__("Duración (días)")}
                    </label>
                    <input
                      id="vb-cookie-expiry"
                      type="number"
                      min={30}
                      max={365}
                      value={cookieConsent.expiryDays}
                      onChange={(event) => {
                        const days = parseInt(event.target.value, 10);
                        updateCookieConsent({
                          expiryDays: Number.isFinite(days) ? Math.max(30, Math.min(365, days)) : 180,
                        });
                      }}
                      className={fieldClass}
                    />
                  </div>
                </div>

                <fieldset className="rounded-lg border border-slate-100 bg-slate-50 px-2.5 py-2">
                  <legend className="vbe-label px-1">
                    {__("Categorías opcionales")}
                  </legend>
                  <label className="flex cursor-pointer items-center gap-2 py-1">
                    <input
                      type="checkbox"
                      checked={cookieConsent.categories.analytics}
                      onChange={(event) =>
                        updateCookieConsent({
                          categories: { ...cookieConsent.categories, analytics: event.target.checked },
                        })
                      }
                      className="rounded accent-indigo-600"
                    />
                    <span className="text-[10px] text-slate-600">{__("Analítica")}</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 py-1">
                    <input
                      type="checkbox"
                      checked={cookieConsent.categories.marketing}
                      onChange={(event) =>
                        updateCookieConsent({
                          categories: { ...cookieConsent.categories, marketing: event.target.checked },
                        })
                      }
                      className="rounded accent-indigo-600"
                    />
                    <span className="text-[10px] text-slate-600">{__("Marketing")}</span>
                  </label>
                </fieldset>

                <p className="vbe-help">
                  {__("Los scripts de terceros solo se bloquean si llevan type=\"text/plain\" y data-vb-consent=\"analytics\" o \"marketing\". El resto se ejecuta siempre. API pública: window.VelocityConsent.")}
                </p>
              </>
            )}
          </section>

          <section className="mt-5 space-y-3 rounded-xl border border-slate-200 p-3">
            <div>
              <h3 className="text-[11px] font-bold text-slate-800">{__("CSS global")}</h3>
              <p className="vbe-help">
                Se inyecta al final del CSS base en el editor y en el frontend. No incluyas etiquetas <code>&lt;style&gt;</code>.
              </p>
              <textarea
                value={globalCss}
                onChange={(event) => setGlobalCss(event.target.value)}
                disabled={!canEditCode}
                rows={8}
                spellCheck={false}
                className="mt-2 w-full resize-y rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-[11px] font-mono text-emerald-300 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                placeholder={`:root { --mi-token: #4f46e5; }\n.mi-clase { letter-spacing: .01em; }`}
              />
            </div>

            <div>
              <h3 className="text-[11px] font-bold text-slate-800">{__("JavaScript global en el head")}</h3>
              <p className="vbe-help">
                Se imprime dentro de una etiqueta <code>&lt;script&gt;</code> en el <code>&lt;head&gt;</code> del frontend. No incluyas las etiquetas script.
              </p>
              <textarea
                value={globalJsHead}
                onChange={(event) => setGlobalJsHead(event.target.value)}
                disabled={!canEditCode}
                rows={5}
                spellCheck={false}
                className="mt-2 w-full resize-y rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-[11px] font-mono text-amber-200 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                placeholder={`window.miConfig = { modo: "produccion" };`}
              />
            </div>

            <div>
              <h3 className="text-[11px] font-bold text-slate-800">JavaScript global antes de &lt;/body&gt;</h3>
              <p className="vbe-help">
                Ideal para scripts que necesitan el DOM. Solo los usuarios con permiso de edición de tema pueden modificarlo; el código se ejecuta en el frontend para todos los visitantes.
              </p>
              <textarea
                value={globalJsBody}
                onChange={(event) => setGlobalJsBody(event.target.value)}
                disabled={!canEditCode}
                rows={5}
                spellCheck={false}
                className="mt-2 w-full resize-y rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-[11px] font-mono text-amber-200 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                placeholder={`document.addEventListener("DOMContentLoaded", function () {\n  console.log("Listo");\n});`}
              />
            </div>
          </section>
        </fieldset>

        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-5 py-2.5">
          <span className="text-[10px] vbe-text-muted">
            {__("Este panel sustituye la configuración dispersa de identidad, tipografía, colores, breakpoints y CSS.")}
          </span>
          <button type="button" onClick={onClose} className="rounded-lg bg-slate-900 px-4 py-1.5 text-[11px] font-semibold text-white hover:bg-slate-800">
            {__("Listo")}
          </button>
        </div>
      </div>
    </div>
  );
}
