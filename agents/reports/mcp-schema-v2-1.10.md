# MCP — Catálogo de widgets schemaVersion 2 (1.10)

## Generación

`scripts/export-widget-catalog.mjs` llama ahora a `initWidgetRegistry({ woocommerce: true })` (el argumento se ignora sin romper versiones antiguas del registro) y transforma la salida a `schemaVersion: 2`. Sigue generando 93 widgets en orden estable por `type`.

Cada entrada incluye `type`, `name`, `label`, `description`, `group`, `requires`, `defaultContent`, `contentSchema` y `structural`. Los widgets de WooCommerce sin `requires` explícito reciben `woocommerce` como fallback por grupo, por lo que el catálogo mantiene los 24 widgets Woo aunque la dependencia no esté activa.

## Campos nuevos

- `contentSchema`: JSON Schema inferido de `defaultContent`.
  - Objeto con `properties` por clave, `additionalProperties: true`.
  - Tipos `string`, `number`, `boolean`, `array`, `object`, `null`.
  - Arrays con `items` inferidos y objetos anidados fusionados.
  - Enums para `orientation`, `postType`, `orderBy`, `level` de `site_title` y nivel numérico de TOC.
  - `format: uri` / `uri-reference` para URLs, enlaces e imágenes cuando el valor lo permite.
  - Sin `required` inventados.
  - Sin `defaultContent`: `{type:"object", properties:{}, additionalProperties:true}`.
- `requires`: `woocommerce` en los widgets Woo, `code` en `shortcode`, vacío en el resto.
- `schemaVersion: 2` por entrada y en la respuesta de `list-widget-schemas`.

## Tools

Se mantienen las **15 tools** y sus nombres.

- `list-widget-schemas`: devuelve `schemaVersion` de catálogo, `count` y por widget `schemaVersion`, `type`, `label`, `group`, `requires`, `structural`; sin `defaultContent`.
- `get-widget-schema`: devuelve `contentSchema`, `requires`, `structural`, `defaultContent` y `schemaVersion`. Tipo inválido: 404 `velocita_mcp_widget_not_found`.
- `meta.mcp.public`, `type: tool` y annotations readonly sin cambios.
- Lectura del JSON con `wp_json_file_decode` y fallback a `json_decode`; si falta, el fallback PHP devuelve `schemaVersion: 2` y `contentSchema` vacío.

## Tests

- `tests/wp/mcp.php`: 93 widgets, `schemaVersion 2`, `requires: woocommerce` en Woo, `heading.contentSchema.properties.text.type = string`, defaults y 404 con código estable.
- `tests/wp/mcp-server.php`: siguen 15 tools; `tools/list` incluye `velocita-get-widget-schema` y su annotation readonly.
- `tests/php/unit.php`: normalización/filtrado de `contentSchema` (tipo inválido, claves extra, `required` filtrado) y propagación de `requires`.
- `php -l` en los cuatro PHP tocados: sin errores.

## Comandos y resultados

| Comando | Resultado |
|---|---|
| `npm run catalog:widgets` | 93 widgets |
| `npm run catalog:check` | 93 widgets (OK) |
| `php tests/php/unit.php` | 83 OK / 0 fallos |
| `php -l` | sin errores |

No se ejecutó `npm test` completo ni tests E2E porque otro agente edita `src/`. No se tocaron `src/`, `includes/editor/app.php`, `src/utils/initWidgets.ts`, tests E2E ni CI/docs de release.

## Riesgos

1. El `contentSchema` es inferido de los defaults; no describe todas las variantes que el editor acepta. `additionalProperties: true` evita romper contenido existente.
2. Los enums (`orientation`, `postType`, `orderBy`, `level`) reflejan la UI actual; si se amplían opciones hay que regenerar y ajustar el script.
3. El fallback por grupo `WooCommerce` asume que todo widget de ese grupo requiere WooCommerce.
4. `wp_json_file_decode` requiere WordPress moderno; queda el fallback `json_decode`.
5. El test de 93 es estático y fallará si el registro cambia intencionalmente.
