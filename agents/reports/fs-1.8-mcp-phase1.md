# FS 1.8 — MCP Fase 1 (Abilities API)

## Abilities

Se registran 10 abilities nativas en la categoría `velocita`, sin protocolo MCP propio. El adaptador (easy-mcp u oficial) las publica como tools mediante `meta.mcp.public = true` y `meta.mcp.type = tool`.

| Ability | Modo |
|---|---|
| `get-site-info` | lectura |
| `list-documents` | lectura, filtros y paginación 1-100 |
| `get-document` | lectura |
| `create-document` | escritura, draft por defecto |
| `update-document` | escritura, conflicto 409 |
| `manage-elements` | escritura, insert/update/move/duplicate/remove/replace |
| `get-design-system` | lectura |
| `create-preview-link` | lectura |
| `list-widgets` | lectura |
| `publish-document` | escritura, exige publish cap |

Registro en `wp_abilities_api_categories_init`, `wp_abilities_api_init` y los alias `abilities_api_*`, con guard estático para evitar doble registro. Las descripciones están en inglés para clientes AI.

## Permisos

- Lectura: `velocita_mcp_enabled`, sesión iniciada, (`builder` o `manage_options`) y `edit_posts`.
- Escritura: lectura + `velocita_mcp_read_only` desactivado + `edit_post`/`edit_pages` + builder. Publicar/private exige `publish_pages`/`publish_posts`.
- Rate limit: 60 escrituras por usuario/minuto con transient; `WP_Error` 429.
- `manage-elements` valida tipos registrados, IDs únicos, profundidad ≤10 y total ≤2000. Todo se sanea con `velocita_builder_sanitize_elements()`.
- No se aceptan CSS/JS personalizados ni meta arbitraria. Los writes se auditan como `mcp_<operation>`.

## Pantalla Velocita > MCP

Requiere `manage_options`. Incluye estado, versión de WordPress, toggles `velocita_mcp_enabled` y `velocita_mcp_read_only` por `admin_post` con nonce, endpoints detectados, prompt copiable, tabla de tools y un bloque avanzado de Application Password.

La detección usa `rest_get_server()->get_routes()` y filtra rutas que contengan `mcp`; muestra `rest_url()` completo. En staging reconoce `/wp-json/easy-mcp/v1/mcp` y marca OAuth. Si no hay adaptador, enlaza al plugin oficial y recuerda que las abilities ya están registradas. `admin-ui.css` se encola también en `velocita-builder_page_velocita-mcp`.

La Application Password se genera con `WP_Application_Passwords::create_new_application_password()`, se guarda en un transient de 5 minutos y se muestra una sola vez; nunca se persiste en options.

## Tests

`tests/php/unit.php` cubre helpers puros: status permitido, tipos por capacidad, conflicto optimista, merge de elementos, insert/update/move/remove, duplicado con IDs nuevos y validación de tipos/IDs/profundidad/total.

`tests/wp/mcp.php` cubre registro, lectura, creación de draft, update, conflicto 409, manage-elements (insert/update/move/remove), read-only, subscriber sin permiso, publish sin capacidad y preview/list. No se ejecutó por requerir WP-CLI.

## Comandos y resultados

| Comando | Resultado |
|---|---|
| `php -l` archivos nuevos/tocados | sin errores |
| `npm test` | 73 PHP OK / 0 fallos · 46/46 principios |
| `npx tsc --noEmit` | exit 0 |
| `npm run i18n:pot` | 1.521 textos; incluye cadenas MCP |

No se ejecutó `build:wp` ni se tocó `src/`.

## Riesgos

1. `tests/wp/mcp.php` no se ejecutó localmente (sin WP-CLI/WordPress 7).
2. Los esquemas de salida son deliberadamente amplios (`object`); los clientes AI dependen de las descripciones y del adaptador para el detalle.
3. El rate limit por transient no es global entre servidores sin object cache compartida.
4. Application Passwords requiere HTTPS y que WordPress las permita; si no, la pantalla muestra error.
5. La detección de endpoints depende de que el adaptador esté activo y exponga rutas con `mcp`.
6. La compatibilidad exacta de hooks/argumentos depende de la versión de Abilities API del sitio.
