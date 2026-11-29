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

### Etapa 1B · Integridad de guardado (en curso)

- Autosave con cambios reales, estado veraz y recuperación local de borradores.

## [1.0.0] — 2026-11-28

- Editor visual React con frontend SSR en PHP.
- 81 widgets, Theme Builder, popups, formularios, WooCommerce e i18n.
- CSS por página cacheado y frontend sin React.
