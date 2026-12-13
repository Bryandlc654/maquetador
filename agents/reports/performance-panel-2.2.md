# Panel de rendimiento / Core Web Vitals (2.2)

## Alcance

Solo se tocaron los archivos asignados: nuevo `includes/admin/performance.php`, require en `velocity-builder.php`, orden y enlace en `includes/admin/dashboard.php`, estilos nuevos en `assets/admin-ui.css`, test WP nuevo y este informe. Sin cambios en `src/`, PHP de features, tests E2E, CI, `dist-wp`, builds ni release. Sin commit ni deploy.

## Métricas

Pantalla `Velocity > Rendimiento` (slug `velocity-performance`, capability `manage_options`). Todo se mide en local: ni HTTP externo ni llamadas a APIs.

- CSS: escaneo de `uploads/velocita/css/` (solo `.css`, un nivel) con total, recuento y archivo mayor.
- JSON del editor: una consulta con `COUNT(DISTINCT post_id)`, `AVG(LENGTH(meta_value))` y `MAX(LENGTH(meta_value))` sobre `_velocita_elements_json`, limitada a `page`/`post` y estados no basura.
- Base64: `COUNT(DISTINCT post_id)` con `LENGTH > 102400` y `LIKE '%data:image%'`; no se carga el contenido en PHP.
- Assets: `dist-wp/velocity-builder.js`, `dist-wp/velocity-builder.css` y mayor `.js` de `dist-wp/chunks/`.
- Presupuestos: CSS total < 120 KB, entry JS < 10 KB, mayor chunk < 700 KB y sin JSON con base64 > 100 KB. PASS por debajo del 90 %, WARN hasta el límite y FAIL al superarlo; base64 detectado es FAIL directo.
- Tabla de las 10 mayores páginas por tamaño del JSON, con enlace a edición.

Si un directorio o archivo no existe, la métrica muestra “No disponible” (y el check queda neutro), nunca un valor inventado.

## UI

Cards y badges del sistema `admin-ui.css` existente (`is-success`/`is-warning`/`is-danger`), stats de 6 métricas, lista de presupuesto con valor, límite y badge, tabla de assets, tabla de mayores JSON y card final con enlace a `web.dev/articles/vitals/`. La hoja se encola en la propia pantalla (guard `wp_style_is`) porque no se modificó la lista de hooks de `includes/editor/app.php`.

Menú reordenado a Inicio, Rendimiento, Formularios, CRM, Ajustes, Roles, Breakpoints, MCP, Auditoría, y CTA “Ver rendimiento y Core Web Vitals” en el home.

## Verificación

- `php -l` OK en `performance.php`, `dashboard.php`, `velocity-builder.php` y `tests/wp/performance.php`.
- `php tests/php/unit.php`: 92 OK, 0 fallidos.
- `tests/wp/performance.php` (nuevo, `wp eval-file`): presupuestos y umbrales, formato/agregación de tamaños, escaneo real de un directorio temporal CSS, deltas de total/media/máximo del JSON, orden de mayores páginas, detección de base64 pequeño vs. >100 KB, JSON grande sin `data:image`, capability, render vacío para suscriptor y fuente sin `wp_remote_`/`curl_`. No se ejecutó en un sitio WP real por no disponer de WP-CLI aquí; solo se validó sintaxis.
- CSS: 308 llaves abiertas/cerradas, sin build.

## Riesgos

- La heurística base64 usa el tamaño total del JSON, no el de cada imagen: un JSON >100 KB con varias imágenes pequeñas también cuenta.
- `LENGTH()` mide bytes en MySQL; con UTF-8 el tamaño puede superar el número de caracteres.
- Las consultas recorren `postmeta`; en sitios con decenas de miles de páginas conviene cachear el resultado en un transient (no incluido para no mostrar datos obsoletos).
- El “mayor chunk” es un proxy del app chunk; el nombre real se muestra en la tabla.
- Si se añade la pantalla a `velocita_builder_admin_ui_screen_hooks()`, el guard evita CSS duplicado.
