import { __ } from "../../i18n";

/** Banda superior mientras se edita un componente reutilizable. */
export function ComponentEditingBanner({
  title,
  onSave,
  onExit,
}: {
  title: string;
  onSave: () => void;
  onExit: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-amber-200 bg-amber-50 px-4 py-2 text-[11px] text-amber-900">
      <div className="flex items-center gap-2">
        <span className="rounded bg-amber-200 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider">
          {__("Editando componente")}
        </span>
        <strong>{title}</strong>
        <span className="text-amber-800/70">
          {__("Los cambios se aplican a todas las instancias al guardar.")}
        </span>
      </div>
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={onSave}
          className="rounded-lg bg-amber-600 px-3 py-1 text-[10px] font-semibold text-white hover:bg-amber-700"
        >
          {__("Guardar componente")}
        </button>
        <button
          type="button"
          onClick={onExit}
          className="rounded-lg border border-amber-300 px-3 py-1 text-[10px] font-semibold text-amber-800 hover:bg-amber-100"
        >
          {__("Salir sin guardar")}
        </button>
      </div>
    </div>
  );
}

/** Banda superior mientras se edita una plantilla enlazada. */
export function TemplateEditingBanner({
  title,
  onSave,
  onExit,
}: {
  title: string;
  onSave: () => void;
  onExit: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-sky-200 bg-sky-50 px-4 py-2 text-[11px] text-sky-900">
      <div className="flex items-center gap-2">
        <span className="rounded bg-sky-200 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider">
          {__("Editando plantilla")}
        </span>
        <strong>{title}</strong>
        <span className="text-sky-800/70">
          {__("Las plantillas enlazadas se actualizan al guardar.")}
        </span>
      </div>
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={onSave}
          className="rounded-lg bg-sky-600 px-3 py-1 text-[10px] font-semibold text-white hover:bg-sky-700"
        >
          {__("Guardar plantilla")}
        </button>
        <button
          type="button"
          onClick={onExit}
          className="rounded-lg border border-sky-300 px-3 py-1 text-[10px] font-semibold text-sky-800 hover:bg-sky-100"
        >
          {__("Salir sin guardar")}
        </button>
      </div>
    </div>
  );
}
