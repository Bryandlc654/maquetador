# Changelog

Todas las fechas usan `YYYY-MM-DD`. El formato sigue Keep a Changelog y el
versionado del plugin.

## [Unreleased]

### Etapa 1A · Hardening de servidor y CI

- `save_page`, autosave y REST rechazan JSON inválido o ausente sin vaciar los
  elementos existentes.
- Redirects de formularios bloquean `//host`, `/\host` y esquemas peligrosos.
- La creación/edición de popups exige el permiso `templates`.
- Rate limit compartido también en el autosave REST.
- Tests PHP nuevos para payload y redirects.
- GitHub Actions: tests, build y ZIP como artefacto.
- README real, `PLAN-ETAPAS.md` y charters del equipo en `agents/`.

### Etapa 1B · Integridad de guardado

- Autosave por página con `isDirty`, snapshots, flush al cambiar y estado
  `idle/saving/saved/error`.
- Borradores locales restaurados, aviso al salir y copia de rescate.
- Dark mode base del editor y toggle en «Más».

### Etapa 2C · Design kit

- Export/import de design system, clases y variables con manifiesto y hash.
- Preview, estrategias Mantener/Sobrescribir/Copia y rollback atómico.
- Permisos, límite de tamaño, auditoría y modal accesible.
- `tests/wp/design-kit.php` (75 aserciones).

### Etapa 2A · Element Manager

- Activar/desactivar widgets por sitio con supresión del HTML publicado.
- Ocultación por rol solo en paleta/Finder; contenido publicado intacto.
- Widgets estructurales protegidos, contador de uso y aviso antes de desactivar.
- Modal accesible desde «Más», con búsqueda, pestañas, rollback y permisos.
- `tests/wp/element-manager.php` (20 aserciones).

## [1.0.0] — 2026-11-28

- Editor visual React con frontend SSR en PHP.
- 81 widgets, Theme Builder, popups, formularios, WooCommerce e i18n.
- CSS por página cacheado y frontend sin React.
