import React, { useEffect, useMemo, useState } from "react";
import {
  Layers,
  MousePointerClick,
  Plus,
  Trash2,
  Zap,
} from "lucide-react";
import type {
  ElementInteraction,
  InteractionAction,
  InteractionTrigger,
  PageElement,
} from "../../types";
import { generateId } from "../../data";
import { usePagesStore } from "../../store/pagesStore";
import { __ } from "../../i18n";

const fieldClass =
  "w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500";
const labelClass =
  "mb-1 block text-[9px] font-bold uppercase tracking-wider text-slate-600";

const TRIGGERS: Array<{ value: InteractionTrigger; label: string }> = [
  { value: "click", label: "Al hacer clic" },
  { value: "hover", label: "Al pasar el ratón" },
  { value: "scroll", label: "Al entrar en pantalla (scroll)" },
];

const ACTIONS: Array<{ value: InteractionAction; label: string }> = [
  { value: "open_popup", label: "Abrir un popup" },
  { value: "scroll_to", label: "Desplazarse a un elemento" },
  { value: "show", label: "Mostrar elemento" },
  { value: "hide", label: "Ocultar elemento" },
  { value: "toggle_visibility", label: "Mostrar / ocultar elemento" },
  { value: "add_class", label: "Añadir una clase" },
  { value: "remove_class", label: "Quitar una clase" },
  { value: "toggle_class", label: "Alternar una clase" },
  { value: "play_animation", label: "Reproducir una animación" },
];

const ANIMATIONS: Array<{ value: NonNullable<ElementInteraction["animation"]>; label: string }> = [
  { value: "fadeIn", label: "Aparecer (fade)" },
  { value: "slideUp", label: "Deslizar hacia arriba" },
  { value: "slideDown", label: "Deslizar hacia abajo" },
  { value: "slideLeft", label: "Deslizar desde la derecha" },
  { value: "slideRight", label: "Deslizar desde la izquierda" },
  { value: "zoomIn", label: "Zoom de entrada" },
  { value: "zoomOut", label: "Zoom de salida" },
];

function flattenElements(elements: PageElement[], depth = 0): PageElement[] {
  if (!Array.isArray(elements) || depth > 12) return [];
  return elements.flatMap((element) => [
    element,
    ...flattenElements(element.children || [], depth + 1),
  ]);
}

function elementLabel(element: PageElement): string {
  const content = element.content || {};
  const text = String(
    content.label || content.text || content.subtext || element.type,
  )
    .replace(/<[^>]*>/g, "")
    .trim()
    .slice(0, 30);
  return `${text || element.type} · ${element.id}`;
}

function createInteraction(popupId = ""): ElementInteraction {
  return {
    id: generateId(),
    trigger: "click",
    action: "open_popup",
    target: "self",
    popupId,
    className: "",
    animation: "fadeIn",
    duration: "0.6s",
    delay: "0s",
    once: false,
  };
}

function TargetControl({
  value,
  onChange,
  options,
  label = "Elemento destino",
}: {
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
  label?: string;
}) {
  const known = options.some((option) => option.value === value);
  const [custom, setCustom] = useState(!!value && !known);

  useEffect(() => {
    if (value && !options.some((option) => option.value === value)) {
      setCustom(true);
    }
  }, [value, options]);

  return (
    <div>
      <label className={labelClass}>{label}</label>
      <select
        value={custom ? "__custom__" : value || "self"}
        onChange={(event) => {
          if (event.target.value === "__custom__") {
            setCustom(true);
            onChange("");
            return;
          }
          setCustom(false);
          onChange(event.target.value);
        }}
        className={fieldClass}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
        <option value="__custom__">{__("Otro selector CSS…")}</option>
      </select>
      {custom && (
        <input
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="#mi-ancla o .mi-clase"
          className={`${fieldClass} mt-1.5 font-mono`}
        />
      )}
    </div>
  );
}

export function InteractionsPanel({
  element,
  onUpdateElement,
}: {
  element: PageElement;
  onUpdateElement: (id: string, updated: Partial<PageElement>) => void;
}) {
  const pages = usePagesStore((state) => state.pages);
  const activePageId = usePagesStore((state) => state.activePageId);
  const interactions = element.interactions || [];

  const activePage = pages.find((page) => page.id === activePageId);
  const targets = useMemo(
    () =>
      flattenElements(activePage?.elements || [])
        .filter((item) => item.id !== element.id)
        .map((item) => ({ value: item.id, label: elementLabel(item) })),
    [activePage?.elements, element.id],
  );
  const popups = useMemo(
    () =>
      pages
        .filter((page) => page.type === "velocita_popup")
        .map((page) => ({ value: page.id, label: page.title || page.id })),
    [pages],
  );

  const updateInteraction = (
    id: string,
    patch: Partial<ElementInteraction>,
  ) => {
    onUpdateElement(element.id, {
      interactions: interactions.map((item) =>
        item.id === id ? { ...item, ...patch } : item,
      ),
    });
  };

  const addInteraction = () => {
    onUpdateElement(element.id, {
      interactions: [...interactions, createInteraction(popups[0]?.value || "")],
    });
  };

  const removeInteraction = (id: string) => {
    onUpdateElement(element.id, {
      interactions: interactions.filter((item) => item.id !== id),
    });
  };

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-indigo-100 bg-indigo-50/70 p-3">
        <div className="flex items-center gap-2">
          <Zap className="h-4 w-4 text-indigo-600" />
          <h3 className="text-[11px] font-bold text-slate-800">{__("Interacciones")}</h3>
          <span className="ml-auto rounded-full bg-white px-2 py-0.5 text-[9px] font-semibold text-indigo-600">
            {interactions.length}
          </span>
        </div>
        <p className="mt-1 text-[9px] leading-relaxed text-slate-500">
          {__("Añade acciones sin escribir código. Se ejecutan en el frontend con JavaScript nativo y se guardan junto al elemento.")}
        </p>
      </div>

      {interactions.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-5 text-center">
          <MousePointerClick className="mx-auto mb-2 h-5 w-5 text-slate-600" />
          <p className="text-[10px] font-semibold text-slate-600">
            {__("Sin interacciones")}
          </p>
          <p className="mt-1 text-[9px] leading-relaxed text-slate-600">
            {__("Ejemplo: al hacer clic en este botón, abrir un popup.")}
          </p>
        </div>
      )}

      {interactions.map((interaction, index) => {
        const needsTarget = [
          "scroll_to",
          "show",
          "hide",
          "toggle_visibility",
          "add_class",
          "remove_class",
          "toggle_class",
          "play_animation",
        ].includes(interaction.action);
        return (
          <div
            key={interaction.id}
            className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-3 shadow-sm"
          >
            <div className="flex items-center justify-between">
              <span className="text-[9px] font-bold uppercase tracking-wider text-indigo-500">
                Acción {index + 1}
              </span>
              <button
                type="button"
                onClick={() => removeInteraction(interaction.id)}
                className="rounded p-1 text-slate-600 hover:bg-red-50 hover:text-red-500"
                title={__("Eliminar interacción")}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>

            <div>
              <label className={labelClass}>{__("Disparador")}</label>
              <select aria-label={__("Disparador")}
                value={interaction.trigger}
                onChange={(event) => {
                  const trigger = event.target.value as InteractionTrigger;
                  updateInteraction(interaction.id, {
                    trigger,
                    once:
                      trigger === "scroll" ? interaction.once ?? true : interaction.once,
                  });
                }}
                className={fieldClass}
              >
                {TRIGGERS.map((trigger) => (
                  <option key={trigger.value} value={trigger.value}>
                    {trigger.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={labelClass}>{__("Acción")}</label>
              <select aria-label={__("Acción")}
                value={interaction.action}
                onChange={(event) => {
                  const action = event.target.value as InteractionAction;
                  updateInteraction(interaction.id, {
                    action,
                    popupId:
                      action === "open_popup"
                        ? interaction.popupId || popups[0]?.value || ""
                        : interaction.popupId,
                    target: interaction.target || "self",
                  });
                }}
                className={fieldClass}
              >
                {ACTIONS.map((action) => (
                  <option key={action.value} value={action.value}>
                    {action.label}
                  </option>
                ))}
              </select>
            </div>

            {interaction.action === "open_popup" && (
              <div>
                <label className={labelClass}>{__("Popup")}</label>
                {popups.length > 0 ? (
                  <select
                    value={interaction.popupId || ""}
                    onChange={(event) =>
                      updateInteraction(interaction.id, {
                        popupId: event.target.value,
                      })
                    }
                    className={fieldClass}
                  >
                    <option value="">{__("Selecciona un popup…")}</option>
                    {popups.map((popup) => (
                      <option key={popup.value} value={popup.value}>
                        {popup.label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <p className="rounded-lg border border-amber-200 bg-amber-50 px-2 py-1.5 text-[9px] leading-relaxed text-amber-800">
                    {__("No hay popups creados. Crea uno en Plantillas → Popups para poder abrirlo desde una interacción.")}
                  </p>
                )}
              </div>
            )}

            {needsTarget && (
              <TargetControl
                value={interaction.target || "self"}
                onChange={(target) => updateInteraction(interaction.id, { target })}
                options={[
                  { value: "self", label: "Este mismo elemento" },
                  ...targets,
                ]}
                label={
                  interaction.action === "scroll_to"
                    ? "Destino del desplazamiento"
                    : "Elemento destino"
                }
              />
            )}

            {["add_class", "remove_class", "toggle_class"].includes(
              interaction.action,
            ) && (
              <div>
                <label className={labelClass}>{__("Clase CSS")}</label>
                <input aria-label={__("Clase CSS")}
                  value={interaction.className || ""}
                  onChange={(event) =>
                    updateInteraction(interaction.id, {
                      className: event.target.value,
                    })
                  }
                  placeholder="mi-clase"
                  className={`${fieldClass} font-mono`}
                />
              </div>
            )}

            {interaction.action === "play_animation" && (
              <div className="space-y-2">
                <div>
                  <label className={labelClass}>{__("Animación")}</label>
                  <select aria-label={__("Animación")}
                    value={interaction.animation || "fadeIn"}
                    onChange={(event) =>
                      updateInteraction(interaction.id, {
                        animation: event.target
                          .value as ElementInteraction["animation"],
                      })
                    }
                    className={fieldClass}
                  >
                    {ANIMATIONS.map((animation) => (
                      <option key={animation.value} value={animation.value}>
                        {animation.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className={labelClass}>{__("Duración")}</label>
                    <input aria-label={__("Duración")}
                      value={interaction.duration || "0.6s"}
                      onChange={(event) =>
                        updateInteraction(interaction.id, {
                          duration: event.target.value,
                        })
                      }
                      placeholder="0.6s"
                      className={fieldClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>{__("Retardo")}</label>
                    <input aria-label={__("Retardo")}
                      value={interaction.delay || "0s"}
                      onChange={(event) =>
                        updateInteraction(interaction.id, {
                          delay: event.target.value,
                        })
                      }
                      placeholder="0s"
                      className={fieldClass}
                    />
                  </div>
                </div>
              </div>
            )}

            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-100 bg-slate-50 px-2 py-1.5">
              <input
                type="checkbox"
                checked={!!interaction.once}
                onChange={(event) =>
                  updateInteraction(interaction.id, {
                    once: event.target.checked,
                  })
                }
                className="rounded accent-indigo-600"
              />
              <span className="text-[9px] font-medium text-slate-600">
                {__("Ejecutar solo una vez")}
              </span>
            </label>
          </div>
        );
      })}

      <button
        type="button"
        onClick={addInteraction}
        className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-indigo-300 bg-indigo-50 px-3 py-2 text-[10px] font-semibold text-indigo-700 hover:border-indigo-400 hover:bg-indigo-100"
      >
        <Plus className="h-3.5 w-3.5" />
        {__("Añadir interacción")}
      </button>

      <div className="flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-[9px] leading-relaxed text-slate-500">
        <Layers className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-600" />
        <span>
          {__("Las interacciones de scroll se activan cuando el elemento entra en pantalla. Las acciones de mostrar/ocultar y animación aceptan este elemento u otro de la página.")}
        </span>
      </div>
    </div>
  );
}
