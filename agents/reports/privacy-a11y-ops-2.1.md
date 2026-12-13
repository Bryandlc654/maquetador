# Privacidad, accesibilidad móvil y operación — 2.1

## Cambios

**A/B (retención)** — `includes/features/ab-testing.php`
- Cron diario `velocita_builder_ab_stats_cleanup` que purga filas de
  `velocita_ab_stats` cuyo `experiment_id` ya no existe, está en papelera o
  perdió la configuración (variante/objetivo). Conserva activos y pausados.
- `trashed_post` y `before_delete_post`: al enviar a papelera o borrar el
  control se borran sus métricas y el meta inverso de la variante. El meta del
  experimento se conserva y `untrashed_post` reconstruye el índice inverso al
  restaurar. Auditoría del volumen purgado.

**Formularios (exportación/DSAR)** — `includes/features/forms.php`
- CSV por streaming (sin archivos temporales) con columnas: id, formulario,
  página, email, fecha, IP, user agent y valores JSON. Neutraliza fórmulas
  (`= + - @`, tab/CR) para evitar CSV injection.
- `admin_post_velocita_export_submissions` (GET/POST, nonce,
  `manage_options`): exporta todo o filtra por email. Salida `text/csv`,
  `nosniff`, `no-referrer`, sin caché.
- `admin_post_velocita_delete_submissions_email` (solo POST, nonce,
  `manage_options`, casilla de confirmación): borra filas por email y solo
  archivos dentro de `velocita-private`; las URLs públicas antiguas quedan
  intactas. Búsqueda `LOWER(email)` y bucle con corte anti-bloqueo.
- Pantalla de envíos: botones de exportación total, exportar por email y
  eliminar por email con confirmación; avisos de resultado. Retención/purga
  existentes sin cambios.

**Admin móvil** — `assets/admin-ui.css` (+ markup mínimo en
`includes/core/permissions.php`)
- A ≤782 px la matriz de roles pasa a tarjetas apiladas: cabecera de rol y una
  fila por permiso con etiqueta visible (`data-label`) y checkbox de 24×24 px;
  filas de 44 px. Se elimina el sticky/scroll horizontal solo en móvil. En
  desktop no cambia nada. Se añadieron roles ARIA explícitos porque
  `display:block` retira la semántica nativa de tabla.
- Estilos de la rejilla DSAR (2 columnas, 1 columna a ≤960 px).

**Operación** — `.github/dependabot.yml` (npm y GitHub Actions, semanal,
agrupados minor/patch) y `SECURITY.md` (alcance, reporte privado, HSTS/CSP,
MCP/Application Passwords, retención y DSAR).

## Tests

- `php -l` correcto en los PHP modificados y nuevos.
- `php tests/php/unit.php`: **90 OK, 0 fallidos** (nuevo caso de CSV
  injection).
- `npm run verify:principles`: **46/46** (incluye lint de 43 PHP).
- Nuevos tests WP (no ejecutados: no hay WordPress/Docker local):
  - `tests/wp/ab-retention.php`: cron, conservación, huérfanos 404, papelera,
    restauración y borrado definitivo.
  - `tests/wp/forms-dsar.php`: búsqueda por email, 8 columnas CSV, export
    filtrado, borrado por email, archivo privado eliminado y público intacto.
  - Ejecutar en staging: `wp eval-file tests/wp/<archivo>.php --user=<admin>`.
- E2E de accesibilidad móvil no ejecutado (requiere navegador y sitio).

## Riesgos

- El layout móvil usa `display:block`; los roles ARIA mitigan la pérdida de
  semántica, pero conviene validarlo con lector de pantalla real.
- La limpieza A/B considera huérfano un experimento sin meta o con meta
  corrupta; si se borra el meta manualmente, sus métricas se pierden.
- El nonce de exportación viaja en la URL (patrón WordPress `admin-post`); no
  se registra el email en auditoría, solo el recuento.
- Los tests WP crean/borran contenido y métricas: solo en sitio de pruebas.

Sin commit, deploy ni SSH.
