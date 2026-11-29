import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

/**
 * Preferencia de tema del editor (no del sitio).
 * - "system" sigue `prefers-color-scheme` en vivo.
 */
export type EditorTheme = "light" | "dark";
export type EditorThemePreference = EditorTheme | "system";

/** Atributo que consume src/editor-theme.css. */
export const EDITOR_THEME_ATTRIBUTE = "data-vbe-theme";
/** Clave de localStorage; con prefijo `velocita-` como el resto del editor. */
export const EDITOR_THEME_STORAGE_KEY = "velocita-editor-theme";

const DARK_QUERY = "(prefers-color-scheme: dark)";
const PREFERENCES: readonly EditorThemePreference[] = ["light", "dark", "system"];

// useLayoutEffect en cliente (aplica antes del primer paint) y useEffect en
// SSR para no romper el render en servidor.
const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

export function isEditorThemePreference(value: unknown): value is EditorThemePreference {
  return typeof value === "string" && (PREFERENCES as readonly string[]).includes(value);
}

/** Tema efectivo del sistema. Devuelve "light" si no hay `window`/`matchMedia`. */
export function getSystemEditorTheme(): EditorTheme {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return "light";
  try {
    return window.matchMedia(DARK_QUERY).matches ? "dark" : "light";
  } catch {
    return "light";
  }
}

export function resolveEditorTheme(preference: EditorThemePreference): EditorTheme {
  return preference === "system" ? getSystemEditorTheme() : preference;
}

/** Lee la preferencia guardada, con validación y fallback a "system". */
export function readEditorThemePreference(): EditorThemePreference {
  if (typeof window === "undefined") return "system";
  try {
    const stored = window.localStorage.getItem(EDITOR_THEME_STORAGE_KEY);
    return isEditorThemePreference(stored) ? stored : "system";
  } catch {
    return "system";
  }
}

function persistEditorThemePreference(preference: EditorThemePreference): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(EDITOR_THEME_STORAGE_KEY, preference);
  } catch {
    /* modo privado o cuota llena: seguimos en memoria */
  }
}

/** Escribe `data-vbe-theme` en <html>. Sin DOM (SSR) no hace nada. */
export function applyEditorTheme(theme: EditorTheme): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (!root) return;
  if (root.getAttribute(EDITOR_THEME_ATTRIBUTE) === theme) return;
  root.setAttribute(EDITOR_THEME_ATTRIBUTE, theme);
}

/**
 * Aplica el tema guardado antes de montar React (evita FOUC).
 * Llamar en main.tsx, junto a los `hydrate*`, antes de `createRoot(...).render`.
 */
export function initEditorTheme(): EditorThemePreference {
  const preference = readEditorThemePreference();
  applyEditorTheme(resolveEditorTheme(preference));
  return preference;
}

export interface UseEditorThemeResult {
  /** Preferencia elegida, incluido "system". */
  preference: EditorThemePreference;
  /** Tema efectivo ya resuelto ("light" | "dark"). */
  theme: EditorTheme;
  isDark: boolean;
  /** Persiste, aplica y actualiza el estado. */
  setPreference: (preference: EditorThemePreference) => void;
  /** Alterna claro/oscuro (si venía de "system", usa el tema resuelto). */
  toggleTheme: () => void;
  /** Ciclo claro → oscuro → sistema → claro. */
  cycleTheme: () => void;
}

export function useEditorTheme(): UseEditorThemeResult {
  const [preference, setPreferenceState] = useState<EditorThemePreference>(() => readEditorThemePreference());
  const [systemTheme, setSystemTheme] = useState<EditorTheme>(() => getSystemEditorTheme());

  // El setter necesita la preferencia actual sin recrear callbacks.
  const preferenceRef = useRef<EditorThemePreference>(preference);
  preferenceRef.current = preference;

  const theme: EditorTheme = preference === "system" ? systemTheme : preference;

  // Preferencia del SO en vivo. Solo se suscribe si hay `matchMedia`.
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    let query: MediaQueryList;
    try {
      query = window.matchMedia(DARK_QUERY);
    } catch {
      return;
    }
    const onChange = (event: MediaQueryListEvent) => {
      setSystemTheme(event.matches ? "dark" : "light");
    };
    setSystemTheme(query.matches ? "dark" : "light");

    if (typeof query.addEventListener === "function") {
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    }
    // Safari < 14 / navegadores antiguos
    query.addListener(onChange);
    return () => query.removeListener(onChange);
  }, []);

  // Sincroniza entre pestañas del editor.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const onStorage = (event: StorageEvent) => {
      if (event.key !== EDITOR_THEME_STORAGE_KEY) return;
      if (isEditorThemePreference(event.newValue)) setPreferenceState(event.newValue);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  useIsomorphicLayoutEffect(() => {
    applyEditorTheme(theme);
  }, [theme]);

  const setPreference = useCallback((next: EditorThemePreference) => {
    if (!isEditorThemePreference(next)) return;
    setPreferenceState(next);
    persistEditorThemePreference(next);
  }, []);

  const toggleTheme = useCallback(() => {
    const current = preferenceRef.current;
    const resolved = current === "system" ? getSystemEditorTheme() : current;
    setPreference(resolved === "dark" ? "light" : "dark");
  }, [setPreference]);

  const cycleTheme = useCallback(() => {
    const order: EditorThemePreference[] = ["light", "dark", "system"];
    const index = order.indexOf(preferenceRef.current);
    setPreference(order[(index + 1) % order.length]);
  }, [setPreference]);

  return {
    preference,
    theme,
    isDark: theme === "dark",
    setPreference,
    toggleTheme,
    cycleTheme,
  };
}
