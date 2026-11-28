import React from "react";
import { Image as ImageIcon, Link2, Minus, Play, Sparkles, Trash2, Upload, Wand2 } from "lucide-react";
import type { ElementStyle } from "../../types";
import { useWpMedia } from "../../hooks/useWpMedia";
import ColorPicker from "./ColorPicker";
import { PanelBlock as Block, SizeField, fieldClass, labelClass } from "./panelControls";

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
          <h3 className="text-[11px] font-bold text-slate-800">Sección</h3>
        </div>
        <p className="mt-1 text-[9px] leading-relaxed text-slate-500">
          Controla la estructura, el ancho, el fondo y los detalles visuales de la sección.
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
            Pantalla completa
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
            Contenido centrado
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

      <Block title="Layout" icon={Wand2}>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className={labelClass}>Estructura</label>
            <select
              value={layout}
              onChange={(event) =>
                updateStyle({
                  columnsLayout:
                    event.target.value === "grid" ? "2-col" : "1-col",
                })
              }
              className={fieldClass}
            >
              <option value="flex">Flexbox</option>
              <option value="grid">Grid</option>
            </select>
          </div>
          <div>
            <label className={labelClass}>Ancho</label>
            <select
              value={s.contentWidth === "full_width" ? "full" : "boxed"}
              onChange={(event) =>
                updateStyle({
                  contentWidth:
                    event.target.value === "full" ? "full_width" : "boxed",
                })
              }
              className={fieldClass}
            >
              <option value="boxed">Caja</option>
              <option value="full">Ancho completo</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <SizeField
            label="Ancho máximo"
            value={s.maxWidth || "1200px"}
            units={["px", "%", "vw"]}
            onChange={(value) => updateStyle({ maxWidth: value })}
          />
          <SizeField
            label="Altura mínima"
            value={s.minHeight || "0px"}
            units={["px", "vh", "rem", "%"]}
            onChange={(value) => updateStyle({ minHeight: value })}
          />
        </div>

        {layout === "grid" ? (
          <>
            <div>
              <label className={labelClass}>Columnas</label>
              <select
                value={s.columnsLayout || "2-col"}
                onChange={(event) =>
                  updateStyle({ columnsLayout: event.target.value as ElementStyle["columnsLayout"] })
                }
                className={fieldClass}
              >
                <option value="2-col">2 columnas</option>
                <option value="3-col">3 columnas</option>
                <option value="4-col">4 columnas</option>
                <option value="sidebar-left">Sidebar izquierda</option>
                <option value="sidebar-right">Sidebar derecha</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <SizeField
                label="Gap"
                value={s.gap || "24px"}
                units={["px", "rem", "em"]}
                onChange={(value) => updateStyle({ gap: value })}
              />
              <div>
                <label className={labelClass}>Alinear ítems</label>
                <select
                  value={s.alignItems || "stretch"}
                  onChange={(event) => updateStyle({ alignItems: event.target.value })}
                  className={fieldClass}
                >
                  <option value="stretch">Estirar</option>
                  <option value="flex-start">Inicio</option>
                  <option value="center">Centro</option>
                  <option value="flex-end">Fin</option>
                </select>
              </div>
            </div>
          </>
        ) : (
          <>
            <div>
              <label className={labelClass}>Dirección</label>
              <div className="grid grid-cols-4 gap-1">
                {[
                  ["column", "↓"],
                  ["row", "→"],
                  ["column-reverse", "↑"],
                  ["row-reverse", "←"],
                ].map(([value, symbol]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => updateStyle({ flexDirection: value })}
                    className={`rounded-lg border py-1.5 text-[11px] font-bold ${
                      direction === value
                        ? "border-indigo-400 bg-indigo-50 text-indigo-700"
                        : "border-slate-200 bg-white text-slate-500 hover:border-indigo-200"
                    }`}
                    title={value}
                  >
                    {symbol}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className={labelClass}>Justificar</label>
                <select
                  value={s.justifyContent || "flex-start"}
                  onChange={(event) => updateStyle({ justifyContent: event.target.value })}
                  className={fieldClass}
                >
                  <option value="flex-start">Inicio</option>
                  <option value="center">Centro</option>
                  <option value="flex-end">Fin</option>
                  <option value="space-between">Entre</option>
                  <option value="space-around">Alrededor</option>
                  <option value="space-evenly">Uniforme</option>
                </select>
              </div>
              <div>
                <label className={labelClass}>Alinear ítems</label>
                <select
                  value={s.alignItems || "stretch"}
                  onChange={(event) => updateStyle({ alignItems: event.target.value })}
                  className={fieldClass}
                >
                  <option value="stretch">Estirar</option>
                  <option value="flex-start">Inicio</option>
                  <option value="center">Centro</option>
                  <option value="flex-end">Fin</option>
                  <option value="baseline">Base</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className={labelClass}>Alinear contenido</label>
                <select
                  value={s.alignContent || "normal"}
                  onChange={(event) => updateStyle({ alignContent: event.target.value })}
                  className={fieldClass}
                >
                  <option value="normal">Normal</option>
                  <option value="flex-start">Inicio</option>
                  <option value="center">Centro</option>
                  <option value="flex-end">Fin</option>
                  <option value="space-between">Entre</option>
                  <option value="space-around">Alrededor</option>
                  <option value="stretch">Estirar</option>
                </select>
              </div>
              <div>
                <label className={labelClass}>Wrap</label>
                <select
                  value={s.flexWrap || "nowrap"}
                  onChange={(event) => updateStyle({ flexWrap: event.target.value })}
                  className={fieldClass}
                >
                  <option value="nowrap">No wrap</option>
                  <option value="wrap">Wrap</option>
                  <option value="wrap-reverse">Wrap reverse</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <SizeField
                label="Gap"
                value={s.gap || "24px"}
                units={["px", "rem", "em"]}
                onChange={(value) => updateStyle({ gap: value })}
              />
              <div>
                <label className={labelClass}>Flujo</label>
                <select
                  value={isRow ? "row" : "column"}
                  onChange={(event) => updateStyle({ flexDirection: event.target.value })}
                  className={fieldClass}
                >
                  <option value="column">Vertical</option>
                  <option value="row">Horizontal</option>
                </select>
              </div>
            </div>
          </>
        )}
      </Block>

      <Block title="Fondo" icon={ImageIcon}>
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <input
              value={s.backgroundImage || ""}
              onChange={(event) => updateStyle({ backgroundImage: event.target.value })}
              placeholder="https://… o linear-gradient(...)"
              className={`${fieldClass} min-w-0 font-mono`}
            />
            <button
              type="button"
              onClick={openBackgroundImage}
              className="shrink-0 rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 hover:border-indigo-300 hover:text-indigo-600"
              title="Elegir imagen de fondo"
            >
              <Upload className="h-3.5 w-3.5" />
            </button>
            {s.backgroundImage && (
              <button
                type="button"
                onClick={() => updateStyle({ backgroundImage: undefined })}
                className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-500"
                title="Quitar fondo"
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
              <label className={labelClass}>Posición</label>
              <select value={s.backgroundPosition || "center"} onChange={(event) => updateStyle({ backgroundPosition: event.target.value })} className={fieldClass}>
                <option value="center">Centro</option>
                <option value="top">Arriba</option>
                <option value="bottom">Abajo</option>
                <option value="left">Izquierda</option>
                <option value="right">Derecha</option>
                <option value="top left">Arriba izquierda</option>
                <option value="top right">Arriba derecha</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>Tamaño</label>
              <select value={s.backgroundSize || "cover"} onChange={(event) => updateStyle({ backgroundSize: event.target.value })} className={fieldClass}>
                <option value="cover">Cubrir</option>
                <option value="contain">Contener</option>
                <option value="auto">Auto</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>Repetición</label>
              <select value={s.backgroundRepeat || "no-repeat"} onChange={(event) => updateStyle({ backgroundRepeat: event.target.value })} className={fieldClass}>
                <option value="no-repeat">No repetir</option>
                <option value="repeat">Repetir</option>
                <option value="repeat-x">Horizontal</option>
                <option value="repeat-y">Vertical</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>Fijación</label>
              <select value={s.backgroundAttachment || "scroll"} onChange={(event) => updateStyle({ backgroundAttachment: event.target.value })} className={fieldClass}>
                <option value="scroll">Normal</option>
                <option value="fixed">Fija</option>
              </select>
            </div>
          </div>
          <ColorPicker
            label="Overlay"
            value={s.backgroundOverlay || "transparent"}
            onChange={(value) => updateStyle({ backgroundOverlay: value })}
          />
        </div>
      </Block>

      <Block title="Video de fondo" icon={Play}>
        <div className="flex items-center gap-2">
          <input
            value={s.backgroundVideo || ""}
            onChange={(event) => updateStyle({ backgroundVideo: event.target.value })}
            placeholder="https://…/video.mp4"
            className={`${fieldClass} min-w-0 font-mono`}
          />
          <button
            type="button"
            onClick={openVideo}
            className="shrink-0 rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 hover:border-indigo-300 hover:text-indigo-600"
            title="Elegir video"
          >
            <Upload className="h-3.5 w-3.5" />
          </button>
          {s.backgroundVideo && (
            <button
              type="button"
              onClick={() => updateStyle({ backgroundVideo: undefined })}
              className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-500"
              title="Quitar video"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <div className="flex items-center gap-2">
          <input
            value={s.backgroundVideoFallback || ""}
            onChange={(event) => updateStyle({ backgroundVideoFallback: event.target.value })}
            placeholder="Imagen de respaldo (opcional)"
            className={`${fieldClass} min-w-0 font-mono`}
          />
          <button
            type="button"
            onClick={openVideoFallback}
            className="shrink-0 rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 hover:border-indigo-300 hover:text-indigo-600"
            title="Elegir imagen de respaldo"
          >
            <Upload className="h-3.5 w-3.5" />
          </button>
        </div>
      </Block>

      <Block title="Divisores de forma" icon={Minus}>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className={labelClass}>Arriba</label>
            <select value={s.shapeDividerTop || "none"} onChange={(event) => updateStyle({ shapeDividerTop: event.target.value as ElementStyle["shapeDividerTop"] })} className={fieldClass}>
              <option value="none">Ninguno</option>
              <option value="wave">Ola</option>
              <option value="triangle">Triángulo</option>
              <option value="curve">Curva</option>
              <option value="tilt">Inclinado</option>
              <option value="arrow">Flecha</option>
            </select>
          </div>
          <div>
            <label className={labelClass}>Abajo</label>
            <select value={s.shapeDividerBottom || "none"} onChange={(event) => updateStyle({ shapeDividerBottom: event.target.value as ElementStyle["shapeDividerBottom"] })} className={fieldClass}>
              <option value="none">Ninguno</option>
              <option value="wave">Ola</option>
              <option value="triangle">Triángulo</option>
              <option value="curve">Curva</option>
              <option value="tilt">Inclinado</option>
              <option value="arrow">Flecha</option>
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <ColorPicker
            label="Color"
            value={s.shapeDividerColor || s.backgroundColor || "#ffffff"}
            onChange={(value) => updateStyle({ shapeDividerColor: value })}
          />
          <SizeField
            label="Altura"
            value={s.shapeDividerHeight || "60px"}
            units={["px", "rem"]}
            onChange={(value) => updateStyle({ shapeDividerHeight: value })}
          />
        </div>
      </Block>

      <Block title="Enlace de sección" icon={Link2}>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_100px]">
          <input
            value={s.sectionLink || ""}
            onChange={(event) => updateStyle({ sectionLink: event.target.value })}
            placeholder="https://… o #ancla"
            className={fieldClass}
          />
          <select
            value={s.sectionLinkTarget || "_self"}
            onChange={(event) => updateStyle({ sectionLinkTarget: event.target.value as "_self" | "_blank" })}
            className={fieldClass}
          >
            <option value="_self">Misma pestaña</option>
            <option value="_blank">Nueva pestaña</option>
          </select>
        </div>
        <p className="text-[8px] leading-relaxed text-slate-400">
          Convierte toda la sección en un enlace sin afectar a los widgets internos.
        </p>
      </Block>
    </div>
  );
}
