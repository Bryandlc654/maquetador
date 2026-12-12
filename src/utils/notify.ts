import React, { useSyncExternalStore } from "react";

/**
 * Notificaciones no bloqueantes del editor.
 *
 * Contrato: `notify()` puede llamarse desde cualquier modulo (hooks, stores o
 * componentes) y el host renderizado en `main.tsx` se encarga de mostrarlas.
 * No usa `alert()` para no bloquear el flujo de edición.
 */
export type NotifyKind = "info" | "success" | "warning" | "error";

export interface ToastItem {
  id: number;
  message: string;
  kind: NotifyKind;
}

let nextId = 1;
let items: ToastItem[] = [];
const listeners = new Set<() => void>();
const timers = new Map<number, ReturnType<typeof setTimeout>>();

function emit() {
  for (const listener of listeners) listener();
}

function clearTimer(id: number) {
  const timer = timers.get(id);
  if (timer) {
    clearTimeout(timer);
    timers.delete(id);
  }
}

export function dismissNotify(id: number) {
  clearTimer(id);
  const next = items.filter((item) => item.id !== id);
  if (next.length === items.length) return;
  items = next;
  emit();
}

export function notify(message: string, kind: NotifyKind = "info", timeout = 6000): number {
  const id = nextId++;
  items = [...items, { id, message, kind }];
  emit();
  if (timeout > 0) {
    timers.set(id, setTimeout(() => dismissNotify(id), timeout));
  }
  return id;
}

/** Atajo para los avisos de conflicto/espacio que requieren atencion. */
export function notifyWarning(message: string, timeout = 9000): number {
  return notify(message, "warning", timeout);
}

export function notifyError(message: string, timeout = 9000): number {
  return notify(message, "error", timeout);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  return items;
}

export function NotifyHost() {
  const toasts = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  if (toasts.length === 0) return null;

  return React.createElement(
    "div",
    {
      className: "vbe-toast-host",
      role: "region",
      "aria-label": "Notificaciones",
    },
    toasts.map((toast) =>
      React.createElement(
        "div",
        {
          key: toast.id,
          className: `vbe-toast vbe-toast--${toast.kind}`,
          role: toast.kind === "error" ? "alert" : "status",
          "aria-live": toast.kind === "error" ? "assertive" : "polite",
        },
        React.createElement("span", { className: "vbe-toast__text" }, toast.message),
        React.createElement(
          "button",
          {
            type: "button",
            className: "vbe-toast__close",
            "aria-label": "Cerrar aviso",
            onClick: () => dismissNotify(toast.id),
          },
          "\u00d7",
        ),
      ),
    ),
  );
}
