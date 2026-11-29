import { useEffect, useState } from "react";
import { ElementStateName, ElementStyle, ElementType, PageElement } from "../../types";
import { CLASS_STYLE_KEYS, classDomName, elementClassIds, useClassesStore } from "../../store/classesStore";
import { collectOverrideTargets, useComponentsStore } from "../../store/componentsStore";
import { findGlobal, useGlobalsStore } from "../../store/globalsStore";
import { POSITION_OPTIONS, getMergedClassStyles } from "../../utils/styleBuilder";
import { generateId } from "../../data";
import ClassStyleEditor from "../inspector/ClassStyleEditor";
import { Boxes, Plus, Sparkles, Trash2, X } from "lucide-react";
import { isValidCustomAttributeName } from "../../utils/customAttributes";
import SelectControl from "../inspector/SelectControl";
import SpacingControl from "../inspector/SpacingControl";
import { MotionNumberField } from "./shared";
import { __ } from "../../i18n";

export function AdvancedTab({
  element,
  updateStyle,
  onUpdateElement,
  onManageClasses,
  onEditComponent,
  onUnlinkComponent,
  onSyncGlobal,
  canEditCode = true,
}: {
  element: PageElement;
  updateStyle: (p: Partial<PageElement["style"]>) => void;
  onUpdateElement: (id: string, updated: Partial<PageElement>) => void;
  onManageClasses?: () => void;
  onEditComponent?: (componentId: string) => void;
  onUnlinkComponent?: (element: PageElement) => void;
  onSyncGlobal?: (globalId: string, element: PageElement) => Promise<boolean>;
  canEditCode?: boolean;
}) {
  const s = element.style;
  const [dynamicEnabled, setDynamicEnabled] = useState(
    !!element.dynamicBinding?.enabled
  );
  const classes = useClassesStore((state) => state.classes);
  const createClass = useClassesStore((state) => state.createClass);
  const components = useComponentsStore((state) => state.components);
  const globals = useGlobalsStore((state) => state.globals);
  const classesCanEdit =
    typeof window === "undefined" ||
    (window as any).velocita_wp_config?.global_classes_can_edit !== false;
  const assignedClasses = elementClassIds(s);
  const [newClassName, setNewClassName] = useState("");
  const [localName, setLocalName] = useState(s.localClass?.name || "");
  const [showLocalEditor, setShowLocalEditor] = useState(false);
  const [overrideEditorId, setOverrideEditorId] = useState<string | null>(null);
  const [globalStatus, setGlobalStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");

  const component = element.type === ElementType.COMPONENT
    ? components.find((item) => item.id === element.content.componentId)
    : undefined;
  const globalWidget = findGlobal(globals, element.globalId);
  const componentOverrides = element.content.componentOverrides || {};

  useEffect(() => {
    setLocalName(element.style.localClass?.name || "");
    setShowLocalEditor(false);
    setNewClassName("");
  }, [element.id]);

  const handleUpdateStyle = (updates: Partial<PageElement['style']>) => {
    // Advanced settings (HTML tag, ids, visibility, css, motion...) apply to
    // the element itself, never to a single responsive breakpoint.
    onUpdateElement(element.id, { style: { ...element.style, ...updates } });
  };

  const setAssignedClasses = (ids: string[]) => {
    handleUpdateStyle({ classes: Array.from(new Set(ids)) });
  };

  const addAssignedClass = (id: string) => {
    if (!id) return;
    setAssignedClasses([...assignedClasses, id]);
  };

  const createAndAssignClass = () => {
    const name = newClassName.trim();
    if (!name) return;
    const created = createClass(name);
    setAssignedClasses([...assignedClasses, created.id]);
    setNewClassName("");
  };

  const mergeStyles = (
    source: Record<string, unknown>,
    values: Record<string, unknown>,
  ): Record<string, unknown> => {
    const next = { ...source };
    for (const [key, value] of Object.entries(values)) {
      if (value === undefined || value === null || value === "") delete next[key];
      else next[key] = value;
    }
    return next;
  };

  const updateLocalClass = (
    state: ElementStateName,
    patch: Partial<ElementStyle>,
  ) => {
    const base = s.localClass;
    if (!base) return;
    const next =
      state === "normal"
        ? {
            ...base,
            styles: mergeStyles(
              base.styles as Record<string, unknown>,
              patch as Record<string, unknown>,
            ) as Partial<ElementStyle>,
          }
        : {
            ...base,
            [state]: mergeStyles(
              (base[state] || {}) as Record<string, unknown>,
              patch as Record<string, unknown>,
            ) as Partial<ElementStyle>,
          };
    handleUpdateStyle({ localClass: next });
  };

  const captureLocalStyles = () => {
    const base = s.localClass;
    if (!base) return;
    const localOverrideKeys = (s.localOverrides || []).filter((key) =>
      (CLASS_STYLE_KEYS as string[]).includes(key),
    );
    // Se captura el estilo efectivo actual: clases asignadas + sobrescrituras
    // locales. Si no hay nada, se copia el estilo visual del elemento.
    let captured = { ...getMergedClassStyles(s, classes) } as Record<string, unknown>;
    for (const key of localOverrideKeys) {
      const value = (s as unknown as Record<string, unknown>)[key];
      if (value !== undefined && value !== "") captured[key] = value;
    }
    if (Object.keys(captured).length === 0) {
      captured = {};
      for (const key of CLASS_STYLE_KEYS as string[]) {
        const value = (s as unknown as Record<string, unknown>)[key];
        if (value !== undefined && value !== "" && value !== "0px") captured[key] = value;
      }
    }
    handleUpdateStyle({
      localClass: { ...base, styles: captured as Partial<ElementStyle> },
      localOverrides: (s.localOverrides || []).filter((key) => !localOverrideKeys.includes(key)),
    });
  };

  const removeLocalOverride = (key: string) => {
    handleUpdateStyle({
      localOverrides: (s.localOverrides || []).filter((item) => item !== key),
    });
  };

  const setComponentOverride = (id: string, patch: Partial<{ text: string; subtext: string; label: string; style: Partial<ElementStyle> }>) => {
    const next = {
      ...componentOverrides,
      [id]: { ...(componentOverrides[id] || {}), ...patch },
    };
    onUpdateElement(element.id, {
      content: { ...element.content, componentOverrides: next },
    });
  };

  const resetComponentOverride = (id: string) => {
    const next = { ...componentOverrides };
    delete next[id];
    onUpdateElement(element.id, {
      content: { ...element.content, componentOverrides: next },
    });
  };

  const handleSyncGlobal = async () => {
    if (!element.globalId || !onSyncGlobal) return;
    setGlobalStatus("saving");
    const ok = await onSyncGlobal(element.globalId, element);
    setGlobalStatus(ok ? "saved" : "error");
    if (ok) setTimeout(() => setGlobalStatus("idle"), 2500);
  };

  // P1-08: atributos HTML personalizados (data-* y aria-*).
  const customAttributes = element.customAttributes || [];
  const updateCustomAttribute = (
    id: string,
    patch: Partial<{ name: string; value: string }>,
  ) => {
    onUpdateElement(element.id, {
      customAttributes: customAttributes.map((attribute) =>
        attribute.id === id ? { ...attribute, ...patch } : attribute,
      ),
    });
  };
  const addCustomAttribute = () => {
    onUpdateElement(element.id, {
      customAttributes: [
        ...customAttributes,
        { id: generateId(), name: "data-", value: "" },
      ],
    });
  };
  const removeCustomAttribute = (id: string) => {
    onUpdateElement(element.id, {
      customAttributes: customAttributes.filter((attribute) => attribute.id !== id),
    });
  };

  return (
    <div className="space-y-4">
      {globalWidget && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-emerald-800 font-bold uppercase tracking-wider">
              {__("Widget global")}
            </span>
            <span className="text-[9px] text-emerald-600">{globalWidget.title}</span>
          </div>
          <p className="text-[9px] text-emerald-900/70">
            {__("Las instancias comparten este contenido. Edita aqui y sincroniza para actualizar todas.")}
          </p>
          {(() => {
            const fields: Array<[string, string]> =
              element.type === ElementType.BUTTON
                ? [["label", "Texto"], ["linkUrl", "Enlace"]]
                : element.type === ElementType.IMAGE
                  ? [["url", "URL de imagen"], ["alt", "Texto alternativo"], ["linkUrl", "Enlace"]]
                  : element.type === ElementType.HTML_BLOCK
                    ? [["html", "HTML"]]
                    : element.type === ElementType.CTA
                      ? [["text", "Titulo"], ["subtext", "Descripcion"], ["label", "Boton"], ["linkUrl", "Enlace"]]
                      : [["text", "Texto"], ["subtext", "Subtexto"]];
            return fields.map(([key, fieldLabel]) => (
              <div key={key}>
                <label className="mb-1 block text-[8px] font-bold uppercase tracking-wider text-emerald-700">
                  {fieldLabel}
                </label>
                <input
                  value={String((element.content as Record<string, unknown>)[key] ?? "")}
                  aria-label={fieldLabel}
                  onChange={(event) =>
                    onUpdateElement(element.id, {
                      content: { ...element.content, [key]: event.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-emerald-200 bg-white px-2 py-1.5 text-[11px] text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>
            ));
          })()}
          <button
            type="button"
            onClick={() => void handleSyncGlobal()}
            disabled={globalStatus === "saving"}
            className="w-full rounded-lg bg-emerald-600 px-3 py-1.5 text-[10px] font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            {globalStatus === "saving"
              ? "Sincronizando..."
              : globalStatus === "saved"
                ? "Global actualizado"
                : globalStatus === "error"
                  ? "Error al sincronizar"
                  : "Sincronizar widget global"}
          </button>
        </div>
      )}

      {component && (
        <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-xl space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-indigo-800 font-bold uppercase tracking-wider">
              {__("Instancia de componente")}
            </span>
            <span className="max-w-[140px] truncate text-[9px] text-indigo-600" title={component.title}>
              {component.title}
            </span>
          </div>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => onEditComponent?.(component.id)}
              className="flex-1 rounded-lg bg-indigo-600 px-2 py-1.5 text-[9px] font-semibold text-white hover:bg-indigo-700"
            >
              {__("Editar componente")}
            </button>
            <button
              type="button"
              onClick={() => onUnlinkComponent?.(element)}
              className="flex-1 rounded-lg border border-indigo-300 bg-white px-2 py-1.5 text-[9px] font-semibold text-indigo-700 hover:bg-indigo-100"
              title={__("Convierte la instancia en elementos independientes")}
            >
              {__("Desvincular")}
            </button>
          </div>

          <div className="space-y-1">
            <div className="text-[9px] font-bold uppercase tracking-wider text-indigo-700">
              {__("Overrides de esta instancia")}
            </div>
            {collectOverrideTargets(component.elements).length === 0 && (
              <p className="text-[9px] text-indigo-900/60">
                {__("El componente no tiene elementos de texto para sobrescribir.")}
              </p>
            )}
            {collectOverrideTargets(component.elements).map((target) => {
              const override = componentOverrides[target.id] || {};
              const textField: "text" | "label" = target.type === "button" ? "label" : "text";
              return (
                <div key={target.id} className="rounded-lg border border-indigo-200 bg-white p-2">
                  <div className="mb-1 flex items-center justify-between gap-1">
                    <span className="truncate text-[8px] uppercase tracking-wider text-slate-600">
                      {target.type} · {target.id}
                    </span>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          setOverrideEditorId(overrideEditorId === target.id ? null : target.id)
                        }
                        className="text-[8px] font-semibold text-indigo-600 hover:text-indigo-800"
                      >
                        {__("Estilos")}
                      </button>
                      <button
                        type="button"
                        onClick={() => resetComponentOverride(target.id)}
                        className="text-[8px] font-semibold text-slate-600 hover:text-red-500"
                      >
                        {__("Restablecer")}
                      </button>
                    </div>
                  </div>
                  <input
                    value={(override as Record<string, unknown>)[textField] as string ?? target.text}
                    aria-label={__("Texto del slot")}
                    onChange={(event) => setComponentOverride(target.id, { [textField]: event.target.value })}
                    className="w-full rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                  {overrideEditorId === target.id && (
                    <div className="mt-2 rounded-lg border border-slate-200 p-2">
                      <ClassStyleEditor
                        styles={override.style || {}}
                        hideStates
                        onChange={(_state, patch) =>
                          setComponentOverride(target.id, {
                            style: { ...(override.style || {}), ...patch },
                          })
                        }
                        onUnset={(_state, key) => {
                          const next = { ...(override.style || {}) };
                          delete next[key];
                          setComponentOverride(target.id, { style: next });
                        }}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <p className="text-[9px] text-indigo-900/60">
            Slots: {element.children?.length || 0} elemento(s) insertados. Con la instancia
            seleccionada, anade widgets desde la barra lateral para llenar el slot.
          </p>
        </div>
      )}

      <div className="space-y-1.5">
        <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
          {__("Slot de componente")}
        </label>
        <input
          value={String(element.content.componentSlot || "")}
          aria-label={__("Slot de componente")}
          onChange={(event) =>
            onUpdateElement(element.id, {
              content: {
                ...element.content,
                componentSlot: event.target.value || undefined,
              },
            })
          }
          placeholder={__("ej: contenido (solo al editar un componente)")}
          className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
        />
      </div>

      <div className="space-y-1.5">
        <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
          {__("Visibilidad")}
        </label>
        <select
          value={s.hiddenOn || "none"}
          onChange={(e) => handleUpdateStyle({ hiddenOn: e.target.value as any })}
          aria-label={__("Visibilidad")}
          className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
        >
          <option value="none">{__("Visible en todos los dispositivos")}</option>
          <option value="desktop">{__("Ocultar en escritorio")}</option>
          <option value="tablet">{__("Ocultar en tablet")}</option>
          <option value="mobile">{__("Ocultar en movil")}</option>
          <option value="tablet-mobile">{__("Ocultar en tablet y movil")}</option>
        </select>
      </div>

      <div className="p-3 bg-indigo-50/60 border border-indigo-100 rounded-xl space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[10px] text-indigo-700 font-bold uppercase tracking-wider flex items-center gap-1">
            <Boxes className="w-3 h-3" />
            {__("Clases globales")}
          </span>
          {classesCanEdit && (
            <button
              type="button"
              onClick={onManageClasses}
              className="text-[9px] font-semibold text-indigo-600 hover:text-indigo-800"
            >
              {__("Administrar")}
            </button>
          )}
        </div>

        {assignedClasses.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {assignedClasses.map((id) => {
              const cls = classes.find((item) => item.id === id);
              return (
                <span
                  key={id}
                  className="flex items-center gap-1 rounded-full border border-indigo-200 bg-white px-2 py-0.5 text-[9px] text-indigo-700"
                  title={classDomName(id)}
                >
                  <span className="max-w-[110px] truncate">{cls?.name || id}</span>
                  <button
                    type="button"
                    onClick={() => setAssignedClasses(assignedClasses.filter((item) => item !== id))}
                    className="text-indigo-400 hover:text-red-500"
                    title={__("Quitar clase")}
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                </span>
              );
            })}
          </div>
        ) : (
          <p className="text-[9px] text-slate-500">
            {__("Sin clases. Asigna una para compartir estilos entre elementos.")}
          </p>
        )}

        <select
          value=""
          onChange={(e) => {
            addAssignedClass(e.target.value);
            e.currentTarget.value = "";
          }}
          aria-label={__("Anadir clase")}
          className="w-full bg-white border border-indigo-200 rounded-lg px-2 py-1.5 text-[10px] text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer"
        >
          <option value="">{__("Anadir clase...")}</option>
          {classes
            .filter((cls) => !assignedClasses.includes(cls.id))
            .map((cls) => (
              <option key={cls.id} value={cls.id}>{cls.name}</option>
            ))}
        </select>

        <div className="flex gap-1">
          <input
            value={newClassName}
            onChange={(e) => setNewClassName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") createAndAssignClass();
            }}
            aria-label={__("Nueva clase")}
            placeholder={classesCanEdit ? "Nueva clase" : "Solo lectura"}
            disabled={!classesCanEdit}
            className="min-w-0 flex-1 bg-white border border-indigo-200 rounded-lg px-2 py-1.5 text-[10px] text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:opacity-50"
          />
          <button
            type="button"
            onClick={createAndAssignClass}
            disabled={!classesCanEdit}
            className="rounded-lg bg-indigo-600 p-1.5 text-white hover:bg-indigo-700 disabled:opacity-40"
            title={__("Crear y asignar clase")}
          >
            <Plus className="w-3 h-3" />
          </button>
        </div>
      </div>

      <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[10px] text-slate-600 font-bold uppercase tracking-wider">
            {__("Clase local")}
          </span>
          {s.localClass && (
            <span className="text-[9px] text-slate-600">
              {__("Solo este elemento")}
            </span>
          )}
        </div>

        {s.localClass ? (
          <>
            <input
              value={s.localClass.name}
              aria-label={__("Nombre de clase local")}
              onChange={(e) => {
                handleUpdateStyle({
                  localClass: { ...s.localClass!, name: e.target.value.slice(0, 60) },
                });
              }}
              className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-[10px] text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
            <div className="flex flex-wrap gap-1">
              <button
                type="button"
                onClick={() => setShowLocalEditor((value) => !value)}
                className="rounded border border-slate-200 bg-white px-2 py-1 text-[9px] font-semibold text-slate-600 hover:border-indigo-300 hover:text-indigo-700"
              >
                {showLocalEditor ? "Ocultar estilos" : "Editar estilos"}
              </button>
              <button
                type="button"
                onClick={captureLocalStyles}
                className="rounded border border-slate-200 bg-white px-2 py-1 text-[9px] font-semibold text-slate-600 hover:border-indigo-300 hover:text-indigo-700"
                title={__("Copia los estilos locales actuales a la clase local")}
              >
                {__("Capturar estilos")}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowLocalEditor(false);
                  handleUpdateStyle({ localClass: undefined });
                }}
                className="rounded border border-slate-200 bg-white px-2 py-1 text-[9px] font-semibold text-slate-500 hover:border-red-200 hover:text-red-600"
              >
                {__("Eliminar")}
              </button>
            </div>

            {showLocalEditor && (
              <div className="rounded-lg border border-slate-200 bg-white p-2">
                <ClassStyleEditor
                  styles={s.localClass.styles}
                  hover={s.localClass.hover}
                  active={s.localClass.active}
                  focus={s.localClass.focus}
                  visited={s.localClass.visited}
                  checked={s.localClass.checked}
                  onChange={updateLocalClass}
                  onUnset={(state, key) => updateLocalClass(state, { [key]: "" } as Partial<ElementStyle>)}
                />
              </div>
            )}
          </>
        ) : (
          <div className="flex gap-1">
            <input
              value={localName}
              aria-label={__("Nombre de clase local")}
              onChange={(e) => setLocalName(e.target.value)}
              placeholder={__("Ej: boton-destacado")}
              className="min-w-0 flex-1 bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-[10px] text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
            <button
              type="button"
              onClick={() => {
                const name = localName.trim();
                if (!name) return;
                handleUpdateStyle({
                  localClass: {
                    name,
                    styles: {},
                    hover: {},
                    active: {},
                    focus: {},
                    visited: {},
                    checked: {},
                  },
                });
                setShowLocalEditor(true);
              }}
              className="rounded-lg bg-slate-800 px-2 py-1.5 text-[9px] font-semibold text-white hover:bg-slate-900"
            >
              {__("Crear")}
            </button>
          </div>
        )}

        {(s.localOverrides || []).filter((key) => (CLASS_STYLE_KEYS as string[]).includes(key)).length > 0 && (
          <div className="space-y-1 pt-1">
            <div className="text-[8px] font-bold uppercase tracking-wider text-slate-600">
              {__("Sobrescrituras locales (ganan a las clases)")}
            </div>
            <div className="flex flex-wrap gap-1">
              {(s.localOverrides || [])
                .filter((key) => (CLASS_STYLE_KEYS as string[]).includes(key))
                .map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => removeLocalOverride(key)}
                    className="flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[8px] text-amber-700 hover:bg-white"
                    title={__("Quitar la sobrescritura y dejar que la clase controle esta propiedad")}
                  >
                    <span>{key}</span>
                    <X className="w-2.5 h-2.5" />
                  </button>
                ))}
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1.5">
          <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
            {__("Etiqueta HTML")}
          </label>
          <select
            value={s.htmlTag || "section"}
            onChange={(e) => handleUpdateStyle({ htmlTag: e.target.value })}
            aria-label={__("Etiqueta HTML")}
            className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          >
            {["section", "div", "main", "article", "header", "footer", "nav", "aside", "h1", "h2", "h3", "h4", "p", "span"].map((tag) => (
              <option key={tag} value={tag}>{tag}</option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
            {__("CSS ID")}
          </label>
          <input
            type="text"
            value={s.cssId || ""}
            onChange={(e) => handleUpdateStyle({ cssId: e.target.value })}
            aria-label={__("CSS ID")}
            placeholder="mi-ancla"
            className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
          {__("Clase CSS personalizada")}
        </label>
        <input
          type="text"
          value={s.customClass || ""}
          onChange={(e) => handleUpdateStyle({ customClass: e.target.value })}
          aria-label={__("Clase CSS personalizada")}
          className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500"
          placeholder="mi-clase-extra"
        />
      </div>

      <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[10px] text-slate-600 font-bold uppercase tracking-wider">
            {__("Atributos personalizados")}
          </span>
          <span className="text-[9px] text-slate-600">
            {__("data-* / aria-*")}
          </span>
        </div>

        {customAttributes.length === 0 ? (
          <p className="text-[9px] leading-relaxed text-slate-500">
            {__("Añade atributos de datos o accesibilidad. Se imprimen en el HTML del frontend y ayudan a integrar scripts, analítica o lectores de pantalla.")}
          </p>
        ) : (
          <div className="space-y-1.5">
            {customAttributes.map((attribute) => {
              const invalid =
                attribute.name.trim() !== "" &&
                !isValidCustomAttributeName(attribute.name);
              return (
                <div key={attribute.id} className="flex items-start gap-1">
                  <input
                    value={attribute.name}
                    aria-label={__("Nombre del atributo")}
                    onChange={(e) =>
                      updateCustomAttribute(attribute.id, { name: e.target.value })
                    }
                    placeholder="data-testid"
                    className={`min-w-0 flex-1 rounded-lg border bg-white px-2 py-1.5 text-[10px] font-mono text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500 ${
                      invalid ? "border-red-300" : "border-slate-200"
                    }`}
                  />
                  <input
                    value={attribute.value}
                    aria-label={__("Valor del atributo")}
                    onChange={(e) =>
                      updateCustomAttribute(attribute.id, { value: e.target.value })
                    }
                    placeholder="valor"
                    className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[10px] text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                  <button
                    type="button"
                    onClick={() => removeCustomAttribute(attribute.id)}
                    className="mt-0.5 rounded p-1 text-slate-600 hover:bg-red-50 hover:text-red-500"
                    title={__("Quitar atributo")}
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        <button
          type="button"
          onClick={addCustomAttribute}
          className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[9px] font-semibold text-slate-600 hover:border-indigo-300 hover:text-indigo-700"
        >
          <Plus className="h-3 w-3" />
          {__("Añadir atributo")}
        </button>
        {customAttributes.some(
          (attribute) =>
            attribute.name.trim() !== "" &&
            !isValidCustomAttributeName(attribute.name),
        ) && (
          <p className="text-[9px] font-medium text-red-600">
            {__("Solo se aceptan nombres que empiecen por data- o aria-.")}
          </p>
        )}
      </div>

      {canEditCode && (
        <div className="space-y-1.5">
          <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
            {__("CSS personalizado")}
          </label>
          <textarea
            value={s.customCss || ""}
            onChange={(e) => handleUpdateStyle({ customCss: e.target.value })}
            aria-label={__("CSS personalizado")}
            rows={5}
            className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-[11px] text-emerald-400 font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500 resize-none"
            placeholder="color: red; font-size: 20px;"
          />
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        <SelectControl
          label={__("Posición")}
          value={s.position || "static"}
          onChange={(v) => handleUpdateStyle({ position: v as any })}
          options={POSITION_OPTIONS}
        />
        <SpacingControl
          label={__("Z-Index")}
          value={s.zIndex || ""}
          onChange={(v) => handleUpdateStyle({ zIndex: v })}
          min={-100}
          max={9999}
        />
      </div>

      {/* Motion Effects & Scroll Animations */}
      <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
        <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block flex items-center gap-1">
          <Sparkles className="w-3 h-3 text-indigo-500" />
          {__("Efectos de Movimiento")}
        </span>

        <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-2">
          <span className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
            {__("Animación de entrada")}
          </span>
          <SelectControl
            label={__("Animación")}
            value={s.animationType || "none"}
            onChange={(v) => handleUpdateStyle({ animationType: v as any })}
            options={[
              { label: "Ninguna", value: "none" },
              { label: "Aparecer (Fade In)", value: "fadeIn" },
              { label: "Deslizar Arriba (Slide Up)", value: "slideUp" },
              { label: "Deslizar Abajo (Slide Down)", value: "slideDown" },
              { label: "Deslizar Izquierda (Slide Left)", value: "slideLeft" },
              { label: "Deslizar Derecha (Slide Right)", value: "slideRight" },
              { label: "Zoom In", value: "zoomIn" },
              { label: "Zoom Out", value: "zoomOut" },
            ]}
          />
          {s.animationType && s.animationType !== "none" && (
            <>
              <div className="grid grid-cols-2 gap-2">
                <MotionNumberField
                  label={__("Duración")}
                  value={parseInt(s.animationDuration || "800", 10).toString()}
                  onChange={(value) =>
                    handleUpdateStyle({
                      animationDuration: value === "" ? undefined : `${value}ms`,
                    })
                  }
                  min={100}
                  max={5000}
                  step={100}
                  suffix="ms"
                />
                <MotionNumberField
                  label={__("Retardo")}
                  value={parseInt(s.animationDelay || "0", 10).toString()}
                  onChange={(value) =>
                    handleUpdateStyle({
                      animationDelay: value === "" ? undefined : `${value}ms`,
                    })
                  }
                  min={0}
                  max={5000}
                  step={100}
                  suffix="ms"
                />
              </div>
              <SelectControl
                label={__("Activación")}
                value={s.animationTrigger || "load"}
                onChange={(v) => handleUpdateStyle({ animationTrigger: v as any })}
                options={[
                  { label: "Al cargar la página", value: "load" },
                  { label: "Al entrar en pantalla", value: "viewport" },
                ]}
              />
            </>
          )}
        </div>

        <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-2">
          <span className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
            {__("Efectos de scroll")}
          </span>
          <p className="text-[8px] leading-relaxed text-slate-600">
            {__("Los valores se interpolan según la posición del elemento en la ventana. Usa 0 para desactivar cada efecto.")}
          </p>
          <div className="grid grid-cols-2 gap-2">
            <MotionNumberField
              label={__("Vertical")}
              value={s.motionScrollVertical}
              onChange={(value) => handleUpdateStyle({ motionScrollVertical: value })}
              min={-400}
              max={400}
              step={10}
              placeholder="0"
              suffix="px"
            />
            <MotionNumberField
              label={__("Horizontal")}
              value={s.motionScrollHorizontal}
              onChange={(value) => handleUpdateStyle({ motionScrollHorizontal: value })}
              min={-400}
              max={400}
              step={10}
              placeholder="0"
              suffix="px"
            />
            <MotionNumberField
              label={__("Rotación")}
              value={s.motionScrollRotate}
              onChange={(value) => handleUpdateStyle({ motionScrollRotate: value })}
              min={-180}
              max={180}
              step={1}
              placeholder="0"
              suffix="deg"
            />
            <MotionNumberField
              label={__("Escala")}
              value={s.motionScrollScale}
              onChange={(value) => handleUpdateStyle({ motionScrollScale: value })}
              min={0.2}
              max={3}
              step={0.05}
              placeholder="1"
              suffix="x"
            />
            <MotionNumberField
              label={__("Desenfoque")}
              value={s.motionScrollBlur}
              onChange={(value) => handleUpdateStyle({ motionScrollBlur: value })}
              min={0}
              max={30}
              step={1}
              placeholder="0"
              suffix="px"
            />
            <MotionNumberField
              label={__("Transparencia")}
              value={s.motionScrollOpacity}
              onChange={(value) => handleUpdateStyle({ motionScrollOpacity: value })}
              min={0}
              max={1}
              step={0.05}
              placeholder="1"
            />
          </div>
        </div>

        <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-2">
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={s.motionParallax === "1"}
              onChange={(event) =>
                handleUpdateStyle({
                  motionParallax: event.target.checked ? "1" : undefined,
                })
              }
              className="rounded accent-indigo-600"
            />
            <span className="text-[10px] font-semibold text-slate-700">
              {__("Parallax")}
            </span>
          </label>
          {s.motionParallax === "1" && (
            <div className="grid grid-cols-2 gap-2">
              <MotionNumberField
                label={__("Intensidad")}
                value={s.motionParallaxSpeed || "0.5"}
                onChange={(value) =>
                  handleUpdateStyle({ motionParallaxSpeed: value })
                }
                min={-2}
                max={2}
                step={0.05}
                suffix="x"
              />
              <SelectControl
                label={__("Eje")}
                value={s.motionParallaxAxis || "y"}
                onChange={(v) =>
                  handleUpdateStyle({ motionParallaxAxis: v as "y" | "x" })
                }
                options={[
                  { label: "Vertical", value: "y" },
                  { label: "Horizontal", value: "x" },
                ]}
              />
            </div>
          )}
        </div>

        <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-2">
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={s.motionSticky === "1"}
              onChange={(event) =>
                handleUpdateStyle({
                  motionSticky: event.target.checked ? "1" : undefined,
                })
              }
              className="rounded accent-indigo-600"
            />
            <span className="text-[10px] font-semibold text-slate-700">
              {__("Sticky")}
            </span>
          </label>
          {s.motionSticky === "1" && (
            <MotionNumberField
              label={__("Separación superior")}
              value={s.motionStickyOffset || "0"}
              onChange={(value) => handleUpdateStyle({ motionStickyOffset: value })}
              min={0}
              max={600}
              step={1}
              suffix="px"
            />
          )}
        </div>

        <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-2">
          <span className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
            {__("Efectos de ratón")}
          </span>
          <div className="grid grid-cols-2 gap-2">
            <MotionNumberField
              label={__("3D Tilt")}
              value={s.motionMouseTilt}
              onChange={(value) => handleUpdateStyle({ motionMouseTilt: value })}
              min={0}
              max={45}
              step={1}
              placeholder="0"
              suffix="deg"
            />
            <MotionNumberField
              label={__("Mouse track")}
              value={s.motionMouseTrack}
              onChange={(value) => handleUpdateStyle({ motionMouseTrack: value })}
              min={0}
              max={100}
              step={1}
              placeholder="0"
              suffix="px"
            />
          </div>
        </div>

        <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-2">
          <span className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
            {__("Scroll snap")}
          </span>
          <SelectControl
            label={__("Tipo")}
            value={s.motionScrollSnap || "none"}
            onChange={(v) =>
              handleUpdateStyle({
                motionScrollSnap: v as "none" | "container" | "item",
              })
            }
            options={[
              { label: "Ninguno", value: "none" },
              { label: "Contenedor de snap", value: "container" },
              { label: "Punto de anclaje", value: "item" },
            ]}
          />
          {s.motionScrollSnap && s.motionScrollSnap !== "none" && (
            <div className="grid grid-cols-2 gap-2">
              <SelectControl
                label={__("Eje")}
                value={s.motionScrollSnapAxis || "y"}
                onChange={(v) =>
                  handleUpdateStyle({ motionScrollSnapAxis: v as "y" | "x" })
                }
                options={[
                  { label: "Vertical", value: "y" },
                  { label: "Horizontal", value: "x" },
                ]}
              />
              {s.motionScrollSnap === "item" && (
                <SelectControl
                  label={__("Alineación")}
                  value={s.motionScrollSnapAlign || "start"}
                  onChange={(v) =>
                    handleUpdateStyle({
                      motionScrollSnapAlign: v as "start" | "center" | "end",
                    })
                  }
                  options={[
                    { label: "Inicio", value: "start" },
                    { label: "Centro", value: "center" },
                    { label: "Fin", value: "end" },
                  ]}
                />
              )}
            </div>
          )}
        </div>

        <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-indigo-100 bg-indigo-50 px-2 py-2">
          <input
            type="checkbox"
            checked={!!s.motionMobile}
            onChange={(event) =>
              handleUpdateStyle({ motionMobile: event.target.checked })
            }
            className="mt-0.5 rounded accent-indigo-600"
          />
          <span>
            <span className="block text-[10px] font-semibold text-indigo-800">
              {__("Aplicar efectos en móvil")}
            </span>
            <span className="block text-[8px] leading-relaxed text-indigo-700/70">
              {__("Por defecto scroll, parallax, sticky y ratón se desactivan en pantallas pequeñas para no romper el responsive.")}
            </span>
          </span>
        </label>
      </div>

      <SelectControl
        label={__("Overflow")}
        value={s.overflow || "visible"}
        onChange={(v) => handleUpdateStyle({ overflow: v as any })}
        options={[
          { label: "Visible", value: "visible" },
          { label: "Oculto", value: "hidden" },
          { label: "Auto", value: "auto" },
          { label: "Scroll", value: "scroll" },
        ]}
      />

      <div className="border-t border-slate-200 pt-3 mt-3">
        <div className="flex items-center justify-between mb-2">
          <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">
            {__("Binding Dinámico WP")}
          </label>
          <button
            onClick={() => {
              setDynamicEnabled(!dynamicEnabled);
              if (dynamicEnabled) {
                onUpdateElement(element.id, {
                  dynamicBinding: undefined,
                });
              } else {
                onUpdateElement(element.id, {
                  dynamicBinding: {
                    enabled: true,
                    fieldKey: "post_title",
                    fallbackValue: "",
                  },
                });
              }
            }}
            className={`relative w-9 h-5 rounded-full transition-colors cursor-pointer ${
              dynamicEnabled ? "bg-indigo-500" : "bg-slate-300"
            }`}
          >
            <div
              className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${
                dynamicEnabled ? "translate-x-4" : "translate-x-0.5"
              }`}
            />
          </button>
        </div>
        {dynamicEnabled && element.dynamicBinding && (
          <div className="space-y-2">
            <SelectControl
              label={__("Campo")}
              value={element.dynamicBinding.fieldKey}
              onChange={(v) =>
                onUpdateElement(element.id, {
                  dynamicBinding: {
                    ...element.dynamicBinding!,
                    fieldKey: v as any,
                  },
                })
              }
              options={[
                { label: "Título del post", value: "post_title" },
                { label: "Autor", value: "post_author" },
                { label: "Fecha", value: "post_date" },
                { label: "Título del sitio", value: "site_title" },
                { label: "Meta personalizado", value: "custom_meta" },
                { label: "Woo · Nombre producto", value: "woo_title" },
                { label: "Woo · Precio", value: "woo_price" },
                { label: "Woo · SKU", value: "woo_sku" },
                { label: "Woo · Valoración", value: "woo_rating" },
                { label: "Woo · Stock", value: "woo_stock" },
                { label: "Woo · Cantidad stock", value: "woo_stock_qty" },
                { label: "Woo · Descripción corta", value: "woo_short_description" },
                { label: "Woo · Categorías", value: "woo_categories" },
              ]}
            />
            <div className="space-y-1.5">
              <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                {__("Valor de respaldo")}
              </label>
              <input
                type="text"
                value={element.dynamicBinding.fallbackValue}
                aria-label={__("Valor de respaldo")}
                onChange={(e) =>
                  onUpdateElement(element.id, {
                    dynamicBinding: {
                      ...element.dynamicBinding!,
                      fallbackValue: e.target.value,
                    },
                  })
                }
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
