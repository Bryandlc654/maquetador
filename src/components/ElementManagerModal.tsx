import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Boxes,
  Check,
  EyeOff,
  Loader2,
  Lock,
  RefreshCw,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import { ComponentRegistry } from "../core/registry/ComponentRegistry";
import { __, sprintf } from "../i18n";
import {
  STRUCTURAL_WIDGET_TYPES,
  useWidgetVisibilityStore,
} from "../store/widgetVisibilityStore";

interface ElementManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const GROUP_ORDER = [
  "Estructura",
  "Texto",
  "Medios",
  "Tema",
  "Dinamicos",
  "Formularios",
  "Navegacion",
  "Utilidades",
  "WooCommerce",
  "Popups",
];

function Toggle({
  id,
  checked,
  disabled,
  onChange,
  label,
  description,
  extra,
}: {
  id: string;
  checked: boolean;
  disabled?: boolean;
  onChange?: () => void;
  label: string;
  description?: string;
  extra?: string;
}) {
  const labelId = `${id}-label`;
  const descId = `${id}-desc`;
  return (
    <div className="flex items-start justify-between gap-3 px-3 py-2">
      <span className="min-w-0">
        <span id={labelId} className="block text-[11px] font-semibold text-slate-700">
          {label}
        </span>
        {description && (
          <span id={descId} className="mt-0.5 block text-[9px] leading-relaxed text-slate-400">
            {description}
          </span>
        )}
        {extra && (
          <span className="mt-1 flex flex-wrap items-center gap-1.5 text-[9px] font-medium text-slate-400">
            {extra}
          </span>
        )}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={labelId}
        aria-describedby={description ? descId : undefined}
        disabled={disabled}
        onClick={onChange}
        className={`relative mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
          checked ? "bg-indigo-600" : "bg-slate-300"
        } ${disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer"}`}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
            checked ? "translate-x-4" : "translate-x-0.5"
          }`}
        />
        <span className="sr-only">{checked ? __("Activado") : __("Desactivado")}</span>
      </button>
    </div>
  );
}

export function ElementManagerModal({ isOpen, onClose }: ElementManagerModalProps) {
  const configured = useWidgetVisibilityStore((state) => state.configured);
  const canEdit = useWidgetVisibilityStore((state) => state.canEdit);
  const storeDisabled = useWidgetVisibilityStore((state) => state.disabled);
  const storeHiddenRoles = useWidgetVisibilityStore((state) => state.hiddenRoles);
  const roles = useWidgetVisibilityStore((state) => state.roles);
  const usage = useWidgetVisibilityStore((state) => state.usage);
  const usageLoading = useWidgetVisibilityStore((state) => state.usageLoading);
  const usageError = useWidgetVisibilityStore((state) => state.usageError);
  const fetchUsage = useWidgetVisibilityStore((state) => state.fetchUsage);
  const saveVisibility = useWidgetVisibilityStore((state) => state.saveVisibility);

  const [tab, setTab] = useState<"site" | "role">("site");
  const [draftDisabled, setDraftDisabled] = useState<string[]>([]);
  const [draftHiddenRoles, setDraftHiddenRoles] = useState<Record<string, string[]>>({});
  const [roleSlug, setRoleSlug] = useState("");
  const [query, setQuery] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [pendingDisable, setPendingDisable] = useState<{
    type: string;
    label: string;
    count: number;
  } | null>(null);

  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const groups = useMemo(() => {
    const map = ComponentRegistry.getWidgetsByGroup();
    return Array.from(map.entries())
      .map(([title, items]) => ({ title, items }))
      .sort((a, b) => {
        const indexA = GROUP_ORDER.includes(a.title) ? GROUP_ORDER.indexOf(a.title) : 999;
        const indexB = GROUP_ORDER.includes(b.title) ? GROUP_ORDER.indexOf(b.title) : 999;
        return indexA - indexB;
      });
  }, []);

  const search = query.trim().toLowerCase();
  const visibleGroups = useMemo(
    () =>
      groups
        .map((group) => ({
          ...group,
          items: group.items.filter((widget) => {
            if (!search) return true;
            return [widget.label, widget.name, widget.desc, widget.group, String(widget.type)]
              .filter(Boolean)
              .join(" ")
              .toLowerCase()
              .includes(search);
          }),
        }))
        .filter((group) => group.items.length > 0),
    [groups, search],
  );

  const activeRole = roleSlug || roles[0]?.slug || "";
  const roleHidden = activeRole ? draftHiddenRoles[activeRole] || [] : [];

  useEffect(() => {
    if (!isOpen) return;
    const state = useWidgetVisibilityStore.getState();
    returnFocusRef.current = document.activeElement as HTMLElement | null;
    setDraftDisabled(state.disabled);
    setDraftHiddenRoles(state.hiddenRoles);
    setRoleSlug(state.roles[0]?.slug || "");
    setTab("site");
    setQuery("");
    setSaveError(null);
    setPendingDisable(null);
    void fetchUsage(true);

    const timer = window.setTimeout(() => closeRef.current?.focus(), 30);
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab" || !panelRef.current) return;
      const focusable = (Array.from(
        panelRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ) as HTMLElement[]).filter((element) => element.offsetParent !== null);
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("keydown", handleKeyDown);
      returnFocusRef.current?.focus?.();
    };
  }, [isOpen, fetchUsage]);

  const usageCount = useCallback(
    (type: string) => {
      if (usageLoading || !usage) return null;
      return usage.counts[type] || 0;
    },
    [usage, usageLoading],
  );

  const toggleSiteWidget = (type: string, label: string) => {
    if (!canEdit || STRUCTURAL_WIDGET_TYPES.has(type)) return;
    if (draftDisabled.includes(type)) {
      setDraftDisabled((current) => current.filter((item) => item !== type));
      if (pendingDisable?.type === type) setPendingDisable(null);
      return;
    }
    const count = usageCount(type) || 0;
    if (count > 0) {
      setPendingDisable({ type, label, count });
      return;
    }
    setDraftDisabled((current) => [...current, type]);
  };

  const toggleRoleWidget = (type: string) => {
    if (!canEdit || !activeRole || STRUCTURAL_WIDGET_TYPES.has(type)) return;
    setDraftHiddenRoles((current) => {
      const list = current[activeRole] || [];
      const next = list.includes(type)
        ? list.filter((item) => item !== type)
        : [...list, type];
      return { ...current, [activeRole]: next };
    });
  };

  const handleSave = async () => {
    if (!canEdit || saving) return;
    setSaving(true);
    setSaveError(null);
    const result = await saveVisibility(draftDisabled, draftHiddenRoles);
    setSaving(false);
    if (result.ok) {
      onClose();
      return;
    }
    const state = useWidgetVisibilityStore.getState();
    setDraftDisabled(state.disabled);
    setDraftHiddenRoles(state.hiddenRoles);
    setPendingDisable(null);
    setSaveError(result.message || __("No se pudo guardar el catálogo de widgets."));
  };

  const handleClose = () => {
    if (saving) return;
    setPendingDisable(null);
    onClose();
  };

  if (!isOpen) return null;

  const usageSummary = usageLoading
    ? __("Calculando uso en páginas…")
    : usageError
      ? usageError
      : usage
        ? `${sprintf(__("%d página(s) escaneadas"), usage.scanned)}${usage.limited ? __(" · límite de 100 alcanzado") : ""}`
        : "";

  const renderWidgets = (mode: "site" | "role") =>
    visibleGroups.map((group) => (
      <div key={group.title} className="mb-4">
        <h4 className="mb-1 px-3 text-[9px] font-bold uppercase tracking-widest text-slate-400">
          {group.title}
        </h4>
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          {group.items.map((widget) => {
            const type = String(widget.type);
            const label = widget.label || widget.name || type;
            const structural = STRUCTURAL_WIDGET_TYPES.has(type);
            const hiddenForSite = draftDisabled.includes(type);
            const hiddenForRole = roleHidden.includes(type);
            const checked = mode === "site" ? !hiddenForSite : !hiddenForRole && !hiddenForSite;
            const count = usageCount(type);
            const extra =
              mode === "site"
                ? structural
                  ? __("Estructural · siempre disponible")
                  : count === null
                    ? usageLoading
                      ? __("Calculando uso…")
                      : undefined
                    : count > 0
                      ? sprintf(__("Usado en %d página(s)"), count)
                      : __("Sin uso")
                : hiddenForSite
                  ? __("Desactivado en el sitio")
                  : undefined;
            return (
              <div key={`${mode}-${type}`} className="border-b border-slate-100 last:border-0">
                <Toggle
                  id={`wm-${mode}-${type}`}
                  checked={structural ? true : checked}
                  disabled={
                    !canEdit ||
                    structural ||
                    (mode === "role" && hiddenForSite) ||
                    (mode === "site" && usageLoading && !hiddenForSite)
                  }
                  onChange={() =>
                    mode === "site" ? toggleSiteWidget(type, label) : toggleRoleWidget(type)
                  }
                  label={label}
                  description={widget.desc || widget.group}
                  extra={extra}
                />
                {mode === "site" && pendingDisable?.type === type && (
                  <div role="alert" className="mx-3 mb-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5">
                    <p className="flex items-start gap-1.5 text-[10px] font-semibold text-amber-800">
                      <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                      <span>
                        {sprintf(
                          __("«%s» se usa en %d página(s). Si lo desactivas, su HTML dejará de mostrarse en el frontend, pero el JSON se conservará para reactivarlo."),
                          label,
                          pendingDisable.count,
                        )}
                      </span>
                    </p>
                    <div className="mt-2 flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setDraftDisabled((current) => [...current, type]);
                          setPendingDisable(null);
                        }}
                        className="rounded-md bg-amber-600 px-2 py-1 text-[9px] font-semibold text-white hover:bg-amber-700"
                      >
                        {__("Desactivar igualmente")}
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDisable(null)}
                        className="rounded-md border border-amber-300 px-2 py-1 text-[9px] font-semibold text-amber-800 hover:bg-amber-100"
                      >
                        {__("Cancelar")}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    ));

  return (
    <div
      className="fixed inset-0 z-[100000] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) handleClose();
      }}
      role="presentation"
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="element-manager-title"
        aria-describedby="element-manager-description"
        tabIndex={-1}
        className="flex max-h-[86vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
      >
        <header className="flex items-start gap-3 border-b border-slate-100 px-4 py-3">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-100 text-indigo-700">
            <Boxes className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="element-manager-title" className="text-sm font-bold text-slate-800">
              {__("Gestor de elementos")}
            </h2>
            <p id="element-manager-description" className="mt-0.5 text-[10px] leading-relaxed text-slate-500">
              {__("Controla qué widgets ofrece la paleta. Desactivar en el sitio también suprime su HTML publicado.")}
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={handleClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label={__("Cerrar Gestor de elementos")}
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="border-b border-slate-100 px-4 pt-3">
          <div role="tablist" aria-label={__("Alcance del catálogo")} className="flex gap-1">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "site"}
              onClick={() => setTab("site")}
              className={`rounded-t-lg border-b-2 px-3 py-2 text-[11px] font-semibold ${
                tab === "site"
                  ? "border-indigo-600 text-indigo-700"
                  : "border-transparent text-slate-500 hover:text-slate-700"
              }`}
            >
              {__("Todo el sitio")}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "role"}
              onClick={() => setTab("role")}
              className={`rounded-t-lg border-b-2 px-3 py-2 text-[11px] font-semibold ${
                tab === "role"
                  ? "border-indigo-600 text-indigo-700"
                  : "border-transparent text-slate-500 hover:text-slate-700"
              }`}
            >
              {__("Por rol")}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 py-3">
            <div className="relative min-w-[180px] flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={__("Buscar widget…")}
                aria-label={__("Buscar widget en el catálogo")}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-7 text-[11px] text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-600"
                  aria-label={__("Limpiar búsqueda")}
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
            {tab === "role" && (
              <select
                value={activeRole}
                onChange={(event) => setRoleSlug(event.target.value)}
                aria-label={__("Rol para ocultar widgets")}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-[11px] font-medium text-slate-700"
              >
                {roles.map((role) => (
                  <option key={role.slug} value={role.slug}>
                    {role.label}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={() => void fetchUsage(true)}
              disabled={usageLoading}
              className="flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1.5 text-[10px] font-semibold text-slate-500 hover:bg-slate-50 disabled:opacity-50"
            >
              {usageLoading ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <RefreshCw className="h-3 w-3" />
              )}
              {__("Actualizar uso")}
            </button>
          </div>

          <div className="mb-3 flex items-start gap-1.5 rounded-lg bg-slate-50 px-2.5 py-2 text-[9px] leading-relaxed text-slate-500">
            {tab === "site" ? (
              <>
                <EyeOff className="mt-0.5 h-3 w-3 shrink-0 text-slate-400" />
                <span>{__("Desactivar en el sitio quita el widget de la paleta y suprime su HTML publicado. Las instancias conservan su JSON.")}</span>
              </>
            ) : (
              <>
                <ShieldCheck className="mt-0.5 h-3 w-3 shrink-0 text-slate-400" />
                <span>{__("Ocultar por rol solo afecta a la paleta y al Finder de ese rol. El contenido publicado sigue renderizando.")}</span>
              </>
            )}
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-3">
          {!configured ? (
            <div className="px-4 py-10 text-center text-[11px] text-slate-500">
              {__("El catálogo no está disponible fuera de WordPress.")}
            </div>
          ) : !canEdit ? (
            <div role="alert" className="mx-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[10px] font-semibold text-amber-800">
              {__("Tu rol no puede modificar el catálogo de widgets. Los cambios que intentes guardar serán rechazados por el servidor.")}
            </div>
          ) : visibleGroups.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-8 text-center">
              <Search className="mx-auto mb-2 h-5 w-5 text-slate-300" />
              <p className="text-[11px] font-semibold text-slate-600">{__("Sin resultados")}</p>
              <p className="mt-1 text-[10px] text-slate-400">{__("Prueba con otro nombre o limpia la búsqueda.")}</p>
              <button
                type="button"
                onClick={() => setQuery("")}
                className="mt-2 text-[10px] font-semibold text-indigo-600 hover:text-indigo-800"
              >
                {__("Limpiar búsqueda")}
              </button>
            </div>
          ) : (
            renderWidgets(tab)
          )}
          {visibleGroups.length > 0 && (
            <p className="flex items-center gap-1.5 px-3 pt-1 text-[9px] text-slate-400">
              <Lock className="h-3 w-3" />
              {__("Section, Container, Template y Carousel son estructurales y no se pueden desactivar.")}
            </p>
          )}
        </div>

        <footer className="border-t border-slate-100 bg-slate-50 px-4 py-3">
          {saveError && (
            <p role="alert" className="mb-2 flex items-start gap-1.5 text-[10px] font-semibold text-red-600">
              <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
              {saveError}
            </p>
          )}
          {usageError && !saveError && (
            <p className="mb-2 text-[9px] text-amber-700">
              {__("El contador de uso no está disponible.")} {usageError}
            </p>
          )}
          <div className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-1 text-[9px] text-slate-400" aria-live="polite">
              {usageSummary}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleClose}
                disabled={saving}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[10px] font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-50"
              >
                {__("Cancelar")}
              </button>
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={!canEdit || saving}
                className="flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-[10px] font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {saving ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
                {saving ? __("Guardando…") : __("Guardar catálogo")}
              </button>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
