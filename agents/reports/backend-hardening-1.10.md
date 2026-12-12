# Backend hardening 1.10

## Archivos tocados
- `includes/core/post-types.php`
- `includes/core/element-index.php`
- `includes/features/theme-builder.php`
- `includes/render/css-generator.php`
- `includes/editor/ajax-design.php`
- `includes/editor/ajax-pages.php`
- `includes/editor/ajax-templates.php`
- `includes/features/forms.php`
- `includes/features/breakpoints.php`
- `includes/features/woocommerce.php`
- `includes/features/components.php`
- `includes/render/loop.php`
- `scripts/verify-principles.mjs` (solo actualiza el nombre del CPT verificado)
- `tests/php/unit.php`
- `tests/wp/backend-hardening.php` (nuevo)
- `agents/reports/backend-hardening-1.10.md`

## Cambios por punto
1. **Plantillas privadas**: `velocita_layout` pasa a `public=false`, `publicly_queryable=false`, `exclude_from_search=true`, `show_in_rest=false`, `rewrite=false`, manteniendo `show_ui` y menú. Filtros `wp_sitemaps_post_types` y `wp_sitemaps_posts_query_args`. Preview propio con `preview_post_link` + `velocita_preview_layout`, solo para usuarios con `edit_post`; el theme builder sigue leyendo layouts por `get_posts`.
2. **Precedencia**: `velocita_builder_find_matching_template()` guarda el primer catch-all como fallback y sigue buscando; devuelve la primera plantilla con condiciones coincidentes o el fallback. Orden por fecha intacto.
3. **CSS**: `velocita_builder_regenerate_all_css()` pagina de 200 en 200 con `fields=ids`, máximo 50 lotes (10.000), sin cargar todo en memoria y devuelve el total real. El AJAX usa ese contador.
4. **Accesibilidad de formularios**: ids `vb-field-{slug}` y `for` en labels; `aria-describedby` + id en ayudas; radios con `fieldset`/`legend`; checkbox con id/for; mensaje global con id y `aria-describedby` en el form. No cambian names, values ni payload.
5. **Privacidad de envíos**: borrado individual `admin_post` con nonce + `manage_options` (fila + archivos privados); purga diaria por cron con `velocita_forms_retention_days` (opción/filtro, 365 por defecto); paginación de 30 con total; migración explícita de URLs públicas a `uploads/velocita-private/` con confirmación, actualización del JSON y reporte de archivos ausentes. Rutas validadas con `realpath` dentro de uploads.
6. **Breakpoints**: `velocita_builder_sanitize_breakpoints()` sanea `name` (slug), `label` (texto) y `width` (240–3840), ordena por ancho y guarda con autoload false. El JS ya no usa `innerHTML`: crea nodos DOM y asigna `textContent`/`value`.
7. **CRM**: todas las claves de `$_POST` usan `wp_unslash()` + `?? ''`; las claves API se guardan con `autoload=false`.
8. **Conflictos**: `expected_modified` aceptado en save AJAX, autosave AJAX y REST. Si no coincide responde 409 `velocita_conflict` sin escribir. Las respuestas exitosas incluyen `modified` GMT.
9. **Nonces**: endpoint público `velocita_refresh_nonce` (con rate limit por IP) devuelve nonces de formulario y load-more. Ambos JS refrescan antes de enviar y reintentan una vez si fallan por nonce; si el endpoint no existe, continúan con el nonce actual.
10. **WooCommerce sin Woo**: `velocita_builder_woo_widget_types()` registra render nulos cuando Woo no está activo, evitando “Elemento desconocido” sin afectar otros tipos.
11. **Tests**: unitarios para sanitización de breakpoints, helper de id de campo, conflicto optimista y lista Woo; WP test nuevo para layout privado/REST/sitemap, preview, precedencia, CPT global, borrado privado y público, path traversal, purga y 409 AJAX/REST.

## Cierres añadidos
- CPT de widgets globales renombrado a `velocita_global` en registro, índice, componentes y AJAX. Migración one-time en `init` (`velocita_global_post_type_migrated`) actualiza `wp_posts.post_type` y limpia cachés de posts/globales sin borrar contenido.
- El borrado de envíos ahora elimina también archivos antiguos guardados como URL pública dentro de uploads, con validación `realpath` y bloqueo de traversal.

## Comandos y resultados
- `php -l` de todos los PHP tocados: sin errores.
- `php tests/php/unit.php`: **88 OK, 0 fallidos**.
- `node --check` sobre el JS inline extraído de formularios, loop y breakpoints: sin errores.
- Tests WP no ejecutados aquí (no hay WordPress instalado); quedan listos para `wp eval-file tests/wp/backend-hardening.php --user=<admin>`.

## Riesgos / pendientes
- La migración del CPT usa `$wpdb->update` directo (sin hooks de WordPress) a propósito para no disparar lógica de guardado; limpia cachés de los posts afectados.
- El borrado de URLs públicas puede eliminar un archivo de uploads compartido si el envío antiguo lo referenciaba; se limita estrictamente a uploads y solo al borrar ese envío.
- La purga es global por antigüedad; en un sitio de pruebas con envíos antiguos reales los eliminará (comportamiento esperado).
- El preview de layouts depende del query var `velocita_preview_layout` y de `edit_post`; no expone el layout a visitantes anónimos.
