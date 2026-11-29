import React, { useState } from "react";
import {
  AlignHorizontalJustifyCenter,
  Boxes,
  Image as ImageIcon,
  LayoutGrid,
  Rows3,
  Trash2,
  Upload,
} from "lucide-react";
import type { ElementStyle } from "../../types";
import { useWpMedia } from "../../hooks/useWpMedia";
import ColorPicker from "./ColorPicker";
import { PanelBlock as Block, SizeField, fieldClass, labelClass } from "./panelControls";
import { __ } from "../../i18n";

interface Props {
  style: ElementStyle;
  updateStyle: (patch: Partial<ElementStyle>) => void;
}

const DIRECTIONS: Array<[string, string, string]> = [
  ["column", "↓", "Vertical"],
  ["row", "→", "Horizontal"],
  ["column-reverse", "↑", "Vertical inverso"],
  ["row-reverse", "←", "Horizontal inverso"],
];

export function ContainerPanel({ style: s, updateStyle }: Props) {
  const [linkedGap, setLinkedGap] = useState(true);
  const openBackgroundImage = useWpMedia(
    (url) => updateStyle({ backgroundImage: url }),
    { title: "Imagen de fondo del container", button: "Usar como fondo" },
  );

  const isGrid = !!s.columnsLayout && s.columnsLayout !== "1-col";
  const direction = s.flexDirection || "column";
  const gap = s.gap || "24px";
  const rowGap = s.rowGap || gap;
  const columnGap = s.columnGap || gap;

  const setGap = (patch: { rowGap?: string; columnGap?: string }) => {
    if (linkedGap) {
      const value = patch.rowGap || patch.columnGap || gap;
      updateStyle({ rowGap: value, columnGap: value });
      return;
    }
    updateStyle(patch);
  };

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-indigo-100 bg-indigo-50/70 p-3">
        <div className="flex items-center gap-2">
          <Boxes className="h-4 w-4 text-indigo-600" />
          <h3 className="text-[11px] font-bold text-slate-800">{__("Container")}</h3>
        </div>
        <p className="mt-1 text-[9px] leading-relaxed text-slate-500">
          {__("Caja flexible para agrupar widgets con Flexbox o Grid, ancho propio y fondo.")}
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() =>
              updateStyle({
                contentWidth: "boxed",
                maxWidth: "1200px",
                paddingLeft: s.paddingLeft || "20px",
                paddingRight: s.paddingRight || "20px",
              })
            }
            className="rounded-lg border border-indigo-200 bg-white px-2 py-1 text-[9px] font-semibold text-indigo-700 hover:bg-indigo-100"
          >
            {__("Caja centrada")}
          </button>
          <button
            type="button"
            onClick={() => updateStyle({ contentWidth: "full_width", maxWidth: "100%" })}
            className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[9px] font-semibold text-slate-600 hover:bg-slate-50"
          >
            {__("Ancho completo")}
          </button>
          <button
            type="button"
            onClick={() =>
              updateStyle({
                columnsLayout: "1-col",
                flexDirection: "row",
                alignItems: "center",
                gap: "24px",
              })
            }
            className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[9px] font-semibold text-slate-600 hover:bg-slate-50"
          >
            {__("Fila")}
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

      <Block title={__("Layout")} icon={LayoutGrid}>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className={labelClass}>{__("Estructura")}</label>
            <select
              value={isGrid ? "grid" : "flex"}
              onChange={(event) =>
                updateStyle({
                  columnsLayout: event.target.value === "grid" ? "2-col" : "1-col",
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
                  contentWidth: event.target.value === "full" ? "full_width" : "boxed",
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
          {s.contentWidth !== "full_width" && (
            <SizeField
              label={__("Ancho máximo")}
              value={s.maxWidth || "1200px"}
              units={["px", "%", "vw"]}
              onChange={(value) => updateStyle({ maxWidth: value })}
            />
          )}
          <SizeField
            label={__("Altura mínima")}
            value={s.minHeight || "0px"}
            units={["px", "vh", "rem", "%"]}
            onChange={(value) => updateStyle({ minHeight: value })}
          />
        </div>

        {isGrid ? (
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
              <div>
                <label className={labelClass}>{__("Alinear ítems")}</label>
                <select
                  value={s.alignItems || "stretch"}
                  onChange={(event) => updateStyle({ alignItems: event.target.value })}
                  aria-label={__("Alinear ítems")}
                  className={fieldClass}
                >
                  <option value="stretch">{__("Estirar")}</option>
                  <option value="start">{__("Inicio")}</option>
                  <option value="center">{__("Centro")}</option>
                  <option value="end">{__("Fin")}</option>
                </select>
              </div>
              <div>
                <label className={labelClass}>{__("Justificar ítems")}</label>
                <select
                  value={s.justifyItems || "stretch"}
                  onChange={(event) => updateStyle({ justifyItems: event.target.value })}
                  aria-label={__("Justificar ítems")}
                  className={fieldClass}
                >
                  <option value="stretch">{__("Estirar")}</option>
                  <option value="start">{__("Inicio")}</option>
                  <option value="center">{__("Centro")}</option>
                  <option value="end">{__("Fin")}</option>
                </select>
              </div>
            </div>
            <div>
              <label className={labelClass}>{__("Alinear contenido")}</label>
              <select
                value={s.alignContent || "normal"}
                onChange={(event) => updateStyle({ alignContent: event.target.value })}
                aria-label={__("Alinear contenido")}
                className={fieldClass}
              >
                <option value="normal">{__("Normal")}</option>
                <option value="start">{__("Inicio")}</option>
                <option value="center">{__("Centro")}</option>
                <option value="end">{__("Fin")}</option>
                <option value="space-between">{__("Entre")}</option>
                <option value="space-around">{__("Alrededor")}</option>
                <option value="stretch">{__("Estirar")}</option>
              </select>
            </div>
          </>
        ) : (
          <>
            <div>
              <label className={labelClass}>{__("Dirección")}</label>
              <div role="group" aria-label={__("Dirección")} className="grid grid-cols-4 gap-1">
                {DIRECTIONS.map(([value, symbol, text]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => updateStyle({ flexDirection: value })}
                    aria-label={text}
                    aria-pressed={direction === value}
                    title={text}
                    className={`rounded-lg border py-1.5 text-[11px] font-bold ${
                      direction === value
                        ? "border-indigo-400 bg-indigo-50 text-indigo-700"
                        : "border-slate-200 bg-white text-slate-500 hover:border-indigo-200"
                    }`}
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
          </>
        )}

        <div>
          <div className="mb-1 flex items-center justify-between">
            <label className={`${labelClass} mb-0`}>{__("Gap")}</label>
            <button
              type="button"
              onClick={() => setLinkedGap((value) => !value)}
              aria-pressed={linkedGap}
              aria-label={linkedGap ? __("Gap vinculado") : __("Gap separado")}
              className={`rounded px-1.5 py-0.5 text-[8px] font-bold uppercase ${
                linkedGap
                  ? "bg-indigo-50 text-indigo-600"
                  : "bg-slate-100 text-slate-500 hover:text-slate-700"
              }`}
              title={linkedGap ? "Fila y columna sincronizados" : "Editar fila y columna por separado"}
            >
              {linkedGap ? "Vinculado" : "Separado"}
            </button>
          </div>
          {linkedGap ? (
            <SizeField
              label={__("Fila y columna")}
              value={rowGap}
              units={["px", "rem", "em"]}
              onChange={(value) => setGap({ rowGap: value, columnGap: value })}
            />
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <SizeField
                label={__("Fila")}
                value={rowGap}
                units={["px", "rem", "em"]}
                onChange={(value) => setGap({ rowGap: value })}
              />
              <SizeField
                label={__("Columna")}
                value={columnGap}
                units={["px", "rem", "em"]}
                onChange={(value) => setGap({ columnGap: value })}
              />
            </div>
          )}
        </div>
      </Block>

      <Block title={__("Fondo")} icon={ImageIcon}>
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
              backgroundImage:
                s.backgroundImage.startsWith("linear-gradient") ||
                s.backgroundImage.startsWith("radial-gradient") ||
                s.backgroundImage.startsWith("conic-gradient")
                  ? s.backgroundImage
                  : `url(${s.backgroundImage})`,
            }}
          />
        )}
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className={labelClass}>{__("Posición")}</label>
            <select
              value={s.backgroundPosition || "center"}
              onChange={(event) => updateStyle({ backgroundPosition: event.target.value })}
              aria-label={__("Posición")}
              className={fieldClass}
            >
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
            <select
              value={s.backgroundSize || "cover"}
              onChange={(event) => updateStyle({ backgroundSize: event.target.value })}
              aria-label={__("Tamaño")}
              className={fieldClass}
            >
              <option value="cover">{__("Cubrir")}</option>
              <option value="contain">{__("Contener")}</option>
              <option value="auto">{__("Auto")}</option>
            </select>
          </div>
          <div>
            <label className={labelClass}>{__("Repetición")}</label>
            <select
              value={s.backgroundRepeat || "no-repeat"}
              onChange={(event) => updateStyle({ backgroundRepeat: event.target.value })}
              aria-label={__("Repetición")}
              className={fieldClass}
            >
              <option value="no-repeat">{__("No repetir")}</option>
              <option value="repeat">{__("Repetir")}</option>
              <option value="repeat-x">{__("Horizontal")}</option>
              <option value="repeat-y">{__("Vertical")}</option>
            </select>
          </div>
          <div>
            <label className={labelClass}>{__("Fijación")}</label>
            <select
              value={s.backgroundAttachment || "scroll"}
              onChange={(event) => updateStyle({ backgroundAttachment: event.target.value })}
              aria-label={__("Fijación")}
              className={fieldClass}
            >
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
      </Block>

      <Block title={__("Alineación del container")} icon={AlignHorizontalJustifyCenter}>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className={labelClass}>{__("Alinear como hijo")}</label>
            <select
              value={s.alignSelf || "auto"}
              onChange={(event) => updateStyle({ alignSelf: event.target.value })}
              aria-label={__("Alinear como hijo")}
              className={fieldClass}
            >
              <option value="auto">{__("Automático")}</option>
              <option value="flex-start">{__("Inicio")}</option>
              <option value="center">{__("Centro")}</option>
              <option value="flex-end">{__("Fin")}</option>
              <option value="stretch">{__("Estirar")}</option>
            </select>
          </div>
          <div>
            <label className={labelClass}>{__("Orden")}</label>
            <input
              type="number"
              value={s.order || ""}
              onChange={(event) => updateStyle({ order: event.target.value })}
              aria-label={__("Orden")}
              inputMode="numeric"
              placeholder="0"
              className={`${fieldClass} font-mono`}
            />
          </div>
        </div>
        <p className="text-[8px] leading-relaxed text-slate-600">
          {__("Se aplica cuando el container está dentro de otro Flex o Grid.")}
        </p>
      </Block>

      <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-[8px] leading-relaxed text-slate-500">
        <Rows3 className="h-3 w-3 shrink-0 text-slate-400" />
        {__("Los bordes, sombras y espaciado se editan en las pestañas generales del inspector.")}
      </div>
    </div>
  );
}
