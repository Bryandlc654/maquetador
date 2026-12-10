# FS 1.11 — Esquemas de widgets en MCP (Fase 4)

## Catálogo estático

`scripts/export-widget-catalog.mjs` genera `assets/widget-catalog.json` desde `src/utils/initWidgets.ts` sin modificar `src/`:

1. Crea un entry temporal fuera del repo versionado.
2. Lo bundlea con `esbuild` (`platform:node`, `format:cjs`, React externo).
3. Ejecuta `initWidgetRegistry()` y serializa `ComponentRegistry.getAll()`.
4. Escribe JSON pretty y elimina el temporal en `finally`.

Campos por widget: `type`, `name`, `label`, `description` (desde `desc`), `group`, `requires`, `defaultContent` y `structural` (`section`, `container`, `template`, `carousel`). Orden estable por `type`; **93 entradas**. Añadido `npm run catalog:widgets`.

## Nuevas abilities (read)

- `velocita/list-widget-schemas`: `{count, widgets:[{type,label,group,requires,structural}]}`; no incluye defaults.
- `velocita/get-widget-schema`: input `{type}`; devuelve el objeto completo con `defaultContent` y `structural`; 404 `velocita_mcp_widget_not_found` si no existe.

Ambas usan `meta.mcp.public`, `type:tool` y annotations readonly. Si falta o es inválido el JSON, `velocita_mcp_widget_catalog()` cae al registro PHP con datos mínimos (`type` como nombre/label, sin defaults). El catálogo se normaliza y filtra entradas inválidas.

`tools/list` pasa a **15 tools**. La tabla admin se actualiza automáticamente y el texto indica 15.

## Tests

- `tests/wp/mcp.php`: `list-widget-schemas` devuelve 93, `get-widget-schema` de `heading` incluye `defaultContent.text = "Titulo"`, tipo inválido 404.
- `tests/wp/mcp-server.php`: `tools/list` espera 15.
- `tests/php/unit.php`: normalización/filtrado del catálogo (entradas válidas, vacías y no-array).
- `tests/wp/mcp-security.php` no requiere cambios de conteo.

No se ejecutaron los tests WP por requerir WordPress 7 + WP-CLI.

## Comandos y resultados

| Comando | Resultado |
|---|---|
| `npm run catalog:widgets` | `assets/widget-catalog.json: 93 widgets` |
| `php -l` archivos tocados | sin errores |
| `npm test` | 82 PHP OK / 0 fallos · 46/46 principios |
| `npx tsc --noEmit` | exit 0 |

No se ejecutó `build:wp` ni se tocó `src/`.

## Riesgos

1. El JSON puede quedar desactualizado si UX cambia `src/utils/initWidgets.ts`; hay que ejecutar `npm run catalog:widgets` antes de publicar.
2. El script depende de `esbuild` (ya presente como dependencia de Vite) y de que el registro del editor se pueda bundlear sin navegador.
3. El fallback PHP no conserva `defaultContent`, `group` ni descripciones; solo tipos mínimos.
4. El catálogo expone defaults y metadatos, no un JSON Schema de propiedades/estilos por widget.
5. El test de 93 es estático; cambios intencionales del catálogo exigirán actualizar el test.
6. Los widgets desactivados siguen apareciendo en el catálogo; la lista de deshabilitados está en `list-widgets`, no en los esquemas.
