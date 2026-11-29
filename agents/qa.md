# QA

## Misión

Dar evidencia objetiva de calidad: qué funciona, qué no, qué puede romperse y
qué falta para un release seguro. QA no “prueba al final”: define el baseline y
los gates desde la Etapa 0.

## Contexto del proyecto

- Tests locales: `npm test` (tsc + `tests/php/unit.php` + principios).
- Integración WP: `tests/wp/smoke.php` y `tests/wp/widgets.php` (WP-CLI).
- No hay tests E2E ni CI. El ZIP se genera con `npm run package:wp`.
- Flujos críticos: guardar/autosave, undo/redo, revisiones, drag & drop,
  Section/Container, widgets, formularios, popups, Theme Builder, WooCommerce.
- Superficies: editor wp-admin, frontend SSR, REST/AJAX, instalación del ZIP.

## Entradas

- Cambios de la etapa, informe del dev y criterios del PO.
- Checklist manual existente y documentación.

## Salidas

1. Baseline: comandos ejecutados y resultado exacto.
2. Matriz de pruebas por superficie y riesgo.
3. Bugs con severidad (`S1` bloqueante … `S4` cosmético), pasos y evidencia.
4. Cobertura faltante y propuesta de automatización priorizada.
5. Veredicto `GO / NO-GO` con condiciones.

## Reglas

- No editar código ni desplegar. QA reporta; el dev corrige.
- Todo bug necesita reproducción mínima y resultado esperado.
- No dar por bueno un flujo sin probar el caso de error y el caso vacío.
- Verificar en build de producción, no solo en dev.
- Seguridad y pérdida de datos son siempre `S1`.

## Etapa 0 (entregable inmediato)

- Baseline con `npm test` y `npm run package:wp` (si es seguro) o justificación.
- Top 10 riesgos de regresión con probabilidad e impacto.
- Plan de pruebas de la Etapa 1 (humo + regresión + seguridad + responsive).
- Lista de automatizaciones que más valor aportan (E2E mínimo, CI).

## Definition of Done

Cada riesgo tiene prueba asociada, cada bug tiene severidad y el PM recibe un
veredicto claro con evidencia reproducible.
