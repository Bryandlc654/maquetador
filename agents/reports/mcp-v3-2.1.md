# MCP v3 — Velocity Builder 2.0.0

## Resumen

MCP pasa de 15 a **16 tools** con `velocity-validate-document` (`velocita/validate-document`, solo lectura). El namespace interno de abilities sigue siendo `velocita/*`; los nombres públicos nuevos son `velocity-*` y el alias legacy `velocita-*` se mantiene.

## validate-document

Entrada `{elements, strict?}`. No escribe nada. Valida con `velocita_mcp_validate_element_tree`, tipos registrados, IDs únicos, profundidad máxima 10 y 2000 elementos. Devuelve:

```json
{"valid":true,"errors":[{"code":"duplicate_id","path":"[1]","message":"..."}],"count":2,"maxDepth":2,"warnings":[]}
```

`strict=false` (por defecto) trata `content`/`children` no-objeto como warnings; `strict=true` los convierte en errores. Entrada inválida responde 400.

## Errores claros

En `tools/call`, antes de ejecutar una tool de escritura:

| Caso | code | status | legacy_code |
|---|---|---|---|
| `velocita_mcp_read_only()` | `mcp_read_only` | 403 | `velocita_mcp_read_only` |
| `publish-document` con `publish/private` y `allow_publish=0` | `mcp_publish_disabled` | 403 | `velocita_mcp_forbidden_publish` |
| Falta capability | `permission_denied` | 403 | `ability_invalid_permissions` |

Se conserva `structuredContent.error` con `code`/`message`/`status`; `legacy_code` mantiene compatibilidad. `status=draft` en `publish-document` sigue permitido sin `allow_publish`.

## controlHints

`assets/widget-catalog.json` añade `controlHints` por widget, inferido solo de `defaultContent` y de controles reales del editor:

- `control`: `text`, `number`, `select`, `toggle`, `color`, `url`, `image`, `repeater`.
- `type`, `enum`, `minimum`, `maximum`, `format`, `pattern`, `itemType`, `itemProperties` y `responsive:false`.
- Ejemplos: `orientation`, `postType` y `orderBy` como select; `depth` 0–10; `activeStep` mínimo 1; `level` de `site_title` h1–h3; `height` de SoundCloud 166/300/450; `color` con patrón hex; `imageUrl` como image.

`get-widget-schema` devuelve `controlHints`; `list-widget-schemas` lo omite para no inflar. Se mantiene **schemaVersion 2** porque el campo es aditivo y no rompe `contentSchema` ni clientes. Límite documentado: sin `defaultContent` no hay hints (no se inventan controles) y los controles de contenido no son responsive.

## Paginación y compatibilidad

`list-documents` mantiene `page` (mínimo 1) y `per_page` (1–100) y devuelve `total`. Se añadieron pruebas de límites. Siguen activos `/velocity/v1/mcp` y `/velocita/v1/mcp`, y se aceptan tools `velocity-*` y `velocita-*`.

## Tests

Ejecutado: `php -l` de abilities, mcp-server, admin y tests WP; `php tests/php/unit.php` (sin fallos); `npm run catalog:widgets`; `npm run catalog:check` (93 widgets OK); `npm run verify` (lint, tests JS, 46 principios, presupuesto OK).

Tests WP: `mcp.php` (validate-document válido/inválido, controlHints, paginación), `mcp-server.php` (16 tools, endpoint legacy, códigos read-only/publish/permiso), `mcp-v3.php` (árbol, hints, ability). E2E actualizado a 16 nombres.

## Pendiente para el integrador

`README.md`, `DOCUMENTACION.md` y `tests/e2e/README.md` aún mencionan 15 tools; no se tocaron por coordinación. No se modificó `src/`, `languages/`, `includes/editor/*`, `includes/features/forms.php`, CI ni release. Sin commit, deploy ni SSH.
