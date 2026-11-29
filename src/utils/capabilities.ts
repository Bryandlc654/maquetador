/**
 * Etapa 2D: el widget Shortcode solo se puede insertar si el usuario tiene la
 * capacidad `code` (la misma que expone `velocita_wp_config`).
 */
export function canUseCodeWidgets(): boolean {
  if (typeof window === "undefined") return true;
  const config = (window as any).velocita_wp_config;
  if (!config) return true; // Editor en desarrollo sin WordPress.
  return config.code_can_edit !== false && config.pages_can_edit_code !== false;
}
