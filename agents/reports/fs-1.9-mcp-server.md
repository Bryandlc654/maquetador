# FS 1.9 — Servidor MCP propio (Fase 2)

## Protocolo

Endpoint: `POST /wp-json/velocita/v1/mcp`, JSON-RPC 2.0 sobre Streamable HTTP.

- `initialize`: negocia `protocolVersion` entre `2025-06-18`, `2025-03-26` y `2024-11-05`; devuelve `capabilities.tools.listChanged=false` y `serverInfo` con nombre `velocita-builder` y versión del plugin.
- `notifications/initialized`: 202 sin cuerpo.
- `tools/list`: publica las abilities `velocita/*` con `meta.mcp.public`; nombre MCP con guiones (`velocita-get-site-info`), descripción, `inputSchema` y anotaciones readonly/idempotent/destructive.
- `tools/call`: mapea el nombre MCP a la ability, ejecuta `wp_get_ability(...)->execute($args)` y devuelve `content` (texto JSON), `structuredContent` e `isError`. Los `WP_Error` se convierten en `isError:true` con code/message/status.
- `ping`: `{}`. Método desconocido `-32601`, JSON inválido `-32700`, params inválidos `-32602`.
- GET/HEAD → 405 con `Allow: POST`; no hay SSE ni batch en v1. Todas las respuestas llevan `Content-Type: application/json` y `Cache-Control: no-store`.

## Autenticación

Application Password de WordPress (Basic, HTTPS). La ruta se registra con `permission_callback => __return_true` y el handler valida:

- Sin sesión → 401 JSON-RPC y `WWW-Authenticate: Basic realm="Velocita Builder MCP"`.
- `velocita_mcp_enabled` off → 403 JSON-RPC con `error.data.code = mcp_disabled`.
- Sin tokens ni OAuth propios. Las abilities siguen validando builder, `edit_post`, read-only, rate limit, conflictos y capacidad de publicar; no se duplica esa lógica.

## Admin

`Velocita > MCP` muestra como endpoint principal `rest_url('velocita/v1/mcp')`, marcado como “Servidor MCP de Velocita” activo si la ruta existe. El prompt copiable incluye JSON con `"type":"http"`, `"url"` y `"headers":{"Authorization":"Basic …"}`, además de:

```bash
claude mcp add --transport http velocita-builder <url> --header "Authorization: Basic <APP_PASSWORD>"
```

Si el transient de Application Password está disponible, el prompt se rellena con la contraseña; si no, deja `<APP_PASSWORD>` y explica cómo generarla. La tabla lista las 10 tools con nombre MCP y modo. La detección de easy-mcp/otros adaptadores queda en una sección secundaria.

## Tests

`tests/wp/mcp-server.php` cubre initialize, tools/list (10 tools, nombres con guiones, inputSchema), tools/call de `velocita-get-site-info`, tool inválida, anónimo 401, read-only bloqueando create, ping, método desconocido, JSON inválido, GET 405 y MCP deshabilitado.

`tests/php/unit.php` cubre mapeo de nombres, versiones de protocolo y forma de respuestas/errores JSON-RPC. No se ejecutó el test WP por requerir WordPress 7 + WP-CLI.

## Comandos y resultados

| Comando | Resultado |
|---|---|
| `php -l` archivos nuevos/tocados | sin errores |
| `npm test` | 76 PHP OK / 0 fallos · 46/46 principios |
| `npx tsc --noEmit` | exit 0 |
| `npm run i18n:pot` | 1.527 textos; incluye cadenas MCP |

No se ejecutó `build:wp` ni se tocó `src/`.

## Riesgos

1. El test de integración MCP no se ejecutó localmente.
2. Application Password requiere HTTPS y que WordPress permita application passwords.
3. Sin SSE ni batch: clientes que solo soporten esos modos no podrán usarlo en v1.
4. El rate limit usa transients y no es global entre servidores sin object cache compartida.
5. El endpoint hereda los permisos del usuario autenticado; un usuario con builder puede leer documentos editables y sus datos, incluido código si su rol lo permite.
6. `inputSchema` y `structuredContent` dependen de la versión de Abilities API del sitio.
