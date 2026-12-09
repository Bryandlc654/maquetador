# FS 1.7 — Rendimiento, i18n y seguridad

## 1. Resumen ligero sin JSON

`velocita_builder_get_editable_builder_posts()` pasa a `update_post_meta_cache => false`. El summary ya no prima todo el meta de cada página, incluido `_velocita_elements_json`.

Se añadió:

- `velocita_builder_summary_meta_keys()`: solo `_velocita_element_count`, `_velocita_template_type`, `_velocita_popup_enabled` y `_velocita_ab_variant_of`.
- `velocita_builder_build_summary_meta_map()`: helper puro que filtra filas de `$wpdb->postmeta` y descarta claves ajenas.
- `velocita_builder_get_summary_meta_map()`: un único `SELECT` con `post_id IN (...)` y `meta_key IN (...)` construido con `$wpdb->prepare`.
- `velocita_builder_build_page_summary()` acepta el mapa; mantiene el fallback anterior para contenido legacy sin contador. `get_saved_pages_data(true)` sigue primando el meta completo porque el detalle sí necesita el JSON.

Fixture de 500 páginas con 100 KB de JSON cada una: el mapa ingenuo serializa ~50.045 KB; el mapa del summary ~24 KB (1 clave por página). Test unitario con JSON de 1 MB confirma que no entra.

## 2. i18n

Ejecutado `npm run i18n:pot`:

- `languages/velocita-builder.pot`: **1.486 textos** (208 solo PHP, 1.278 del editor).
- `languages/editor-strings.json`: regenerado con 1.278 textos.

El script ya recorre `src/**/*.ts(x)` e `includes/**/*.php` (y `velocita-builder.php`); no hizo falta modificarlo. Verificadas cadenas nuevas: “Experimento A/B”, “Pagina variante (B)”, “Trafico a B (%)”, “URL objetivo”, “Lista de precios”, “Imagen con hotspots”, “SoundCloud”, reparentado (`Ctrl+Mayús+... mover dentro/fuera...`) y textos de admin. Comparado con el POT anterior: solo desaparecen 3 msgids obsoletos (atajo ampliado y dos variantes sin tilde corregidas en el código); ninguna cadena viva del código se perdió.

## 3. Seguridad de endpoints

Revisados nonce, capability y sanitización:

- `velocita_ab_stats`: nonce + `edit_post`; se añadió también `velocita_builder_user_can('builder', $post_id)` para alinearlo con el editor.
- `velocita_get_page`: nonce + `edit_post` + builder; `post_id <= 0` rechazado.
- REST `/velocita/v1/page/{id}`: `edit_post` + builder; ID numérico por regex.
- Guardado A/B: nonce/capability los valida `velocita_save_page`; `velocita_ab_save_experiment()` valida control, variante publicada/editable y distinta, y normaliza `goal_url`.
- `ab-testing.php`: GET de frontend, exclusión de editores/consentimiento, cookie `HttpOnly`/`SameSite=Lax`, variante publicada y `wp_safe_redirect` al permalink validado.

Tests añadidos en `tests/wp/ab-testing.php`: nonce inválido en stats/get/save, `post_id` inválido, subscriber sin permiso (stats/get/save/REST), variante no editable mediante `map_meta_cap`, y goal `javascript:`/host externo descartados. No se ejecutaron aquí por requerir WP-CLI.

## 4. Accesibilidad del admin

En `assets/admin-ui.css`, el token `--vb-slate-500` pasa de `#64748b` a `#5b6b82`: 4,76:1 sobre `#f0f0f0`, 4,95:1 sobre slate-100 y 5,43:1 sobre blanco. Solo está declarado dentro de `.velocita-admin`, así que no afecta al resto de wp-admin; la jerarquía se mantiene porque `--vb-slate-600` sigue en `#475569`. El archivo no tiene modo oscuro propio. `.vb-page-desc` y `.description` ya cumplen AA y QA puede retirar su baseline; no se editaron `tests/e2e`.

## Comandos y resultados

| Comando | Resultado |
|---|---|
| `php -l` (helpers, app, ab-testing, tests) | sin errores |
| `npm test` | 66 PHP OK / 0 fallos · 46/46 principios |
| `npx tsc --noEmit` | exit 0 |
| `lightningcss` sobre `admin-ui.css` | parse OK |
| Contraste `#5b6b82` / `#f0f0f0` | 4,76:1 |

No se ejecutó `build:wp`; no se tocó `src/`, `dist-wp` ni `tests/e2e/`.

## Riesgos

1. Los tests WP de seguridad no se ejecutaron localmente (sin WP-CLI).
2. Contenido legacy sin `_velocita_element_count` aún calcula el contador una vez y puede leer el JSON en ese caso.
3. El POT crece desde una base anterior desactualizada; conviene revisar traducciones existentes en Loco/PO antes de publicar.
4. La comparación de cadenas obsoletas es manual.
