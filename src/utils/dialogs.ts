import { __ } from "../i18n";

/**
 * Diálogos accesibles con API de promesas.
 *
 * Sustituyen a `window.confirm` / `window.prompt`. El store mantiene un único
 * diálogo activo y una cola; el host (`DialogHost`) lo pinta con
 * `useModalA11y`. Sin dependencias externas y sin acceso al DOM aquí.
 *
 * El estado vive en `globalThis` a propósito: `dialogs.ts` puede acabar
 * incluido en el chunk principal y en un chunk lazy (modales), y ambas copias
 * deben compartir la misma cola y los mismos listeners. Sin este singleton,
 * cerrar un diálogo en una copia no actualizaba el host de la otra.
 */

export type DialogKind = "confirm" | "prompt";

export interface ConfirmDialogOptions {
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}

export interface PromptDialogOptions {
  title: string;
  message?: string;
  label?: string;
  defaultValue?: string;
  placeholder?: string;
  required?: boolean;
  confirmLabel?: string;
  cancelLabel?: string;
}

export interface DialogState {
  id: number;
  kind: DialogKind;
  title: string;
  message?: string;
  label?: string;
  defaultValue?: string;
  placeholder?: string;
  required?: boolean;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}

type DialogResult = string | boolean | null;

interface PendingDialog extends DialogState {
  resolve: (value: DialogResult) => void;
}

interface DialogStore {
  nextId: number;
  active: PendingDialog | null;
  queue: PendingDialog[];
  listeners: Set<() => void>;
}

const STORE_KEY = "__velocityDialogStore";

function getStore(): DialogStore {
  const scope = globalThis as typeof globalThis & { [STORE_KEY]?: DialogStore };
  if (!scope[STORE_KEY]) {
    scope[STORE_KEY] = {
      nextId: 1,
      active: null,
      queue: [],
      listeners: new Set(),
    };
  }
  return scope[STORE_KEY];
}

function emit(): void {
  for (const listener of getStore().listeners) listener();
}

function pump(): void {
  const store = getStore();
  if (store.active || store.queue.length === 0) return;
  store.active = store.queue.shift() ?? null;
  emit();
}

function enqueue(
  dialog: Omit<DialogState, "id">,
  resolve: (value: DialogResult) => void,
): void {
  const store = getStore();
  store.queue.push({ ...dialog, id: store.nextId++, resolve });
  pump();
}

export function subscribeDialogs(listener: () => void): () => void {
  const store = getStore();
  store.listeners.add(listener);
  return () => {
    store.listeners.delete(listener);
  };
}

export function getActiveDialog(): DialogState | null {
  return getStore().active;
}

/** Resuelve el diálogo activo y continúa con la cola. */
export function finishDialog(value: DialogResult): void {
  const store = getStore();
  const current = store.active;
  if (!current) return;
  store.active = null;
  // Notifica el cierre SIEMPRE. `pump()` no emite si la cola está vacía, que
  // es justo el caso normal al cerrar el último diálogo.
  emit();
  try {
    current.resolve(value);
  } finally {
    pump();
  }
}

export function confirmDialog(options: ConfirmDialogOptions): Promise<boolean> {
  return new Promise((resolve) => {
    enqueue(
      {
        kind: "confirm",
        title: options.title,
        message: options.message,
        confirmLabel: options.confirmLabel,
        cancelLabel: options.cancelLabel,
        danger: options.danger === true,
      },
      (value) => resolve(value === true),
    );
  });
}

export function promptDialog(options: PromptDialogOptions): Promise<string | null> {
  return new Promise((resolve) => {
    enqueue(
      {
        kind: "prompt",
        title: options.title,
        message: options.message,
        label: options.label,
        defaultValue: options.defaultValue,
        placeholder: options.placeholder,
        required: options.required === true,
        confirmLabel: options.confirmLabel,
        cancelLabel: options.cancelLabel,
      },
      (value) => resolve(typeof value === "string" ? value : null),
    );
  });
}

/** Etiquetas por defecto, centralizadas para que el host no repita lógica. */
export function dialogCancelLabel(dialog: DialogState): string {
  return dialog.cancelLabel || __("Cancelar");
}

export function dialogConfirmLabel(dialog: DialogState): string {
  if (dialog.confirmLabel) return dialog.confirmLabel;
  return dialog.kind === "confirm" ? __("Confirmar") : __("Aceptar");
}
