import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Boxes,
  Braces,
  Check,
  Download,
  FileJson,
  Info,
  Layers,
  Package,
  Palette,
  RefreshCw,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react";
import { __ } from "../i18n";
import { useThemeStore } from "../store/themeStore";
import { useClassesStore } from "../store/classesStore";
import { useVariablesStore } from "../store/variablesStore";

type Strategy = "keep" | "overwrite" | "copy";
type SectionKey = "designSystem" | "classes" | "variables";
type PreviewStatus = "added" | "changed" | "equal" | "copied" | "removed" | "kept";

interface KitManifest {
  schema?: string;
  version?: number;
  generatedAt?: string;
  origin?: string;
  counts?: Record<string, number>;
  hash?: string;
}

interface PreviewItem {
  group?: string;
  id: string;
  label?: string;
  status: PreviewStatus;
}

interface SectionPreview {
  strategy: Strategy;
  counts: Record<string, number>;
  items: PreviewItem[];
  truncated?: boolean;
}

interface PreviewData {
  manifest?: KitManifest;
  sections: Record<SectionKey, SectionPreview>;
  hasChanges: boolean;
  empty: boolean;
  warnings?: string[];
}

interface AppliedData {
  designSystem: unknown;
  classes: unknown;
  variables: unknown;
}

interface ApplyData {
  message: string;
  hasChanges: boolean;
  applied: AppliedData;
  backup?: boolean;
}

const MAX_BYTES = 5 * 1024 * 1024;

const STRATEGIES: Array<{ id: Strategy; label: string; description: string }> = [
  {
    id: "keep",
    label: __("Mantener"),
    description: __("No toca esta sección en el destino."),
  },
  {
    id: "overwrite",
    label: __("Sobrescribir"),
    description: __("El kit reemplaza esta sección. Lo que no venga en el kit se elimina."),
  },
  {
    id: "copy",
    label: __("Copia"),
    description: __("Conserva el destino y añade lo nuevo. Los conflictos usan -copy-2 y remapean referencias."),
  },
];

const DEFAULT_STRATEGIES: Record<SectionKey, Strategy> = {
  designSystem: "keep",
  classes: "keep",
  variables: "keep",
};

const SECTION_LABELS: Record<SectionKey, string> = {
  designSystem: __("Design system"),
  classes: __("Clases globales"),
  variables: __("Variables"),
};

const SECTION_ICONS: Record<SectionKey, React.ElementType> = {
  designSystem: Palette,
  classes: Boxes,
  variables: Braces,
};

const GROUP_LABELS: Record<string, string> = {
  colors: __("Colores"),
  fontOptions: __("Fuentes"),
  spacing: __("Espaciado"),
  radii: __("Radios"),
  shadows: __("Sombras"),
  fonts: __("Tipografía global"),
  themeStyle: __("Theme style"),
  site: __("Sitio"),
};

const STATUS_LABELS: Record<PreviewStatus, string> = {
  added: __("Nuevo"),
  changed: __("Cambiado"),
  equal: __("Igual"),
  copied: __("Copia"),
  removed: __("Se elimina"),
  kept: __("Se mantiene"),
};

const STATUS_CLASSES: Record<PreviewStatus, string> = {
  added: "bg-emerald-100 text-emerald-700",
  changed: "bg-amber-100 text-amber-700",
  equal: "bg-slate-100 text-slate-500",
  copied: "bg-indigo-100 text-indigo-700",
  removed: "bg-red-100 text-red-700",
  kept: "bg-slate-100 text-slate-500",
};

const COUNT_LABELS: Array<{ key: string; label: string }> = [
  { key: "colors", label: __("Colores") },
  { key: "fontOptions", label: __("Fuentes") },
  { key: "spacing", label: __("Espaciado") },
  { key: "radii", label: __("Radios") },
  { key: "shadows", label: __("Sombras") },
  { key: "classes", label: __("Clases") },
  { key: "variables", label: __("Variables") },
];

const fieldClass =
  "w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500";

async function callAjax(action: string, fields: Record<string, string>): Promise<any> {
  const config = (window as any).velocita_wp_config;
  if (!config?.ajax_url || !config?.nonce) {
    throw new Error(
      __("El design kit necesita ejecutarse dentro de WordPress con una sesión válida."),
    );
  }

  const formData = new FormData();
  formData.append("action", action);
  formData.append("nonce", config.nonce);
  for (const [key, value] of Object.entries(fields)) {
    formData.append(key, value);
  }

  const response = await fetch(config.ajax_url, { method: "POST", body: formData });
  let payload: any = null;
  try {
    payload = await response.json();
  } catch {
    throw new Error(`${__("Respuesta no válida del servidor")} (${response.status}).`);
  }

  if (!response.ok || !payload?.success) {
    throw new Error(
      payload?.data?.message || `${__("Error del servidor")} (${response.status}).`,
    );
  }
  return payload.data;
}

function downloadJson(data: unknown, filename: string) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

function statusCount(counts: Record<string, number>, status: PreviewStatus): number {
  return Number(counts?.[status] || 0);
}

function countSummary(counts: Record<string, number>): string {
  const parts: string[] = [];
  for (const status of ["added", "changed", "copied", "removed", "kept", "equal"] as PreviewStatus[]) {
    const value = statusCount(counts, status);
    if (value > 0) parts.push(`${value} ${STATUS_LABELS[status].toLowerCase()}`);
  }
  return parts.join(" · ");
}

export function DesignKitModal({
  isOpen,
  onClose,
  canExport,
  canImport,
}: {
  isOpen: boolean;
  onClose: () => void;
  canExport: boolean;
  canImport: boolean;
}) {
  const design = useThemeStore((state) => state.design);
  const classes = useClassesStore((state) => state.classes);
  const variables = useVariablesStore((state) => state.variables);

  const [tab, setTab] = useState<"export" | "import">("export");
  const [exportState, setExportState] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportManifest, setExportManifest] = useState<KitManifest | null>(null);

  const [file, setFile] = useState<{ name: string; raw: string; size: number } | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [strategies, setStrategies] = useState<Record<SectionKey, Strategy>>({ ...DEFAULT_STRATEGIES });
  const [preview, setPreview] = useState<PreviewData | null>(null);
  const [previewState, setPreviewState] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [applyState, setApplyState] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [applyError, setApplyError] = useState<string | null>(null);
  const [applyMessage, setApplyMessage] = useState<string | null>(null);

  const dialogRef = useRef<HTMLDivElement>(null);
  const previewRequest = useRef(0);

  const localCounts = useMemo(
    () => ({
      colors: design.colors.length,
      fontOptions: design.fontOptions.length,
      spacing: design.spacing.length,
      radii: design.radii.length,
      shadows: design.shadows.length,
      classes: classes.length,
      variables: variables.length,
    }),
    [design, classes, variables],
  );

  useEffect(() => {
    if (isOpen) return;
    setTab("export");    setExportState("idle");
    setExportError(null);
    setExportManifest(null);
    setFile(null);
    setFileError(null);
    setStrategies({ ...DEFAULT_STRATEGIES });
    setPreview(null);
    setPreviewState("idle");
    setPreviewError(null);
    setApplyState("idle");
    setApplyError(null);
    setApplyMessage(null);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    setTab(canExport ? "export" : "import");
  }, [isOpen, canExport]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    const timer = setTimeout(() => dialogRef.current?.focus(), 0);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      clearTimeout(timer);
    };
  }, [isOpen, onClose]);

  const runPreview = useCallback(async (raw: string, selected: Record<SectionKey, Strategy>) => {
    const requestId = ++previewRequest.current;
    setPreviewState("loading");
    setPreviewError(null);
    try {
      const data = (await callAjax("velocita_import_design_kit", {
        mode: "preview",
        kit: raw,
        strategies: JSON.stringify(selected),
      })) as PreviewData;
      if (requestId !== previewRequest.current) return;
      setPreview(data);
      setPreviewState("success");
    } catch (error: any) {
      if (requestId !== previewRequest.current) return;
      setPreview(null);
      setPreviewState("error");
      setPreviewError(error?.message || __("No se pudo leer el design kit."));
    }
  }, []);

  useEffect(() => {
    if (!isOpen || tab !== "import" || !file) return;
    const timer = setTimeout(() => {
      void runPreview(file.raw, strategies);
    }, 250);
    return () => clearTimeout(timer);
  }, [isOpen, tab, file, strategies, runPreview]);

  if (!isOpen) return null;

  const resetApplyState = () => {
    setApplyState("idle");
    setApplyError(null);
    setApplyMessage(null);
  };

  const handleExport = async () => {
    if (!canExport) return;
    setExportState("loading");
    setExportError(null);
    setExportManifest(null);
    try {
      const data = await callAjax("velocita_export_design_kit", {});
      downloadJson(data.kit, data.filename || "velocita-design-kit.json");
      setExportManifest(data.kit?.manifest || null);
      setExportState("success");
    } catch (error: any) {
      setExportState("error");
      setExportError(error?.message || __("No se pudo exportar el design kit."));
    }
  };

  const handleFile = async (selectedFile?: File) => {
    resetApplyState();
    setPreview(null);
    setPreviewError(null);
    setPreviewState("idle");
    if (!selectedFile) return;

    if (selectedFile.size > MAX_BYTES) {
      setFile(null);
      setFileError(__("El archivo supera el límite de 5 MB."));
      return;
    }

    try {
      const raw = await selectedFile.text();
      if (raw.length > MAX_BYTES) {
        throw new Error(__("El archivo supera el límite de 5 MB."));
      }
      const parsed = JSON.parse(raw);
      if (!parsed || parsed.schema !== "velocita-design-kit") {
        throw new Error(__("El archivo no es un design kit de Velocita (esquema incorrecto)."));
      }
      if (Number(parsed.version) !== 1) {
        throw new Error(__("La versión del design kit no es compatible."));
      }
      setFile({ name: selectedFile.name, raw, size: selectedFile.size });
      setFileError(null);
      setStrategies({ ...DEFAULT_STRATEGIES });
    } catch (error: any) {
      setFile(null);
      setFileError(
        error instanceof SyntaxError
          ? __("El archivo no contiene un JSON válido.")
          : error?.message || __("No se pudo leer el archivo."),
      );
    }
  };

  const changeStrategy = (section: SectionKey, strategy: Strategy) => {
    resetApplyState();
    setStrategies((current) => ({ ...current, [section]: strategy }));
  };

  const handleApply = async () => {
    if (!file || !canImport || !preview?.hasChanges || preview.empty) return;
    setApplyState("loading");
    setApplyError(null);
    setApplyMessage(null);
    try {
      const data = (await callAjax("velocita_import_design_kit", {
        mode: "apply",
        kit: file.raw,
        strategies: JSON.stringify(strategies),
      })) as ApplyData;

      if (data.applied?.designSystem) {
        useThemeStore.getState().replaceDesignSystem(data.applied.designSystem);
      }
      if (Array.isArray(data.applied?.classes)) {
        useClassesStore.getState().replaceClasses(data.applied.classes);
      }
      if (Array.isArray(data.applied?.variables)) {
        useVariablesStore.getState().replaceVariables(data.applied.variables);
      }

      setApplyState("success");
      setApplyMessage(
        data.hasChanges
          ? data.message || __("Design kit aplicado correctamente.")
          : data.message || __("No había cambios que aplicar."),
      );
    } catch (error: any) {
      setApplyState("error");
      setApplyError(error?.message || __("No se pudo aplicar el design kit. No se escribió nada."));
    }
  };

  const canApply =
    canImport &&
    !!file &&
    !!preview &&
    previewState === "success" &&
    preview.hasChanges &&
    !preview.empty &&
    applyState !== "loading" &&
    applyState !== "success";

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/50 p-4 pt-10"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="vb-design-kit-title"
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl outline-none"
      >
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-5 py-3">
          <div className="flex items-center space-x-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-100 text-indigo-600">
              <Package className="h-4 w-4" />
            </div>
            <div>
              <h2 id="vb-design-kit-title" className="text-sm font-bold text-slate-800">
                {__("Design kit")}
              </h2>
              <p className="text-[10px] text-slate-500">
                {__("Tokens, tipografía, theme style, clases y variables. Sin páginas ni plantillas.")}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-600"
            aria-label={__("Cerrar")}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center gap-1 border-b border-slate-100 px-5 pt-2" role="tablist" aria-label={__("Design kit")}>
          {([
            { id: "export", label: __("Exportar"), icon: Download },
            { id: "import", label: __("Importar"), icon: Upload },
          ] as const).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls={`vb-design-kit-panel-${item.id}`}
                id={`vb-design-kit-tab-${item.id}`}
                onClick={() => setTab(item.id)}
                className={`flex items-center gap-1.5 rounded-t-lg border-b-2 px-3 py-2 text-[11px] font-semibold ${
                  active
                    ? "border-indigo-500 text-indigo-700"
                    : "border-transparent text-slate-500 hover:text-slate-700"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          {tab === "export" ? (
            <div
              role="tabpanel"
              id="vb-design-kit-panel-export"
              aria-labelledby="vb-design-kit-tab-export"
              className="space-y-4"
            >
              {!canExport && (
                <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-800" role="alert">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{__("Necesitas los permisos de exportación y diseño global para descargar el design kit.")}</span>
                </div>
              )}

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="mb-3 flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <FileJson className="h-4 w-4" />
                  {__("Contenido del kit")}
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {COUNT_LABELS.map((item) => (
                    <div key={item.key} className="rounded-lg border border-slate-200 bg-white p-2.5">
                      <span className="block text-lg font-black text-slate-800">
                        {localCounts[item.key as keyof typeof localCounts] ?? 0}
                      </span>
                      <span className="text-[9px] uppercase tracking-wider text-slate-400">{item.label}</span>
                    </div>
                  ))}
                </div>
                <p className="mt-3 flex items-start gap-1.5 text-[10px] leading-relaxed text-slate-500">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                  <span>
                    {__("El manifiesto incluye esquema, versión, fecha, origen, conteos y hash. No se exportan páginas, plantillas, componentes, fuentes ni iconos.")}
                  </span>
                </p>
              </div>

              <button
                type="button"
                onClick={() => void handleExport()}
                disabled={!canExport || exportState === "loading"}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-[12px] font-semibold text-white transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {exportState === "loading" ? (
                  <ActivityIcon />
                ) : (
                  <Download className="h-4 w-4" />
                )}
                {exportState === "loading" ? __("Generando design kit...") : __("Descargar design kit (.json)")}
              </button>

              {exportState === "success" && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-[11px] text-emerald-800" role="status">
                  <div className="flex items-center gap-1.5 font-semibold">
                    <Check className="h-4 w-4" />
                    {__("Design kit descargado.")}
                  </div>
                  {exportManifest && (
                    <dl className="mt-2 grid grid-cols-1 gap-1 text-[10px] sm:grid-cols-2">
                      <div className="flex justify-between gap-2">
                        <dt className="text-emerald-700/70">{__("Origen")}</dt>
                        <dd className="truncate font-mono">{exportManifest.origin || "-"}</dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-emerald-700/70">{__("Fecha")}</dt>
                        <dd className="font-mono">{exportManifest.generatedAt || "-"}</dd>
                      </div>
                      <div className="flex justify-between gap-2 sm:col-span-2">
                        <dt className="text-emerald-700/70">Hash</dt>
                        <dd className="truncate font-mono">{exportManifest.hash || "-"}</dd>
                      </div>
                    </dl>
                  )}
                </div>
              )}

              {exportState === "error" && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-[11px] text-red-800" role="alert">
                  <div className="flex items-center gap-1.5 font-semibold">
                    <AlertTriangle className="h-4 w-4" />
                    {__("No se pudo exportar")}
                  </div>
                  <p className="mt-1">{exportError}</p>
                </div>
              )}
            </div>
          ) : (
            <div
              role="tabpanel"
              id="vb-design-kit-panel-import"
              aria-labelledby="vb-design-kit-tab-import"
              className="space-y-4"
            >
              {!canImport && (
                <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-800" role="alert">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{__("Necesitas los permisos de importación y diseño global para aplicar un design kit.")}</span>
                </div>
              )}

              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4">
                <label
                  htmlFor="vb-design-kit-file"
                  className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg py-3 text-center"
                >
                  <Upload className="h-6 w-6 text-slate-400" />
                  <span className="text-[11px] font-semibold text-slate-700">
                    {file ? file.name : __("Selecciona un archivo velocita-design-kit JSON")}
                  </span>
                  <span className="text-[9px] text-slate-400">
                    {file
                      ? `${(file.size / 1024).toFixed(1)} KB`
                      : __("Tamaño máximo 5 MB. Nada se escribe hasta pulsar Aplicar.")}
                  </span>
                  <input
                    id="vb-design-kit-file"
                    type="file"
                    accept="application/json,.json"
                    className="sr-only"
                    disabled={!canImport}
                    onChange={(event) => {
                      const selected = event.target.files?.[0];
                      void handleFile(selected);
                      event.target.value = "";
                    }}
                  />
                </label>
                {file && (
                  <div className="mt-2 flex justify-center">
                    <button
                      type="button"
                      onClick={() => {
                        setFile(null);
                        setPreview(null);
                        setPreviewState("idle");
                        setFileError(null);
                        resetApplyState();
                      }}
                      className="text-[9px] font-semibold text-slate-500 underline hover:text-slate-700"
                    >
                      {__("Quitar archivo")}
                    </button>
                  </div>
                )}
              </div>

              {fileError && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-[11px] text-red-800" role="alert">
                  <div className="flex items-center gap-1.5 font-semibold">
                    <AlertTriangle className="h-4 w-4" />
                    {fileError}
                  </div>
                </div>
              )}

              {!file && !fileError && (
                <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-[11px] text-slate-400">
                  <Layers className="mx-auto mb-2 h-7 w-7 text-slate-300" />
                  {__("Aún no hay un kit cargado. Elige un archivo para ver el resumen y la vista previa.")}
                </div>
              )}

              {file && (
                <>
                  {preview?.manifest && (
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <div className="mb-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        {__("Manifiesto")}
                      </div>
                      <dl className="grid grid-cols-1 gap-1 text-[10px] text-slate-600 sm:grid-cols-2">
                        <div className="flex justify-between gap-2">
                          <dt>{__("Esquema")}</dt>
                          <dd className="font-mono">{preview.manifest.schema || "-"} v{preview.manifest.version ?? "-"}</dd>
                        </div>
                        <div className="flex justify-between gap-2">
                          <dt>{__("Origen")}</dt>
                          <dd className="truncate font-mono">{preview.manifest.origin || "-"}</dd>
                        </div>
                        <div className="flex justify-between gap-2">
                          <dt>{__("Fecha")}</dt>
                          <dd className="font-mono">{preview.manifest.generatedAt || "-"}</dd>
                        </div>
                        <div className="flex justify-between gap-2">
                          <dt>Hash</dt>
                          <dd className="truncate font-mono">{preview.manifest.hash || "-"}</dd>
                        </div>
                      </dl>
                    </div>
                  )}

                  {previewState === "loading" && (
                    <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white p-4 text-[11px] text-slate-500" role="status">
                      <ActivityIcon />
                      {__("Calculando vista previa sin escribir nada...")}
                    </div>
                  )}

                  {previewState === "error" && (
                    <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-[11px] text-red-800" role="alert">
                      <div className="flex items-center gap-1.5 font-semibold">
                        <AlertTriangle className="h-4 w-4" />
                        {__("No se pudo validar el kit")}
                      </div>
                      <p className="mt-1">{previewError}</p>
                    </div>
                  )}

                  {previewState === "success" && preview && (
                    <>
                      {preview.empty && (
                        <div className="rounded-xl border border-slate-200 bg-white p-4 text-center text-[11px] text-slate-500" role="status">
                          {__("Nada que importar: el kit no contiene tokens, clases ni variables.")}
                        </div>
                      )}

                      {!preview.empty && (
                        <div className="space-y-3">
                          {(Object.keys(SECTION_LABELS) as SectionKey[]).map((section) => {
                            const sectionPreview = preview.sections[section];
                            if (!sectionPreview) return null;
                            const Icon = SECTION_ICONS[section];
                            return (
                              <div key={section} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                                <div className="flex flex-col gap-2 border-b border-slate-100 bg-slate-50 px-3 py-2 sm:flex-row sm:items-center sm:justify-between">
                                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700">
                                    <Icon className="h-3.5 w-3.5 text-indigo-500" />
                                    {SECTION_LABELS[section]}
                                  </div>
                                  <div className="flex items-center gap-1.5">
                                    <label className="sr-only" htmlFor={`vb-design-kit-strategy-${section}`}>
                                      {`${__("Estrategia para")} ${SECTION_LABELS[section]}`}
                                    </label>
                                    <select
                                      id={`vb-design-kit-strategy-${section}`}
                                      value={strategies[section]}
                                      onChange={(event) => changeStrategy(section, event.target.value as Strategy)}
                                      className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10px] font-semibold text-slate-700"
                                    >
                                      {STRATEGIES.map((strategy) => (
                                        <option key={strategy.id} value={strategy.id}>
                                          {strategy.label}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                </div>
                                <div className="px-3 py-2">
                                  <p className="text-[9px] text-slate-400">
                                    {STRATEGIES.find((strategy) => strategy.id === strategies[section])?.description}
                                  </p>
                                  <div className="mt-1.5 flex flex-wrap gap-1">
                                    {(["added", "changed", "copied", "removed", "kept", "equal"] as PreviewStatus[]).map((status) => {
                                      const value = statusCount(sectionPreview.counts, status);
                                      if (!value) return null;
                                      return (
                                        <span key={status} className={`rounded-full px-2 py-0.5 text-[9px] font-semibold ${STATUS_CLASSES[status]}`}>
                                          {value} {STATUS_LABELS[status].toLowerCase()}
                                        </span>
                                      );
                                    })}
                                    {countSummary(sectionPreview.counts) === "" && (
                                      <span className="text-[9px] text-slate-400">{__("Sin elementos")}</span>
                                    )}
                                  </div>
                                  {sectionPreview.items.length > 0 && (
                                    <div className="mt-2 max-h-36 overflow-y-auto rounded-lg border border-slate-100 bg-slate-50/60 p-1.5">
                                      <ul className="space-y-1">
                                        {sectionPreview.items.map((item, index) => (
                                          <li
                                            key={`${section}-${item.group || ""}-${item.id}-${index}`}
                                            className="flex items-center justify-between gap-2 rounded px-1.5 py-0.5 text-[9px]"
                                          >
                                            <span className="min-w-0 truncate text-slate-600">
                                              {item.group ? (
                                                <span className="mr-1 text-slate-400">{GROUP_LABELS[item.group] || item.group}:</span>
                                              ) : null}
                                              {item.label || item.id}
                                              <code className="ml-1 text-[8px] text-slate-400">{item.id}</code>
                                            </span>
                                            <span className={`shrink-0 rounded-full px-1.5 py-0.5 font-semibold ${STATUS_CLASSES[item.status] || STATUS_CLASSES.equal}`}>
                                              {STATUS_LABELS[item.status] || item.status}
                                            </span>
                                          </li>
                                        ))}
                                      </ul>
                                      {sectionPreview.truncated && (
                                        <p className="px-1.5 pt-1 text-[8px] text-slate-400">
                                          {__("Lista recortada; los conteos incluyen todos los elementos.")}
                                        </p>
                                      )}
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {preview.warnings && preview.warnings.length > 0 && (
                        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[10px] text-amber-800" role="status">
                          <div className="mb-1 flex items-center gap-1.5 font-semibold">
                            <AlertTriangle className="h-3.5 w-3.5" />
                            {__("Avisos")}
                          </div>
                          <ul className="list-disc space-y-1 pl-4">
                            {preview.warnings.map((warning, index) => (
                              <li key={index}>{warning}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {!preview.empty && !preview.hasChanges && (
                        <div className="rounded-xl border border-slate-200 bg-white p-3 text-center text-[11px] text-slate-500" role="status">
                          {__("Todo coincide con el destino. No hay nada que aplicar.")}
                        </div>
                      )}

                      {applyState === "success" && (
                        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-[11px] text-emerald-800" role="status">
                          <div className="flex items-center gap-1.5 font-semibold">
                            <Check className="h-4 w-4" />
                            {applyMessage || __("Design kit aplicado correctamente.")}
                          </div>
                          <p className="mt-1 text-[10px] text-emerald-700/80">
                            {__("Se guardó un backup del estado anterior en la opción velocita_design_kit_backup.")}
                          </p>
                        </div>
                      )}

                      {applyState === "error" && (
                        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-[11px] text-red-800" role="alert">
                          <div className="flex items-center gap-1.5 font-semibold">
                            <AlertTriangle className="h-4 w-4" />
                            {__("No se aplicó el design kit")}
                          </div>
                          <p className="mt-1">{applyError}</p>
                        </div>
                      )}
                    </>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-5 py-3">
          <span className="hidden text-[9px] text-slate-400 sm:block">
            {__("Los cambios se aplican solo al pulsar Aplicar. Cancelar no escribe nada.")}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
            >
              {applyState === "success" ? __("Cerrar") : __("Cancelar")}
            </button>
            {tab === "import" && (
              <button
                type="button"
                onClick={() => void handleApply()}
                disabled={!canApply}
                className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-1.5 text-[11px] font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {applyState === "loading" ? <ActivityIcon /> : <Check className="h-3.5 w-3.5" />}
                {applyState === "loading"
                  ? __("Aplicando...")
                  : applyState === "success"
                    ? __("Aplicado")
                    : __("Aplicar")}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function ActivityIcon() {
  return <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />;
}
