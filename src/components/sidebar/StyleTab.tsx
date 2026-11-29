import { useEffect, useState } from "react";
import { ElementStateName, ElementStyle, PageElement } from "../../types";
import { useUIStore } from "../../store/uiStore";
import VariableApplier from "../inspector/VariableApplier";
import { CollapsibleSection } from "./shared";
import { LayoutGrid, Palette, SlidersHorizontal, Sparkles, Type } from "lucide-react";
import FontSelector from "../inspector/FontSelector";
import SelectControl from "../inspector/SelectControl";
import { BORDER_STYLES, BOX_SHADOWS, FONT_SIZES, FONT_WEIGHTS, SPACING_PRESETS } from "../../utils/styleBuilder";
import SpacingControl from "../inspector/SpacingControl";
import AlignmentControl from "../inspector/AlignmentControl";
import ColorPicker from "../inspector/ColorPicker";
import { __ } from "../../i18n";

const INSPECTOR_STATE_TABS: Array<{ id: ElementStateName; label: string }> = [
  { id: "normal", label: "Normal" },
  { id: "hover", label: "Hover" },
  { id: "active", label: "Active" },
  { id: "focus", label: "Focus" },
  { id: "visited", label: "Visited" },
  { id: "checked", label: "Checked" },
];

const INSPECTOR_STATE_HINTS: Partial<Record<ElementStateName, string>> = {
  focus:
    "Se aplica al enfocar el elemento o un control interno. Prueba con Tab o haciendo clic en el botón.",
  visited: "Se aplica a enlaces que el visitante ya ha abierto.",
  checked: "Se aplica cuando un checkbox o radio interno está marcado.",
};

export function StyleTab({
  element,
  updateStyle,
  expandedSections,
  toggleSection,
  onManageVariables,
}: {
  element: PageElement;
  updateStyle: (p: Partial<PageElement["style"]>) => void;
  expandedSections: Record<string, boolean>;
  toggleSection: (key: string) => void;
  onManageVariables?: () => void;
}) {
  const [pseudoState, setPseudoState] =
    useState<ElementStateName>("normal");
  const setStatePreview = useUIStore((state) => state.setStatePreview);

  useEffect(() => {
    setPseudoState("normal");
  }, [element.id]);

  useEffect(() => {
    setStatePreview(element.id, pseudoState);
  }, [element.id, pseudoState, setStatePreview]);

  useEffect(
    () => () => {
      setStatePreview(null, "normal");
    },
    [setStatePreview],
  );

  const baseS = element.style;
  const s =
    pseudoState === "normal"
      ? baseS
      : ({
          ...baseS,
          ...((baseS[pseudoState] as Partial<ElementStyle>) || {}),
        } as PageElement["style"]);

  const handleUpdateStyle = (partial: Partial<PageElement["style"]>) => {
    if (pseudoState === "normal") {
      updateStyle(partial);
    } else {
      updateStyle({
        [pseudoState]: {
          ...((baseS[pseudoState] as Partial<ElementStyle>) || {}),
          ...partial,
        },
      } as Partial<PageElement["style"]>);
    }
  };

  return (
    <div className="space-y-1">
      <div
        className="mb-3 grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1"
        role="tablist"
        aria-label={__("Estado del elemento")}
        onKeyDown={(event) => {
          const targetId = (event.target as HTMLElement | null)?.id || "";
          const focusedState = INSPECTOR_STATE_TABS.find((state) => targetId === `velocita-style-state-tab-${state.id}`);
          const index = INSPECTOR_STATE_TABS.findIndex((state) => state.id === (focusedState?.id || pseudoState));
          if (index === -1) return;
          let next = index;
          if (event.key === "ArrowRight" || event.key === "ArrowDown") next = (index + 1) % INSPECTOR_STATE_TABS.length;
          else if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = (index - 1 + INSPECTOR_STATE_TABS.length) % INSPECTOR_STATE_TABS.length;
          else if (event.key === "Home") next = 0;
          else if (event.key === "End") next = INSPECTOR_STATE_TABS.length - 1;
          else return;
          event.preventDefault();
          const state = INSPECTOR_STATE_TABS[next];
          setPseudoState(state.id);
          document.getElementById(`velocita-style-state-tab-${state.id}`)?.focus();
        }}
      >
        {INSPECTOR_STATE_TABS.map((state) => (
          <button
            key={state.id}
            id={`velocita-style-state-tab-${state.id}`}
            type="button"
            role="tab"
            aria-selected={pseudoState === state.id}
            aria-controls="velocita-style-state-panel"
            tabIndex={pseudoState === state.id ? 0 : -1}
            onClick={() => setPseudoState(state.id)}
            className={`rounded px-1.5 py-1 text-[9px] font-bold uppercase ${
              pseudoState === state.id
                ? "bg-white text-indigo-600 shadow"
                : "text-slate-600 hover:text-slate-800"
            }`}
          >
            {state.label}
          </button>
        ))}
      </div>
      <div
        id="velocita-style-state-panel"
        role="tabpanel"
        aria-labelledby={`velocita-style-state-tab-${pseudoState}`}
        className="space-y-1"
      >
      {INSPECTOR_STATE_HINTS[pseudoState] && (
        <p className="mb-3 rounded-lg border border-indigo-100 bg-indigo-50 px-2 py-1.5 text-[9px] leading-relaxed text-indigo-700">
          {INSPECTOR_STATE_HINTS[pseudoState]}
        </p>
      )}
      <div className="mb-3 rounded-lg border border-slate-200 bg-white p-2">
        <VariableApplier
          onChange={handleUpdateStyle}
          onManage={onManageVariables}
          label={pseudoState === "normal" ? "Variable global" : `Variable en ${pseudoState}`}
        />
      </div>
      <CollapsibleSection
        title={__("Tipografía")}
        icon={<Type className="w-3.5 h-3.5" />}
        expanded={!!expandedSections.typography}
        onToggle={() => toggleSection("typography")}
      >
        <FontSelector
          label={__("Familia")}
          value={s.fontFamily || "system-ui, -apple-system, sans-serif"}
          onChange={(v) => handleUpdateStyle({ fontFamily: v })}
        />
        <div className="grid grid-cols-2 gap-2 mt-3">
          <SelectControl
            label={__("Tamaño")}
            value={s.fontSize || "16px"}
            onChange={(v) => handleUpdateStyle({ fontSize: v })}
            options={FONT_SIZES}
          />
          <SelectControl
            label={__("Peso")}
            value={s.fontWeight || "400"}
            onChange={(v) => handleUpdateStyle({ fontWeight: v })}
            options={FONT_WEIGHTS}
          />
        </div>
        <SpacingControl
          label={__("Altura de línea")}
          value={s.lineHeight || "1.5"}
          onChange={(v) => handleUpdateStyle({ lineHeight: v })}
          min={0.8}
          max={3}
          step={0.1}
          unit=""
        />
        <AlignmentControl
          label={__("Alineación")}
          value={s.textAlign || "left"}
          onChange={(v) => handleUpdateStyle({ textAlign: v as any })}
        />
        <div className="grid grid-cols-2 gap-2 mt-3">
          <SelectControl
            label={__("Transformación")}
            value={s.textTransform || "none"}
            onChange={(v) => handleUpdateStyle({ textTransform: v as any })}
            options={[
              { label: "Ninguna", value: "none" },
              { label: "Mayúsculas", value: "uppercase" },
              { label: "Minúsculas", value: "lowercase" },
              { label: "Capitalizar", value: "capitalize" },
            ]}
          />
          <SelectControl
            label={__("Decoración")}
            value={s.textDecoration || "none"}
            onChange={(v) => handleUpdateStyle({ textDecoration: v as any })}
            options={[
              { label: "Ninguna", value: "none" },
              { label: "Subrayado", value: "underline" },
              { label: "Tachado", value: "line-through" },
            ]}
          />
        </div>
      </CollapsibleSection>

      <CollapsibleSection
        title={__("Colores")}
        icon={<Palette className="w-3.5 h-3.5" />}
        expanded={!!expandedSections.colors}
        onToggle={() => toggleSection("colors")}
      >
        <ColorPicker
          label={__("Color de fondo")}
          value={s.backgroundColor || "transparent"}
          onChange={(v) => handleUpdateStyle({ backgroundColor: v })}
        />
        <div className="mt-3">
          <ColorPicker
            label={__("Color de texto")}
            value={s.textColor || "#1e293b"}
            onChange={(v) => handleUpdateStyle({ textColor: v })}
          />
        </div>
      </CollapsibleSection>

      <CollapsibleSection
        title={__("Espaciado")}
        icon={<SlidersHorizontal className="w-3.5 h-3.5" />}
        expanded={!!expandedSections.spacing}
        onToggle={() => toggleSection("spacing")}
      >
        <div className="space-y-3">
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
            <span className="text-[9px] text-slate-600 font-bold uppercase tracking-wider block mb-2">
              {__("Padding (Interior)")}
            </span>
            <div className="grid grid-cols-4 gap-1.5">
              {[
                { label: "↑", key: "paddingTop", name: __("Padding superior") },
                { label: "→", key: "paddingRight", name: __("Padding derecho") },
                { label: "↓", key: "paddingBottom", name: __("Padding inferior") },
                { label: "←", key: "paddingLeft", name: __("Padding izquierdo") },
              ].map((p) => (
                <div key={p.key} className="text-center">
                  <span aria-hidden="true" className="text-[8px] text-slate-600 block mb-0.5">
                    {p.label}
                  </span>
                  <input
                    type="text"
                    aria-label={p.name}
                    value={s[p.key as keyof typeof s] || "0px"}
                    onChange={(e) =>
                      handleUpdateStyle({
                        [p.key]: e.target.value,
                      })
                    }
                    className="w-full bg-white border border-slate-200 rounded px-1 py-1 text-[10px] font-mono text-slate-700 text-center focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
            <span className="text-[9px] text-slate-600 font-bold uppercase tracking-wider block mb-2">
              {__("Margin (Exterior)")}
            </span>
            <div className="grid grid-cols-4 gap-1.5">
              {[
                { label: "↑", key: "marginTop", name: __("Margin superior") },
                { label: "→", key: "marginRight", name: __("Margin derecho") },
                { label: "↓", key: "marginBottom", name: __("Margin inferior") },
                { label: "←", key: "marginLeft", name: __("Margin izquierdo") },
              ].map((p) => (
                <div key={p.key} className="text-center">
                  <span aria-hidden="true" className="text-[8px] text-slate-600 block mb-0.5">
                    {p.label}
                  </span>
                  <input
                    type="text"
                    aria-label={p.name}
                    value={s[p.key as keyof typeof s] || "0px"}
                    onChange={(e) =>
                      handleUpdateStyle({
                        [p.key]: e.target.value,
                      })
                    }
                    className="w-full bg-white border border-slate-200 rounded px-1 py-1 text-[10px] font-mono text-slate-700 text-center focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      </CollapsibleSection>

      <CollapsibleSection
        title={__("Borde")}
        icon={<div className="w-3.5 h-3.5 border-2 border-current rounded" />}
        expanded={!!expandedSections.border}
        onToggle={() => toggleSection("border")}
      >
        <div className="grid grid-cols-2 gap-2">
          <SpacingControl
            label={__("Radio")}
            value={s.borderRadius || "0px"}
            onChange={(v) => handleUpdateStyle({ borderRadius: v })}
            presets={[
              { label: "0", value: "0px" },
              { label: "4", value: "4px" },
              { label: "8", value: "8px" },
              { label: "12", value: "12px" },
              { label: "16", value: "16px" },
              { label: "24", value: "24px" },
              { label: "50%", value: "50%" },
            ]}
          />
          <SpacingControl
            label={__("Grosor")}
            value={s.borderWidth || "0px"}
            onChange={(v) => handleUpdateStyle({ borderWidth: v })}
            presets={[
              { label: "0", value: "0px" },
              { label: "1", value: "1px" },
              { label: "2", value: "2px" },
              { label: "4", value: "4px" },
            ]}
          />
        </div>
        <div className="mt-3">
          <SelectControl
            label={__("Estilo de borde")}
            value={s.borderStyle || "none"}
            onChange={(v) => handleUpdateStyle({ borderStyle: v as any })}
            options={BORDER_STYLES}
          />
        </div>
        <div className="mt-3">
          <ColorPicker
            label={__("Color de borde")}
            value={s.borderColor || "transparent"}
            onChange={(v) => handleUpdateStyle({ borderColor: v })}
          />
        </div>
      </CollapsibleSection>

      <CollapsibleSection
        title={__("Efectos")}
        icon={<Sparkles className="w-3.5 h-3.5" />}
        expanded={!!expandedSections.effects}
        onToggle={() => toggleSection("effects")}
      >
        <SpacingControl
          label={__("Opacidad")}
          value={s.opacity || "1"}
          onChange={(v) => handleUpdateStyle({ opacity: v })}
          min={0}
          max={1}
          step={0.05}
          unit=""
        />
        <div className="mt-3">
          <SelectControl
            label={__("Sombra")}
            value={s.boxShadow || "none"}
            onChange={(v) => handleUpdateStyle({ boxShadow: v })}
            options={BOX_SHADOWS}
          />
        </div>
      </CollapsibleSection>

      <CollapsibleSection
        title={__("Tamaño")}
        icon={<LayoutGrid className="w-3.5 h-3.5" />}
        expanded={!!expandedSections.layout}
        onToggle={() => toggleSection("layout")}
      >
        <div className="grid grid-cols-2 gap-2">
          <SpacingControl
            label={__("Ancho")}
            value={s.width || ""}
            onChange={(v) => handleUpdateStyle({ width: v })}
          />
          <SpacingControl
            label={__("Alto")}
            value={s.height || ""}
            onChange={(v) => handleUpdateStyle({ height: v })}
          />
        </div>
        <SpacingControl
          label={__("Ancho máximo")}
          value={s.maxWidth || "100%"}
          onChange={(v) => handleUpdateStyle({ maxWidth: v })}
          presets={[
            { label: "100%", value: "100%" },
            { label: "xs", value: "320px" },
            { label: "sm", value: "384px" },
            { label: "md", value: "448px" },
            { label: "lg", value: "512px" },
            { label: "xl", value: "576px" },
            { label: "2xl", value: "672px" },
            { label: "3xl", value: "768px" },
            { label: "4xl", value: "896px" },
            { label: "5xl", value: "1024px" },
            { label: "6xl", value: "1152px" },
            { label: "7xl", value: "1280px" },
          ]}
        />
        <SpacingControl
          label={__("Altura mínima")}
          value={s.minHeight || ""}
          onChange={(v) => handleUpdateStyle({ minHeight: v })}
        />
        <SpacingControl
          label={__("Gap")}
          value={s.gap || "24px"}
          onChange={(v) => handleUpdateStyle({ gap: v })}
          presets={SPACING_PRESETS}
        />
      </CollapsibleSection>
      </div>
    </div>
  );
}
