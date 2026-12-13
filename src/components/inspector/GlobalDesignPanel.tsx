import React, { useState } from "react";
import {
  Check,
  Globe,
  Image as ImageIcon,
  Palette,
  Plus,
  Ruler,
  Save,
  Sparkles,
  Trash2,
  Type,
  X,
} from "lucide-react";
import {
  DEFAULT_DESIGN_SYSTEM,
  useThemeStore,
  saveDesignSystemNow,
  type ThemeStyle,
} from "../../store/themeStore";
import { useWpMedia } from "../../hooks/useWpMedia";
import { __ } from "../../i18n";
import { confirmDialog } from "../../utils/dialogs";

type Tab = "colors" | "typography" | "tokens" | "theme" | "site";

const TABS: Array<{ id: Tab; label: string; icon: React.ElementType }> = [
  { id: "colors", label: "Colores", icon: Palette },
  { id: "typography", label: "Tipografia", icon: Type },
  { id: "tokens", label: "Tokens", icon: Ruler },
  { id: "theme", label: "Theme Style", icon: Sparkles },
  { id: "site", label: "Sitio", icon: Globe },
];

const WEIGHTS = ["300", "400", "500", "600", "700", "800", "900"];

function toHex(value: string): string {
  return /^#[0-9a-f]{3}$|^#[0-9a-f]{6}$/i.test(value) ? value : "#000000";
}

function fieldClass() {
  return "w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500";
}

function labelClass() {
  return "block text-[9px] font-bold uppercase tracking-wider text-slate-600";
}

function ColorTokenSelect({
  label,
  value,
  colors,
  onChange,
}: {
  label: string;
  value: string;
  colors: Array<{ key: string; label: string; value: string }>;
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-1">
      <label className={labelClass()}>{label}</label>
      <select value={value} onChange={(e) => onChange(e.target.value)} className={fieldClass()}>
        {colors.map((color) => (
          <option key={color.key} value={color.key}>
            {color.label}
          </option>
        ))}
        {!colors.some((color) => color.key === value) && value && (
          <option value={value}>{value}</option>
        )}
      </select>
    </div>
  );
}

export function GlobalDesignPanel({ onClose }: { onClose: () => void }) {
  const design = useThemeStore((state) => state.design);
  const setColor = useThemeStore((state) => state.setColor);
  const updateColor = useThemeStore((state) => state.updateColor);
  const addColor = useThemeStore((state) => state.addColor);
  const removeColor = useThemeStore((state) => state.removeColor);
  const addFontOption = useThemeStore((state) => state.addFontOption);
  const removeFontOption = useThemeStore((state) => state.removeFontOption);
  const setGlobalFont = useThemeStore((state) => state.setGlobalFont);
  const updateToken = useThemeStore((state) => state.updateToken);
  const addToken = useThemeStore((state) => state.addToken);
  const removeToken = useThemeStore((state) => state.removeToken);
  const updateBody = useThemeStore((state) => state.updateBody);
  const updateHeadings = useThemeStore((state) => state.updateHeadings);
  const updateHeadingSize = useThemeStore((state) => state.updateHeadingSize);
  const updateLinks = useThemeStore((state) => state.updateLinks);
  const updateButtons = useThemeStore((state) => state.updateButtons);
  const updateSite = useThemeStore((state) => state.updateSite);
  const resetTheme = useThemeStore((state) => state.resetTheme);

  const [tab, setTab] = useState<Tab>("colors");
  const [newFontLabel, setNewFontLabel] = useState("");
  const [newFontValue, setNewFontValue] = useState("");
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "error" | "local" | "denied">("idle");
  const isWP = typeof window !== "undefined" && !!(window as any).velocita_wp_config?.ajax_url;
  const canEdit = typeof window !== "undefined" && (window as any).velocita_wp_config?.design_system_can_edit !== false;

  const openLogo = useWpMedia((url, _alt, id) => {
    updateSite({ logoId: id || 0, logoUrl: url });
  });
  const openFavicon = useWpMedia((url, _alt, id) => {
    updateSite({ faviconId: id || 0, faviconUrl: url });
  });

  const saveDesign = async () => {
    if (!isWP) {
      setSaveStatus("local");
      return;
    }
    if (!canEdit) {
      setSaveStatus("denied");
      return;
    }
    setSaveStatus("saving");
    const ok = await saveDesignSystemNow();
    setSaveStatus(ok ? "saved" : "error");
  };

  const defaultColorKeys = new Set(DEFAULT_DESIGN_SYSTEM.colors.map((color) => color.key));
  const defaultTokenKeys = {
    spacing: new Set(DEFAULT_DESIGN_SYSTEM.spacing.map((token) => token.key)),
    radii: new Set(DEFAULT_DESIGN_SYSTEM.radii.map((token) => token.key)),
    shadows: new Set(DEFAULT_DESIGN_SYSTEM.shadows.map((token) => token.key)),
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/50 p-4 pt-14"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[82vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-5 py-3">
          <div className="flex items-center space-x-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-100 text-indigo-600">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-800">{__("Diseno global")}</h2>
              <p className="text-[10px] text-slate-500">{__("Design System, Theme Style y Site Settings")}</p>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            {isWP ? (
              <>
                <span className="text-[10px] text-slate-600">
                  {saveStatus === "saving"
                    ? "Guardando..."
                    : saveStatus === "saved"
                      ? "Guardado"
                      : saveStatus === "error"
                        ? "Error al guardar"
                        : saveStatus === "denied"
                          ? "Sin permiso"
                          : "Auto-guardado"}
                </span>
                <button
                  onClick={saveDesign}
                  disabled={!canEdit || saveStatus === "saving"}
                  className="flex items-center space-x-1 rounded-lg bg-slate-900 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-slate-800 disabled:opacity-40"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>{__("Guardar")}</span>
                </button>
              </>
            ) : (
              <span className="rounded-full bg-emerald-100 px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-emerald-700">
                {__("Guardado local")}
              </span>
            )}
            <button
              onClick={onClose}
              className="rounded p-1.5 text-slate-600 hover:bg-slate-200 hover:text-slate-600"
              title={__("Cerrar")}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {!canEdit && (
          <div className="border-b border-amber-200 bg-amber-50 px-5 py-2 text-[10px] text-amber-800">
            {__("Solo los usuarios con permiso de edicion de tema pueden guardar el diseno global.")}
          </div>
        )}

        <div className="flex border-b border-slate-100 bg-white px-3">
          {TABS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`flex items-center space-x-1 border-b-2 px-3 py-2 text-[10px] font-bold uppercase tracking-wider ${
                  active
                    ? "border-indigo-600 text-indigo-600"
                    : "border-transparent text-slate-600 hover:text-slate-600"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <fieldset disabled={!canEdit} className="flex-1 overflow-y-auto p-5">
          {tab === "colors" && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-bold text-slate-800">{__("Paleta global")}</h3>
                  <p className="text-[10px] text-slate-500">{__("Estos colores se usan con var(--velocita-...).")}</p>
                </div>
                <button
                  type="button"
                  onClick={() => addColor("#6366f1", "Nuevo color")}
                  className="flex items-center space-x-1 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-[10px] font-semibold text-white hover:bg-indigo-700"
                >
                  <Plus className="h-3 w-3" />
                  <span>{__("Color")}</span>
                </button>
              </div>
              <div className="space-y-1">
                {design.colors.map((color) => (
                  <div key={color.key} className="grid grid-cols-[32px_1fr_1fr_1.2fr_auto] items-center gap-2 rounded-lg border border-slate-100 px-2 py-1.5">
                    <input
                      type="color"
                      value={toHex(color.value)}
                      onChange={(e) => setColor(color.key, e.target.value)}
                      className="h-7 w-7 cursor-pointer rounded border border-slate-200 p-0"
                    />
                    <input
                      value={color.label}
                      onChange={(e) => updateColor(color.key, { label: e.target.value })}
                      className={fieldClass()}
                    />
                    <code className="truncate rounded bg-slate-100 px-2 py-1 text-[10px] text-slate-500">
                      var(--velocita-{color.key})
                    </code>
                    <input
                      value={color.value}
                      onChange={(e) => setColor(color.key, e.target.value)}
                      className={fieldClass()}
                    />
                    <button
                      type="button"
                      onClick={() => removeColor(color.key)}
                      disabled={defaultColorKeys.has(color.key)}
                      className="rounded p-1 text-slate-300 hover:bg-red-50 hover:text-red-500 disabled:cursor-not-allowed disabled:opacity-30"
                      title={defaultColorKeys.has(color.key) ? "Color base del sistema" : "Eliminar color"}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === "typography" && (
            <div className="space-y-5">
              <div>
                <h3 className="text-xs font-bold text-slate-800">{__("Fuentes globales")}</h3>
                <p className="text-[10px] text-slate-500">{__("Se aplican al cuerpo y a los titulos del Theme Style.")}</p>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className={labelClass()}>{__("Fuente del cuerpo")}</label>
                  <select
                    value={design.fonts.body}
                    onChange={(e) => setGlobalFont("body", e.target.value)}
                    className={fieldClass()}
                  >
                    {design.fontOptions.map((font) => (
                      <option key={font.key} value={font.key}>{font.label}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className={labelClass()}>{__("Fuente de titulos")}</label>
                  <select
                    value={design.fonts.heading}
                    onChange={(e) => setGlobalFont("heading", e.target.value)}
                    className={fieldClass()}
                  >
                    {design.fontOptions.map((font) => (
                      <option key={font.key} value={font.key}>{font.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="text-2xl font-extrabold text-slate-900" style={{ fontFamily: design.fontOptions.find((f) => f.key === design.fonts.heading)?.value }}>
                  {__("Titulo de ejemplo")}
                </div>
                <p className="mt-1 text-sm text-slate-600" style={{ fontFamily: design.fontOptions.find((f) => f.key === design.fonts.body)?.value }}>
                  {__("Texto de ejemplo para previsualizar la tipografia global.")}
                </p>
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-bold text-slate-800">{__("Fuentes disponibles")}</h3>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1.3fr_auto]">
                  <input
                    value={newFontLabel}
                    onChange={(e) => setNewFontLabel(e.target.value)}
                    placeholder={__("Nombre")}
                    className={fieldClass()}
                  />
                  <input
                    value={newFontValue}
                    onChange={(e) => setNewFontValue(e.target.value)}
                    placeholder={__("'MiFuente', sans-serif")}
                    className={fieldClass()}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newFontLabel.trim() || !newFontValue.trim()) return;
                      addFontOption(newFontLabel.trim(), newFontValue.trim());
                      setNewFontLabel("");
                      setNewFontValue("");
                    }}
                    className="rounded-lg bg-indigo-600 px-3 py-1.5 text-[10px] font-semibold text-white hover:bg-indigo-700"
                  >
                    {__("Agregar")}
                  </button>
                </div>
                <div className="space-y-1">
                  {design.fontOptions.map((font) => (
                    <div key={font.key} className="flex items-center justify-between rounded-lg border border-slate-100 px-2 py-1.5">
                      <div className="min-w-0">
                        <div className="text-[11px] font-semibold text-slate-700">{font.label}</div>
                        <div className="truncate text-[10px] text-slate-600">{font.value}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFontOption(font.key)}
                        disabled={font.key === design.fonts.body || font.key === design.fonts.heading || font.key === "system"}
                        className="rounded p-1 text-slate-300 hover:bg-red-50 hover:text-red-500 disabled:opacity-30"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === "tokens" && (
            <div className="space-y-6">
              {([
                ["spacing", "Espaciado", "1rem"],
                ["radii", "Radios", "0.5rem"],
                ["shadows", "Sombras", "0 8px 24px rgba(15,23,42,0.08)"],
              ] as const).map(([group, title, defaultValue]) => (
                <div key={group} className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-xs font-bold text-slate-800">{title}</h3>
                      <p className="text-[10px] text-slate-500">
                        Variables <code>--velocita-{group === "radii" ? "radius" : group === "shadows" ? "shadow" : "space"}-*</code>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => addToken(group, "Nuevo", defaultValue)}
                      className="flex items-center space-x-1 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-[10px] font-semibold text-white hover:bg-indigo-700"
                    >
                      <Plus className="h-3 w-3" />
                      <span>{__("Agregar")}</span>
                    </button>
                  </div>
                  <div className="space-y-1">
                    {design[group].map((token) => (
                      <div key={token.key} className="grid grid-cols-[1fr_1.4fr_auto] items-center gap-2 rounded-lg border border-slate-100 px-2 py-1.5">
                        <input
                          value={token.label}
                          onChange={(e) => updateToken(group, token.key, { label: e.target.value })}
                          className={fieldClass()}
                        />
                        <input
                          value={token.value}
                          onChange={(e) => updateToken(group, token.key, { value: e.target.value })}
                          className={fieldClass()}
                        />
                        <button
                          type="button"
                          onClick={() => removeToken(group, token.key)}
                          disabled={defaultTokenKeys[group].has(token.key)}
                          className="rounded p-1 text-slate-300 hover:bg-red-50 hover:text-red-500 disabled:cursor-not-allowed disabled:opacity-30"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === "theme" && (
            <div className="space-y-6">
              <section className="space-y-3">
                <h3 className="text-xs font-bold text-slate-800">{__("Cuerpo")}</h3>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className={labelClass()}>{__("Tamano")}</label>
                    <input value={design.themeStyle.body.fontSize} onChange={(e) => updateBody({ fontSize: e.target.value })} className={fieldClass()} />
                  </div>
                  <div className="space-y-1">
                    <label className={labelClass()}>{__("Altura de linea")}</label>
                    <input value={design.themeStyle.body.lineHeight} onChange={(e) => updateBody({ lineHeight: e.target.value })} className={fieldClass()} />
                  </div>
                  <ColorTokenSelect label={__("Color de texto")} value={design.themeStyle.body.colorToken} colors={design.colors} onChange={(value) => updateBody({ colorToken: value })} />
                  <ColorTokenSelect label={__("Fondo")} value={design.themeStyle.body.backgroundColorToken} colors={design.colors} onChange={(value) => updateBody({ backgroundColorToken: value })} />
                </div>
              </section>

              <section className="space-y-3 border-t border-slate-100 pt-4">
                <h3 className="text-xs font-bold text-slate-800">{__("Titulos H1-H6")}</h3>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className={labelClass()}>{__("Peso")}</label>
                    <select value={design.themeStyle.headings.fontWeight} onChange={(e) => updateHeadings({ fontWeight: e.target.value })} className={fieldClass()}>
                      {WEIGHTS.map((weight) => <option key={weight} value={weight}>{weight}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className={labelClass()}>{__("Altura de linea")}</label>
                    <input value={design.themeStyle.headings.lineHeight} onChange={(e) => updateHeadings({ lineHeight: e.target.value })} className={fieldClass()} />
                  </div>
                  <ColorTokenSelect label={__("Color")} value={design.themeStyle.headings.colorToken} colors={design.colors} onChange={(value) => updateHeadings({ colorToken: value })} />
                  <div className="space-y-1">
                    <label className={labelClass()}>{__("Letter spacing")}</label>
                    <input value={design.themeStyle.headings.letterSpacing} onChange={(e) => updateHeadings({ letterSpacing: e.target.value })} className={fieldClass()} />
                  </div>
                  <div className="space-y-1">
                    <label className={labelClass()}>{__("Transformacion")}</label>
                    <select value={design.themeStyle.headings.textTransform} onChange={(e) => updateHeadings({ textTransform: e.target.value as ThemeStyle["headings"]["textTransform"] })} className={fieldClass()}>
                      <option value="none">{__("Ninguna")}</option>
                      <option value="uppercase">{__("Mayusculas")}</option>
                      <option value="lowercase">{__("Minusculas")}</option>
                      <option value="capitalize">{__("Capitalizar")}</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(["h1", "h2", "h3", "h4", "h5", "h6"] as const).map((tag) => (
                    <div key={tag} className="space-y-1">
                      <label className={labelClass()}>{tag.toUpperCase()}</label>
                      <input value={design.themeStyle.headings.sizes[tag]} onChange={(e) => updateHeadingSize(tag, e.target.value)} className={fieldClass()} />
                    </div>
                  ))}
                </div>
              </section>

              <section className="space-y-3 border-t border-slate-100 pt-4">
                <h3 className="text-xs font-bold text-slate-800">{__("Enlaces")}</h3>
                <div className="grid grid-cols-2 gap-3">
                  <ColorTokenSelect label={__("Color")} value={design.themeStyle.links.colorToken} colors={design.colors} onChange={(value) => updateLinks({ colorToken: value })} />
                  <ColorTokenSelect label={__("Color hover")} value={design.themeStyle.links.hoverColorToken} colors={design.colors} onChange={(value) => updateLinks({ hoverColorToken: value })} />
                  <div className="space-y-1">
                    <label className={labelClass()}>{__("Decoracion")}</label>
                    <select value={design.themeStyle.links.textDecoration} onChange={(e) => updateLinks({ textDecoration: e.target.value as ThemeStyle["links"]["textDecoration"] })} className={fieldClass()}>
                      <option value="none">{__("Ninguna")}</option>
                      <option value="underline">{__("Subrayado")}</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className={labelClass()}>{__("Peso")}</label>
                    <select value={design.themeStyle.links.fontWeight} onChange={(e) => updateLinks({ fontWeight: e.target.value })} className={fieldClass()}>
                      {WEIGHTS.map((weight) => <option key={weight} value={weight}>{weight}</option>)}
                    </select>
                  </div>
                </div>
              </section>

              <section className="space-y-3 border-t border-slate-100 pt-4">
                <h3 className="text-xs font-bold text-slate-800">{__("Botones")}</h3>
                <div className="grid grid-cols-2 gap-3">
                  <ColorTokenSelect label={__("Fondo")} value={design.themeStyle.buttons.backgroundColorToken} colors={design.colors} onChange={(value) => updateButtons({ backgroundColorToken: value })} />
                  <ColorTokenSelect label={__("Texto")} value={design.themeStyle.buttons.textColorToken} colors={design.colors} onChange={(value) => updateButtons({ textColorToken: value })} />
                  <ColorTokenSelect label={__("Fondo hover")} value={design.themeStyle.buttons.hoverBackgroundColorToken} colors={design.colors} onChange={(value) => updateButtons({ hoverBackgroundColorToken: value })} />
                  <ColorTokenSelect label={__("Texto hover")} value={design.themeStyle.buttons.hoverTextColorToken} colors={design.colors} onChange={(value) => updateButtons({ hoverTextColorToken: value })} />
                  <div className="space-y-1">
                    <label className={labelClass()}>{__("Tamano de fuente")}</label>
                    <input value={design.themeStyle.buttons.fontSize} onChange={(e) => updateButtons({ fontSize: e.target.value })} className={fieldClass()} />
                  </div>
                  <div className="space-y-1">
                    <label className={labelClass()}>{__("Peso")}</label>
                    <select value={design.themeStyle.buttons.fontWeight} onChange={(e) => updateButtons({ fontWeight: e.target.value })} className={fieldClass()}>
                      {WEIGHTS.map((weight) => <option key={weight} value={weight}>{weight}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className={labelClass()}>{__("Padding horizontal")}</label>
                    <input value={design.themeStyle.buttons.paddingX} onChange={(e) => updateButtons({ paddingX: e.target.value })} className={fieldClass()} />
                  </div>
                  <div className="space-y-1">
                    <label className={labelClass()}>{__("Padding vertical")}</label>
                    <input value={design.themeStyle.buttons.paddingY} onChange={(e) => updateButtons({ paddingY: e.target.value })} className={fieldClass()} />
                  </div>
                  <div className="space-y-1">
                    <label className={labelClass()}>{__("Radio")}</label>
                    <select value={design.themeStyle.buttons.borderRadiusToken} onChange={(e) => updateButtons({ borderRadiusToken: e.target.value })} className={fieldClass()}>
                      {design.radii.map((radius) => <option key={radius.key} value={radius.key}>{radius.label}</option>)}
                    </select>
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <button
                    type="button"
                    className="rounded-lg px-4 py-2 text-xs font-semibold"
                    style={{
                      backgroundColor: `var(--velocita-${design.themeStyle.buttons.backgroundColorToken})`,
                      color: `var(--velocita-${design.themeStyle.buttons.textColorToken})`,
                      borderRadius: `var(--velocita-radius-${design.themeStyle.buttons.borderRadiusToken})`,
                    }}
                  >
                    {__("Boton de ejemplo")}
                  </button>
                </div>
              </section>
            </div>
          )}

          {tab === "site" && (
            <div className="space-y-5">
              <div>
                <h3 className="text-xs font-bold text-slate-800">{__("Site Settings")}</h3>
                <p className="text-[10px] text-slate-500">{__("Logo, favicon y ancho global del contenido.")}</p>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-2 rounded-xl border border-slate-200 p-3">
                  <label className={labelClass()}>{__("Logo del sitio")}</label>
                  {design.site.logoUrl ? (
                    <div className="flex items-center space-x-2">
                      <img src={design.site.logoUrl} alt="" className="h-10 w-24 rounded border border-slate-200 object-contain" />
                      <button type="button" onClick={() => updateSite({ logoId: 0, logoUrl: "" })} className="rounded p-1 text-slate-600 hover:text-red-500">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <button type="button" onClick={openLogo} className="flex w-full items-center justify-center space-x-1 rounded-lg border border-dashed border-slate-300 py-4 text-[10px] text-slate-500 hover:border-indigo-300">
                      <ImageIcon className="h-4 w-4" /> Seleccionar logo
                    </button>
                  )}
                  {design.site.logoUrl && (
                    <button type="button" onClick={openLogo} className="text-[10px] font-semibold text-indigo-600">{__("Cambiar logo")}</button>
                  )}
                </div>
                <div className="space-y-2 rounded-xl border border-slate-200 p-3">
                  <label className={labelClass()}>{__("Favicon")}</label>
                  {design.site.faviconUrl ? (
                    <div className="flex items-center space-x-2">
                      <img src={design.site.faviconUrl} alt="" className="h-10 w-10 rounded border border-slate-200 object-contain" />
                      <button type="button" onClick={() => updateSite({ faviconId: 0, faviconUrl: "" })} className="rounded p-1 text-slate-600 hover:text-red-500">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <button type="button" onClick={openFavicon} className="flex w-full items-center justify-center space-x-1 rounded-lg border border-dashed border-slate-300 py-4 text-[10px] text-slate-500 hover:border-indigo-300">
                      <ImageIcon className="h-4 w-4" /> Seleccionar favicon
                    </button>
                  )}
                  {design.site.faviconUrl && (
                    <button type="button" onClick={openFavicon} className="text-[10px] font-semibold text-indigo-600">{__("Cambiar favicon")}</button>
                  )}
                </div>
              </div>
              <div className="space-y-1">
                <label className={labelClass()}>{__("Ancho de contenido")}</label>
                <input value={design.site.contentWidth} onChange={(e) => updateSite({ contentWidth: e.target.value })} className={fieldClass()} placeholder="1200px" />
                <p className="text-[10px] text-slate-600">Se aplica a las secciones nuevas mediante `var(--velocita-content-width)`.</p>
              </div>
            </div>
          )}
        </fieldset>

        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-5 py-2.5">
          <button
            type="button"
            onClick={() => {
              void confirmDialog({
                title: __("Restablecer diseño"),
                message: __("¿Restablecer todo el diseño global a los valores por defecto?"),
                confirmLabel: __("Restablecer"),
                danger: true,
              }).then((confirmed) => {
                if (confirmed) resetTheme();
              });
            }}
            className="text-[10px] font-medium text-slate-600 hover:text-red-500"
          >
            {__("Restablecer diseno")}
          </button>
          <button onClick={onClose} className="rounded-lg bg-slate-900 px-4 py-1.5 text-[11px] font-semibold text-white hover:bg-slate-800">
            {__("Listo")}
          </button>
        </div>
      </div>
    </div>
  );
}
