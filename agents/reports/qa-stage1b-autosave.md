# QA · Evidencia Stage 1B — Autosave y persistencia

Fecha: 2026-11-29.

## Editor local (mock con REST simulado)

| Caso | Resultado |
|---|---|
| Abrir el editor sin editar | 0 peticiones de autosave |
| Añadir un widget | una petición REST; estado `Guardando…` → `Guardado` tras 2xx |
| Simular 500 | `Error al guardar`, dirty intacto y copia `velocita-elements-<id>` |
| Reintentar tras error | `Guardado` y copia de rescate eliminada |
| Página local (`page-local`) | guardado en `pages-state` + `elements-<id>`, sin REST |
| Recargar | borrador local restaurado con sus elementos y página activa |
| Editar A y cambiar a B antes de 2 s | una petición a `/page/101`; ninguna a `/page/102` |
| Tema del editor | toggle dark/light y `data-vbe-theme` correctos |

## WordPress real

- Página temporal abierta en el editor (`velocita_post_id`): 0 peticiones al abrir.
- Añadir widget → `POST /wp-json/velocita/v1/page/566` 2xx → `Guardado`.
- Recargar → el widget nuevo persiste; sin peticiones al abrir.
- Consola del editor sin errores; toggle de tema visible en «Más».
- Página y usuario temporales eliminados.

## Integración (staging)

| Suite | Resultado |
|---|---|
| `tests/wp/smoke.php` | 28 OK, 0 fallidos |
| `tests/wp/widgets.php` | 81 widgets, 405 renders, 0 fatales/warnings |
| `tests/wp/stage1.php` | 23 OK, 0 fallidos |
| `tests/wp/landing.php` | 23 OK, 0 fallidos |
| PHP lint | 37 archivos OK |

## Riesgos residuales

- Las copias de rescate de páginas WP no se restauran automáticamente; quedan
  para recuperación manual.
- Falta un E2E permanente de navegador (el mock y el editor real se probaron
  manualmente).
- Componentes/plantillas no se autoguardan por diseño.
