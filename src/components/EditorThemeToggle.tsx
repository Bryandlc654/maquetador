import { Monitor, Moon, Sun } from "lucide-react";
import { __ } from "../i18n";
import { useEditorTheme, type EditorThemePreference } from "../hooks/useEditorTheme";

export interface EditorThemeToggleProps {
  /**
   * "toggle" (por defecto): claro ↔ oscuro, con aria-pressed.
   * "cycle": claro → oscuro → sistema. Al no ser binario no expone
   * aria-pressed; anuncia el siguiente estado en aria-label.
   */
  mode?: "toggle" | "cycle";
  /** Muestra el texto junto al icono (el menú Más suele ir solo con icono). */
  showLabel?: boolean;
  className?: string;
}

const STATE_LABEL: Record<EditorThemePreference, string> = {
  light: "Tema claro",
  dark: "Tema oscuro",
  system: "Tema del sistema",
};

const NEXT_PREFERENCE: Record<EditorThemePreference, EditorThemePreference> = {
  light: "dark",
  dark: "system",
  system: "light",
};

/**
 * Botón de tema del editor. Autónomo: gestiona su estado con useEditorTheme,
 * así que puede colocarse en el menú "Más" del Header sin props.
 * Requiere que el contenedor raíz tenga la clase "vbe-shell".
 */
export function EditorThemeToggle({ mode = "toggle", showLabel = false, className }: EditorThemeToggleProps) {
  const { preference, theme, isDark, toggleTheme, cycleTheme } = useEditorTheme();

  const isCycle = mode === "cycle";
  const Icon = isCycle && preference === "system" ? Monitor : isDark ? Moon : Sun;

  const label = isCycle
    ? `${__(STATE_LABEL[preference])}. ${__("Cambiar a")} ${__(STATE_LABEL[NEXT_PREFERENCE[preference]])}`
    : isDark
      ? __("Desactivar tema oscuro")
      : __("Activar tema oscuro");

  return (
    <button
      type="button"
      className={`vbe-theme-toggle ${className ?? ""}`.trim()}
      // El botón no envía formularios ni cierra menús por sí mismo: el
      // contenedor decide (Header cierra al hacer clic en un HeaderMenuItem).
      onClick={isCycle ? cycleTheme : toggleTheme}
      aria-label={label}
      aria-pressed={isCycle ? undefined : isDark}
      title={isCycle ? label : `${label} (${isDark ? __("oscuro") : __("claro")})`}
      data-vbe-theme-toggle=""
      data-vbe-theme-state={preference}
      data-vbe-theme-resolved={theme}
    >
      <Icon className="vbe-theme-toggle__icon" aria-hidden="true" focusable="false" />
      {showLabel && <span className="vbe-theme-toggle__label">{__(STATE_LABEL[preference])}</span>}
    </button>
  );
}

export default EditorThemeToggle;
