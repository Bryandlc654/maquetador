import { useLayoutEffect, useRef, type RefObject } from "react";

/**
 * Accesibilidad de modales del editor (sin lógica de negocio).
 *
 * - Foco inicial dentro del diálogo.
 * - Trampa de foco con Tab / Shift+Tab.
 * - Escape cierra (si hay `onClose`).
 * - Bloqueo de scroll del body (contador para modales apilados).
 * - Devuelve el foco al disparador al cerrar.
 *
 * Uso:
 *   const { dialogRef } = useModalA11y({ onClose });
 *   <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="...">
 * No añade listeners por render: el efecto depende solo de `open`.
 */

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "area[href]",
  "button:not([disabled])",
  "input:not([disabled]):not([type='hidden'])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "iframe",
  "summary",
  "[contenteditable='true']",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

interface UseModalA11yOptions {
  /** Si es false no se activa nada (modales con montaje condicional). */
  open?: boolean;
  /** Se llama con Escape. No se registra si no se pasa. */
  onClose?: () => void;
  /** Elemento que recibe el foco inicial; por defecto el primer focusable. */
  initialFocusRef?: RefObject<HTMLElement | null>;
}

// Contador de instancias abiertas: evita restaurar el overflow antes de tiempo
// cuando un modal se abre encima de otro.
let openModals = 0;
let savedBodyOverflow = "";

export function useModalA11y({ open = true, onClose, initialFocusRef }: UseModalA11yOptions = {}) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useLayoutEffect(() => {
    if (!open || typeof document === "undefined" || typeof window === "undefined") return;
    const dialog = dialogRef.current;
    if (!dialog) return;

    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const body = document.body;
    if (openModals === 0) {
      savedBodyOverflow = body.style.overflow;
      body.style.overflow = "hidden";
    }
    openModals += 1;
    const lockedOverflow = savedBodyOverflow;

    const focusables = (): HTMLElement[] => {
      const nodes: HTMLElement[] = [];
      dialog.querySelectorAll(FOCUSABLE_SELECTOR).forEach((node) => {
        if (!(node instanceof HTMLElement)) return;
        if (node.hidden || node.getAttribute("aria-hidden") === "true") return;
        if (node.getClientRects().length === 0) return;
        nodes.push(node);
      });
      return nodes;
    };

    // Espera a que el contenido del modal exista antes de mover el foco.
    const timer = window.setTimeout(() => {
      if (!dialog.isConnected) return;
      const active = document.activeElement;
      if (active instanceof HTMLElement && dialog.contains(active)) return;
      // Por defecto enfocamos el diálogo (tabIndex -1): evita que Enter active
      // por accidente una acción primaria. `initialFocusRef` permite apuntar a
      // un campo concreto.
      const target = initialFocusRef?.current ?? dialog;
      if (target && typeof target.focus === "function") target.focus();
    }, 0);

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        // Si el foco está en un diálogo anidado (p. ej. el popover del selector
        // de color), ese componente gestiona su propio Escape.
        const focused = document.activeElement;
        const origin = focused instanceof Element
          ? focused
          : event.target instanceof Element
            ? event.target
            : null;
        const nestedDialog = origin?.closest('[role="dialog"]');
        if (nestedDialog && nestedDialog !== dialog) return;
        event.preventDefault();
        onCloseRef.current?.();
        return;
      }
      if (event.key !== "Tab") return;

      const items = focusables();
      if (items.length === 0) {
        event.preventDefault();
        dialog.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement as HTMLElement | null;
      const inside = active ? dialog.contains(active) : false;

      if (!inside) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
        return;
      }
      if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);

    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("keydown", onKeyDown);
      openModals = Math.max(0, openModals - 1);
      if (openModals === 0) body.style.overflow = lockedOverflow;
      if (previousFocus && previousFocus.isConnected) {
        try {
          previousFocus.focus();
        } catch {
          /* el disparador pudo desmontarse */
        }
      }
    };
    // `initialFocusRef` es un ref estable; solo `open` debe re-ejecutar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  return { dialogRef };
}

export default useModalA11y;
