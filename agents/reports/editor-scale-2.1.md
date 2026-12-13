# Editor · Escala 2.1

## Cambios

**Listado de páginas**
- `app.php`: nuevos helpers puros/protegidos `velocita_builder_normalize_page_list_args()`, `velocita_builder_query_builder_posts()`, `velocita_builder_get_saved_pages_page()`, `velocita_builder_get_all_editable_builder_posts()` y `velocita_builder_build_page_summaries()`.
- `velocita_builder_get_editable_builder_posts()` ya no usa `posts_per_page => -1`: devuelve una página acotada (100 por defecto, máximo 200). El modo histórico “todo” solo existe en `get_all_editable_builder_posts()` (lotes de 200) y en `get_saved_pages_data(true)`.
- `velocita_builder_get_saved_pages_data(false, $args)` devuelve la página pedida; `full=1` conserva el payload completo antiguo. El config inicial envía máximo 100 summaries + `pages_total`, `pages_total_pages`, `pages_per_page` y `pages_payload_version: 3`.
- Apertura directa: si `?velocita_post_id=` cae fuera de los 100, su summary se inserta al inicio del payload (se recorta el último para no superar el límite).
- `ajax-pages.php`: `velocita_list_pages` acepta `paged`, `per_page`, `search`, `type` y devuelve `pages`, `total`, `pages_total`, `paged`, `per_page`; `full=1` mantiene compatibilidad.
- `dashboard.php`: contador por SQL `COUNT(DISTINCT)` preparado, sin cargar posts.

**PageManager**
- `PageManagerModal` consulta al servidor con debounce, paginación Anterior/Siguiente, estados de carga/error y conserva en cliente las páginas locales `page-*`/`default-home`. `App.tsx` aporta `handleSearchPages`, que fusiona summaries en `pagesStore` sin pisar detalles ya cargados; las páginas remotas se abren con la carga perezosa existente.

**Plantillas ligeras**
- `ajax-templates.php`: summaries `{id,name,kind,category,tags,description,createdAt,elementCount,elementsLoaded:false}` sin `elements`; `detail=1`/`full=1` devuelve el árbol. Con `id` devuelve solo esa plantilla. `full=1` recorre todas en lotes.
- `templatesStore`: `normalizeTemplates` conserva summaries, marca `elementsLoaded` y añade `loadTemplateDetail()` y `loadAllTemplateDetails()`. `resolveTemplateElements` solicita el detalle una vez si encuentra un summary (las plantillas enlazadas del Canvas se repintan al llegar).
- `SavedTemplatesPanel`: carga el detalle antes de previsualizar, insertar, editar, enlazar o exportar; muestra “Cargando plantilla…”. El export de kit fuerza la carga completa y aborta si quedan summaries.

**Límites silenciosos**
- popups: límite 50 explícito + filtro `velocita_builder_active_popups_limit` (máx. 200).
- components: filtro `velocita_builder_components_limit`; global widgets se recorren en lotes de 300 (`..._batch_size`) sin truncar.
- site-settings: 200 filtrable (`velocita_builder_site_settings_pages_limit`), aviso visible de truncado y la página seleccionada se conserva.
- theme-builder: matching por lotes de 100 en lugar de `-1`.
- widgets sitemap: límite explícito 1000 filtrable (`velocita_builder_sitemap_posts_limit`).

## Contrato de payload

`velocita_list_pages` (no full):
`{ pages: Summary[], total, pages_total, paged, per_page, full:false, version:3 }`.

Summary de página: `id,title,slug,status,type,permalink,modified,elementCount` (+ `template_type`/`popup_enabled`), sin `elements`/SEO/CSS.

Plantilla summary: `{ id,name,kind,category,tags,description,createdAt,elementCount,elementsLoaded:false }`. Detalle: añade `elements` y `elementsLoaded:true`.

## Tests

- `npx tsc --noEmit`: OK.
- `php -l` en los 9 PHP tocados + tests: OK.
- `php tests/php/unit.php`: 92 OK.
- `node scripts/verify-principles.mjs`: 46/46.
- Nuevo `tests/wp/editor-scale.php`: valida paginación/búsqueda/total de `list_pages`, payload inicial ≤100, `full=1`, summary de plantilla sin elementos y detalle AJAX. No ejecutado aquí (requiere WP-CLI/sitio de pruebas).

## Riesgos / pendiente

- El total de `list_pages` usa `found_posts`; para usuarios con permisos mixtos (`edit_others_pages` sin `edit_others_posts`) puede sobrecontar algunas filas filtradas después.
- `get_saved_pages_summary()` sin argumentos conserva el recorrido completo por lotes para no romper abilities/MCP; si MCP crece, debería usar `get_saved_pages_page()`.
- Loop Items mantienen árbol completo (el Canvas no tiene carga perezosa): límite visible 100, ampliable a 200 por filtro; no hay UI de paginación.
- Plantillas: el config envía summaries de las primeras 100; el panel no pagina plantillas, solo búsqueda local. Bibliotecas mayores necesitarán paginación de UI.
- No se ejecutó build ni E2E (fuera de alcance); no se tocaron `dist-wp`, CSS de admin, CI, idiomas ni docs de release.
