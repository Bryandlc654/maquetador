# FS 1.10 — MCP Fase 3: hardening y tools

## Seguridad

- **Solo Basic**: el endpoint exige `Authorization: Basic ...` (o `REDIRECT_HTTP_AUTHORIZATION`) antes de aceptar la petición, aunque haya cookies válidas. Sin header → 401 JSON-RPC con `WWW-Authenticate`; cookies solas ya no autentican.
- **HTTPS**: obligatorio salvo `local`/`development`; sin él → 403 `https_required`. Filtro `velocita_mcp_require_https` para tests/proxies.
- **Cabeceras**: `X-Content-Type-Options: nosniff` y `Referrer-Policy: no-referrer` en todas las respuestas.
- **Rate limit** por usuario+IP: 120 lecturas/min y 30 escrituras/min con transient de 60 s. Filtros `velocita_mcp_rate_limit_read`/`_write`; error `mcp_rate_limited` con `data.retry_after`.
- **Payload**: rechazo >2 MB (`-32600`/`mcp_payload_too_large`) y `json_decode` con profundidad 32.
- **Tipos**: solo `page`, `post`, `velocita_layout`, `velocita_loop_item`, `velocita_popup`; revisiones, autosaves, attachments y productos se rechazan en get/update/manage/delete/duplicate/publish.
- **Código**: `html_block`/`shortcode` requieren `code`; `vbTrusted` se elimina de la entrada; no se aceptan `customCss`/`customJs*` por MCP.
- **Publicación**: nueva opción `velocita_mcp_allow_publish` (0 por defecto). `publish`/`private` exigen read-only off + allow_publish + `publish_pages`/`publish_posts`.
- **Lecturas**: `get-document` y `get-design-system` aceptan `include_code` (false por defecto). Sin él devuelven flags `hasCustomCss`/`hasCustomJs`/`hasGlobalCss`/`hasGlobalJs`; con él exigen capability `code`.
- **Confirmaciones**: `manage-elements operation=replace` y `delete-document force=true` exigen `confirm=true`.
- Cada denegación relevante se audita como `mcp_denied` sin secretos.

## Tools nuevas

- `velocita/update-design-system`: actualiza design system, global classes y/o variables con sus sanitizadores, regenera CSS global y audita. Exige `design`; el CSS/JS global exige `code`.
- `velocita/delete-document`: trash por defecto; `force=true` exige `confirm=true`; exige `delete_post`.
- `velocita/duplicate-document`: copia draft con elementos, settings y SEO; no copia CSS/JS custom ni experimentos A/B.

Total: **13 tools** en `tools/list`.

## Admin

`Velocita > MCP` añade el toggle **Permitir publicar**, un panel de seguridad con HTTPS, Application Passwords disponibles, read-only, allow_publish y un botón **Revocar application passwords de Velocita** (solo las creadas por el plugin, nonce + `manage_options`, muestra cuántas). El prompt usa el endpoint propio y el header Basic ya en base64 (`usuario:application-password`); si no hay password en el transient deja `<APP_PASSWORD_BASE64>`. La tabla lista las 13 tools con nombre MCP y modo. La detección de easy-mcp sigue como sección secundaria.

## Tests

- `tests/wp/mcp-security.php`: cookie-only 401, Basic dummy 200, HTTPS 403, rate limit con filtros a 1, payload >2 MB, revisión/attachment rechazados, `html_block` sin/con `code`, publish sin/con allow_publish, `include_code`, replace/delete sin confirm, update-design-system y duplicate/delete.
- `tests/wp/mcp-server.php`: actualizado para enviar header Basic dummy y esperar 13 tools.
- `tests/php/unit.php`: tipos permitidos, detección/limpieza de código, confirmación, rate key, payload y Basic header.

No se ejecutaron los tests WP por requerir WordPress 7 + WP-CLI.

## Comandos y resultados

| Comando | Resultado |
|---|---|
| `php -l` archivos tocados | sin errores |
| `npm test` | 81 PHP OK / 0 fallos · 46/46 principios |
| `npx tsc --noEmit` | exit 0 |
| `npm run i18n:pot` | 1.542 textos; incluye cadenas nuevas |

No se ejecutó `build:wp` ni se tocó `src/`.

## Riesgos

1. Tests de integración MCP no ejecutados localmente.
2. Rate limit con transient no es global entre servidores sin object cache compartida.
3. Algunos proxies no reenvían `Authorization`; el fallback `REDIRECT_HTTP_AUTHORIZATION` lo cubre, pero debe verificarse en staging.
4. `include_code` expone CSS/JS a usuarios con capability `code`; el resto recibe solo flags.
5. Sin SSE ni batch: clientes que solo soporten esos modos no podrán usarlo.
6. La lista de tipos excluye deliberadamente productos WooCommerce y otros CPT; no es configurable en v1.
