import React from "react";
import { Image as ImageIcon, Link2, Minus, Play, Sparkles, Trash2, Upload, Wand2 } from "lucide-react";
import type { ElementStyle } from "../../types";
import { useWpMedia } from "../../hooks/useWpMedia";
import ColorPicker from "./ColorPicker";
import { PanelBlock as Block, SizeField, fieldClass, labelClass } from "./panelControls";
import { __ } from "../../i18n";

interface Props {
  style: ElementStyle;
  updateStyle: (patch: Partial<ElementStyle>) => void;
}

export function SectionPanel({ style: s, updateStyle }: Props) {
  const openBackgroundImage = useWpMedia(
    (url) => updateStyle({ backgroundImage: url }),
    { title: "Imagen de fondo de la sección", button: "Usar como fondo" },
  );
  const openVideo = useWpMedia(
    (url) => updateStyle({ backgroundVideo: url }),
    { type: "video", title: "Video de fondo", button: "Usar video", accept: "video/*" },
  );
  const openVideoFallback = useWpMedia(
    (url) => updateStyle({ backgroundVideoFallback: url }),
    { title: "Imagen de respaldo del video", button: "Usar imagen" },
  );

  const layout =
    s.columnsLayout && s.columnsLayout !== "1-col" ? "grid" : "flex";
  const direction = s.flexDirection || "column";
  const isRow = direction === "row" || direction === "row-reverse";

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-indigo-100 bg-indigo-50/70 p-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-indigo-600" />
          <h3 className="text-[11px] font-bold text-slate-800">{__("Sección")}</h3>
        </div>
        <p className="mt-1 text-[9px] leading-relaxed text-slate-500">
          {__("Controla la estructura, el ancho, el fondo y los detalles visuales de la sección.")}
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() =>
              updateStyle({
                minHeight: "100vh",
                flexDirection: "column",
                justifyContent: "center",
                alignItems: "center",
              })
            }
            className="rounded-lg border border-indigo-200 bg-white px-2 py-1 text-[9px] font-semibold text-indigo-700 hover:bg-indigo-100"
          >
            {__("Pantalla completa")}
          </button>
          <button
            type="button"
            onClick={() =>
              updateStyle({
                contentWidth: "boxed",
                maxWidth: "1200px",
                marginLeft: "auto",
                marginRight: "auto",
              })
            }
            className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[9px] font-semibold text-slate-600 hover:bg-slate-50"
          >
            {__("Contenido centrado")}
          </button>
          <button
            type="button"
            onClick={() => updateStyle({ columnsLayout: "2-col", gap: "24px" })}
            className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[9px] font-semibold text-slate-600 hover:bg-slate-50"
          >
            2 columnas
          </button>
        </div>
      </div>

      <Block title={__("Layout")} icon={Wand2}>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className={labelClass}>{__("Estructura")}</label>
            <select
              value={layout}
              onChange={(event) =>
                updateStyle({
                  columnsLayout:
                    event.target.value === "grid" ? "2-col" : "1-col",
                })
              }
              aria-label={__("Estructura")}
              className={fieldClass}
            >
              <option value="flex">{__("Flexbox")}</option>
              <option value="grid">{__("Grid")}</option>
            </select>
          </div>
          <div>
            <label className={labelClass}>{__("Ancho")}</label>
            <select
              value={s.contentWidth === "full_width" ? "full" : "boxed"}
              onChange={(event) =>
                updateStyle({
                  contentWidth:
                    event.target.value === "full" ? "full_width" : "boxed",
                })
              }
              aria-label={__("Ancho")}
              className={fieldClass}
            >
              <option value="boxed">{__("Caja")}</option>
              <option value="full">{__("Ancho completo")}</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <SizeField
            label={__("Ancho máximo")}
            value={s.maxWidth || "1200px"}
            units={["px", "%", "vw"]}
            onChange={(value) => updateStyle({ maxWidth: value })}
          />
          <SizeField
            label={__("Altura mínima")}
            value={s.minHeight || "0px"}
            units={["px", "vh", "rem", "%"]}
            onChange={(value) => updateStyle({ minHeight: value })}
          />
        </div>

        {layout === "grid" ? (
          <>
            <div>
              <label className={labelClass}>{__("Columnas")}</label>
              <select
                value={s.columnsLayout || "2-col"}
                onChange={(event) =>
                  updateStyle({ columnsLayout: event.target.value as ElementStyle["columnsLayout"] })
                }
                aria-label={__("Columnas")}
                className={fieldClass}
              >
                <option value="2-col">2 columnas</option>
                <option value="3-col">3 columnas</option>
                <option value="4-col">4 columnas</option>
                <option value="sidebar-left">{__("Sidebar izquierda")}</option>
                <option value="sidebar-right">{__("Sidebar derecha")}</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <SizeField
                label={__("Gap")}
                value={s.gap || "24px"}
                units={["px", "rem", "em"]}
                onChange={(value) => updateStyle({ gap: value })}
              />
              <div>
                <label className={labelClass}>{__("Alinear ítems")}</label>
                <select
                  value={s.alignItems || "stretch"}
                  onChange={(event) => updateStyle({ alignItems: event.target.value })}
                  aria-label={__("Alinear ítems")}
                  className={fieldClass}
                >
                  <option value="stretch">{__("Estirar")}</option>
                  <option value="flex-start">{__("Inicio")}</option>
                  <option value="center">{__("Centro")}</option>
                  <option value="flex-end">{__("Fin")}</option>
                </select>
              </div>
            </div>
          </>
        ) : (
          <>
            <div>
              <label className={labelClass}>{__("Dirección")}</label>
              <div role="group" aria-label={__("Dirección")} className="grid grid-cols-4 gap-1">
                {[
                  ["column", "↓", "Vertical"],
                  ["row", "→", "Horizontal"],
                  ["column-reverse", "↑", "Vertical inverso"],
                  ["row-reverse", "←", "Horizontal inverso"],
                ].map(([value, symbol, text]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => updateStyle({ flexDirection: value })}
                    aria-label={text}
                    aria-pressed={direction === value}
                    className={`rounded-lg border py-1.5 text-[11px] font-bold ${
                      direction === value
                        ? "border-indigo-400 bg-indigo-50 text-indigo-700"
                        : "border-slate-200 bg-white text-slate-500 hover:border-indigo-200"
                    }`}
                    title={text}
                  >
                    {symbol}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className={labelClass}>{__("Justificar")}</label>
                <select
                  value={s.justifyContent || "flex-start"}
                  onChange={(event) => updateStyle({ justifyContent: event.target.value })}
                  aria-label={__("Justificar")}
                  className={fieldClass}
                >
                  <option value="flex-start">{__("Inicio")}</option>
                  <option value="center">{__("Centro")}</option>
                  <option value="flex-end">{__("Fin")}</option>
                  <option value="space-between">{__("Entre")}</option>
                  <option value="space-around">{__("Alrededor")}</option>
                  <option value="space-evenly">{__("Uniforme")}</option>
                </select>
              </div>
              <div>
                <label className={labelClass}>{__("Alinear ítems")}</label>
                <select
                  value={s.alignItems || "stretch"}
                  onChange={(event) => updateStyle({ alignItems: event.target.value })}
                  aria-label={__("Alinear ítems")}
                  className={fieldClass}
                >
                  <option value="stretch">{__("Estirar")}</option>
                  <option value="flex-start">{__("Inicio")}</option>
                  <option value="center">{__("Centro")}</option>
                  <option value="flex-end">{__("Fin")}</option>
                  <option value="baseline">{__("Base")}</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className={labelClass}>{__("Alinear contenido")}</label>
                <select
                  value={s.alignContent || "normal"}
                  onChange={(event) => updateStyle({ alignContent: event.target.value })}
                  aria-label={__("Alinear contenido")}
                  className={fieldClass}
                >
                  <option value="normal">{__("Normal")}</option>
                  <option value="flex-start">{__("Inicio")}</option>
                  <option value="center">{__("Centro")}</option>
                  <option value="flex-end">{__("Fin")}</option>
                  <option value="space-between">{__("Entre")}</option>
                  <option value="space-around">{__("Alrededor")}</option>
                  <option value="stretch">{__("Estirar")}</option>
                </select>
              </div>
              <div>
                <label className={labelClass}>{__("Wrap")}</label>
                <select
                  value={s.flexWrap || "nowrap"}
                  onChange={(event) => updateStyle({ flexWrap: event.target.value })}
                  aria-label={__("Wrap")}
                  className={fieldClass}
                >
                  <option value="nowrap">{__("No wrap")}</option>
                  <option value="wrap">{__("Wrap")}</option>
                  <option value="wrap-reverse">{__("Wrap reverse")}</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <SizeField
                label={__("Gap")}
                value={s.gap || "24px"}
                units={["px", "rem", "em"]}
                onChange={(value) => updateStyle({ gap: value })}
              />
              <div>
                <label className={labelClass}>{__("Flujo")}</label>
                <select
                  value={isRow ? "row" : "column"}
                  onChange={(event) => updateStyle({ flexDirection: event.target.value })}
                  aria-label={__("Flujo")}
                  className={fieldClass}
                >
                  <option value="column">{__("Vertical")}</option>
                  <option value="row">{__("Horizontal")}</option>
                </select>
              </div>
            </div>
          </>
        )}
      </Block>

      <Block title={__("Fondo")} icon={ImageIcon}>
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <input
              value={s.backgroundImage || ""}
              onChange={(event) => updateStyle({ backgroundImage: event.target.value })}
              aria-label={__("Imagen de fondo")}
              placeholder="https://… o linear-gradient(...)"
              className={`${fieldClass} min-w-0 font-mono`}
            />
            <button
              type="button"
              onClick={openBackgroundImage}
              className="shrink-0 rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 hover:border-indigo-300 hover:text-indigo-600"
              title={__("Elegir imagen de fondo")}
            >
              <Upload className="h-3.5 w-3.5" />
            </button>
            {s.backgroundImage && (
              <button
                type="button"
                onClick={() => updateStyle({ backgroundImage: undefined })}
                className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-500"
                title={__("Quitar fondo")}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          {s.backgroundImage && (
            <div
              className="h-20 rounded-lg border border-slate-200 bg-slate-50 bg-cover bg-center"
              style={{
                backgroundImage: s.backgroundImage.startsWith("linear-gradient") || s.backgroundImage.startsWith("radial-gradient") || s.backgroundImage.startsWith("conic-gradient")
                  ? s.backgroundImage
                  : `url(${s.backgroundImage})`,
              }}
            />
          )}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className={labelClass}>{__("Posición")}</label>
              <select value={s.backgroundPosition || "center"} onChange={(event) => updateStyle({ backgroundPosition: event.target.value })} aria-label={__("Posición")} className={fieldClass}>
                <option value="center">{__("Centro")}</option>
                <option value="top">{__("Arriba")}</option>
                <option value="bottom">{__("Abajo")}</option>
                <option value="left">{__("Izquierda")}</option>
                <option value="right">{__("Derecha")}</option>
                <option value="top left">{__("Arriba izquierda")}</option>
                <option value="top right">{__("Arriba derecha")}</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>{__("Tamaño")}</label>
              <select value={s.backgroundSize || "cover"} onChange={(event) => updateStyle({ backgroundSize: event.target.value })} aria-label={__("Tamaño")} className={fieldClass}>
                <option value="cover">{__("Cubrir")}</option>
                <option value="contain">{__("Contener")}</option>
                <option value="auto">{__("Auto")}</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>{__("Repetición")}</label>
              <select value={s.backgroundRepeat || "no-repeat"} onChange={(event) => updateStyle({ backgroundRepeat: event.target.value })} aria-label={__("Repetición")} className={fieldClass}>
                <option value="no-repeat">{__("No repetir")}</option>
                <option value="repeat">{__("Repetir")}</option>
                <option value="repeat-x">{__("Horizontal")}</option>
                <option value="repeat-y">{__("Vertical")}</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>{__("Fijación")}</label>
              <select value={s.backgroundAttachment || "scroll"} onChange={(event) => updateStyle({ backgroundAttachment: event.target.value })} aria-label={__("Fijación")} className={fieldClass}>
                <option value="scroll">{__("Normal")}</option>
                <option value="fixed">{__("Fija")}</option>
              </select>
            </div>
          </div>
          <ColorPicker
            label={__("Overlay")}
            value={s.backgroundOverlay || "transparent"}
            onChange={(value) => updateStyle({ backgroundOverlay: value })}
          />
        </div>
      </Block>

      <Block title={__("Video de fondo")} icon={Play}>
        <div className="flex items-center gap-2">
          <input
            value={s.backgroundVideo || ""}
            onChange={(event) => updateStyle({ backgroundVideo: event.target.value })}
            aria-label={__("Video de fondo")}
            placeholder="https://…/video.mp4"
            className={`${fieldClass} min-w-0 font-mono`}
          />
          <button
            type="button"
            onClick={openVideo}
            className="shrink-0 rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 hover:border-indigo-300 hover:text-indigo-600"
            title={__("Elegir video")}
          >
            <Upload className="h-3.5 w-3.5" />
          </button>
          {s.backgroundVideo && (
            <button
              type="button"
              onClick={() => updateStyle({ backgroundVideo: undefined })}
              className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-500"
              title={__("Quitar video")}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <div className="flex items-center gap-2">
          <input
            value={s.backgroundVideoFallback || ""}
            onChange={(event) => updateStyle({ backgroundVideoFallback: event.target.value })}
            aria-label={__("Imagen de respaldo del video")}
            placeholder={__("Imagen de respaldo (opcional)")}
            className={`${fieldClass} min-w-0 font-mono`}
          />
          <button
            type="button"
            onClick={openVideoFallback}
            className="shrink-0 rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 hover:border-indigo-300 hover:text-indigo-600"
            title={__("Elegir imagen de respaldo")}
          >
            <Upload className="h-3.5 w-3.5" />
          </button>
        </div>
      </Block>

      <Block title={__("Divisores de forma")} icon={Minus}>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className={labelClass}>{__("Arriba")}</label>
            <select value={s.shapeDividerTop || "none"} onChange={(event) => updateStyle({ shapeDividerTop: event.target.value as ElementStyle["shapeDividerTop"] })} aria-label={__("Divisor superior")} className={fieldClass}>
              <option value="none">{__("Ninguno")}</option>
              <option value="wave">{__("Ola")}</option>
              <option value="triangle">{__("Triángulo")}</option>
              <option value="curve">{__("Curva")}</option>
              <option value="tilt">{__("Inclinado")}</option>
              <option value="arrow">{__("Flecha")}</option>
            </select>
          </div>
          <div>
            <label className={labelClass}>{__("Abajo")}</label>
            <select value={s.shapeDividerBottom || "none"} onChange={(event) => updateStyle({ shapeDividerBottom: event.target.value as ElementStyle["shapeDividerBottom"] })} aria-label={__("Divisor inferior")} className={fieldClass}>
              <option value="none">{__("Ninguno")}</option>
              <option value="wave">{__("Ola")}</option>
              <option value="triangle">{__("Triángulo")}</option>
              <option value="curve">{__("Curva")}</option>
              <option value="tilt">{__("Inclinado")}</option>
              <option value="arrow">{__("Flecha")}</option>
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <ColorPicker
            label={__("Color")}
            value={s.shapeDividerColor || s.backgroundColor || "#ffffff"}
            onChange={(value) => updateStyle({ shapeDividerColor: value })}
          />
          <SizeField
            label={__("Altura")}
            value={s.shapeDividerHeight || "60px"}
            units={["px", "rem"]}
            onChange={(value) => updateStyle({ shapeDividerHeight: value })}
          />
        </div>
      </Block>

      <Block title={__("Enlace de sección")} icon={Link2}>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_100px]">
          <input
            value={s.sectionLink || ""}
            onChange={(event) => updateStyle({ sectionLink: event.target.value })}
            aria-label={__("Enlace de sección")}
            aria-describedby="vb-section-link-help"
            placeholder="https://… o #ancla"
            className={fieldClass}
          />
          <select
            value={s.sectionLinkTarget || "_self"}
            onChange={(event) => updateStyle({ sectionLinkTarget: event.target.value as "_self" | "_blank" })}
            aria-label={__("Destino del enlace de sección")}
            className={fieldClass}
          >
            <option value="_self">{__("Misma pestaña")}</option>
            <option value="_blank">{__("Nueva pestaña")}</option>
          </select>
        </div>
        <p id="vb-section-link-help" className="text-[8px] leading-relaxed text-slate-600">
          {__("Convierte toda la sección en un enlace sin afectar a los widgets internos.")}
        </p>
      </Block>
    </div>
  );
}
