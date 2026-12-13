# Calidad y CI — Velocity Builder 2.1

Fecha: 2026-12-12 · Alcance: capa JS/CI. Sin tocar `App.tsx`, PageManager,
SavedTemplates, `initWidgets`, PHP de features, MCP, i18n, `admin-ui.css` ni
docs de release.

## Scripts

| Script | Qué hace | Gate |
|---|---|---|
| `npm run test:js` | Vitest 3, entorno `node`, 5 archivos | Sí (`npm test`) |
| `npm run lint:js` | ESLint 9 flat sobre `src`, tests y scripts | No (deuda heredada) |
| `npm run lint:js:gate` | ESLint solo de la capa nueva | Sí (CI) |
| `npm run format:check` | Prettier sobre tests/config nuevos | Sí (CI) |
| `npm run budget` | Presupuesto de `dist-wp` | Sí (`npm test`) |

`npm test` ahora ejecuta `lint` + `test:php` + `test:js` + principles +
`catalog:check` + `budget`.

## Cobertura JS

59 tests en `tests/js/`:

- `autosave.test.ts` (13): `stableStringify`, `isLocalPageId`,
  `isNonPersistablePageId`, snapshots local/WP y restauración desde localStorage
  (con storage en memoria).
- `elementTree.test.ts` (13): migraciones v0→v1 recursivas,
  `normalizeImportedElements`, clonado, borrado, duplicado, movimiento y
  recolección de ids.
- `sanitize.test.ts` (12): `sanitizeHTML`, `sanitizeRichText` (fallback),
  `sanitizeText`, emails, `data-*`/`aria-*` y `sanitizePageCss`.
- `stores-normalize.test.ts` (10): plantillas, loop items, componentes, widgets
  globales y variables.
- `styleBuilder.test.ts` (11): estilos inline, defaults, clases y SoundCloud.

Los tests destaparon que `sanitizeHTML` comparaba índices absolutos contra el
tag recortado y perdía todos los cierres (`<p>Hola` sin `</p>`) fuera del índice
0. Corregido con un cambio localizado de 16 líneas en `src/utils/sanitize.ts`.

## ESLint/Prettier

Flat config con TypeScript y `react-hooks`; `no-explicit-any` desactivado.
`lint:js` reporta **38 errores y 22 warnings** preexistentes en `src`
(variables/imports sin usar y dependencias de hooks), concentrados en
`AppContext`, `PopupTriggersModal`, `ElementManagerModal`, `DisplayConditionsModal`
y `AdvancedTab`. Por eso no se añadió a `npm test`; CI usa `lint:js:gate`
(0 errores) para tests y configuración nueva.

Prettier (100 columnas) se aplica solo a la capa nueva; el resto del repo no se
reformateó. `format:check` pasa.

## Presupuesto

Entrada 0.8/10 KB · CSS 95.1/120 KB · app chunk 574.8/700 KB · 0 source maps.
`scripts/check-budget.mjs` falla también si falta el build o aparece un `.map`.
En CI se ejecuta después de `build:wp`; en local valida `dist-wp` versionado.

## CI

`test`: `npm test` + `lint:js:gate` + `format:check`.
`wordpress`: tras los tests WP instala WooCommerce (fail-soft; ningún spec lo
exige), Chromium (`--with-deps`), reconstruye y lanza E2E con
`VB_E2E_BASE_URL=http://localhost:8888` y `admin/password`. El workflow diario
de staging queda intacto y sin secretos nuevos.

## Resultados

- `npm test`: PASS (46/46 principles, PHP y presupuesto OK).
- `npx vitest run`: 59/59.
- `lint:js:gate` y `format:check`: PASS.
- `npx playwright test --list`: **43 tests en 8 archivos**.
- E2E no ejecutado en local (requiere wp-env y navegador).

## Límites

Sin PHPCS/PHPStan; `php-lint` sigue igual. La deuda de `src` no bloquea CI. El
presupuesto depende de que `dist-wp` se regenere tras cambios de código.
