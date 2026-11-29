import { useEffect, useState } from "react";

export type EditorDirection = "ltr" | "rtl";

/**
 * Dirección del editor.
 *
 * Prioridad:
 * 1. `window.velocita_wp_config.is_rtl` (lo publica PHP).
 * 2. `dir` en <html> o <body> (contenedor del editor).
 * 3. LTR.
 *
 * No toca el canvas: el shell hereda `dir` y el contenido del sitio conserva
 * la dirección que le corresponda.
 */
export function detectEditorDirection(): EditorDirection {
  if (typeof window === "undefined" || typeof document === "undefined") return "ltr";

  const config = (window as unknown as { velocita_wp_config?: { is_rtl?: unknown } }).velocita_wp_config;
  if (config?.is_rtl === true) return "rtl";

  const rootDir = document.documentElement.getAttribute("dir");
  if (rootDir === "rtl") return "rtl";

  const bodyDir = document.body?.getAttribute("dir");
  if (bodyDir === "rtl") return "rtl";

  // Contenedor PHP donde se monta React (puede llevar dir="rtl" propio).
  for (const id of ["velocita-builder-root", "root"]) {
    const mount = document.getElementById(id);
    if (mount?.getAttribute("dir") === "rtl") return "rtl";
  }

  return "ltr";
}

/**
 * Observa cambios de `dir` (por si PHP hidrata el contenedor después del
 * montaje) y devuelve la dirección vigente. SSR-safe.
 */
export function useEditorDirection(): EditorDirection {
  const [direction, setDirection] = useState<EditorDirection>(() => detectEditorDirection());

  useEffect(() => {
    if (typeof window === "undefined" || typeof document === "undefined") return;
    const sync = () => setDirection(detectEditorDirection());
    sync();

    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["dir"] });
    if (document.body) {
      observer.observe(document.body, { attributes: true, attributeFilter: ["dir"] });
    }
    for (const id of ["velocita-builder-root", "root"]) {
      const mount = document.getElementById(id);
      if (mount) observer.observe(mount, { attributes: true, attributeFilter: ["dir"] });
    }
    return () => observer.disconnect();
  }, []);

  return direction;
}
